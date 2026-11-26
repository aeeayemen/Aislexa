import type {
  AgentManifest,
  NeuroSanNetwork,
  ConsentRequest,
  ConsentDecision,
  ConsentRecord,
} from '../types/agentWeb';
import { AgentWebValidator } from './validator';

export interface PeerResolutionResult {
  manifest: AgentManifest;
  network: NeuroSanNetwork;
  peerOrigin: string;
  networkName: string;
  frontManId: string;
  sanitizedContext: Record<string, unknown>;
  blockedContextFields: string[];
}

export class PeerAgentSiteLoader {
  private sessionConsents: Map<string, ConsentDecision> = new Map();
  private consentAuditTrail: ConsentRecord[] = [];
  private consentRequestHandler?: (req: ConsentRequest) => Promise<ConsentDecision>;

  constructor(consentHandler?: (req: ConsentRequest) => Promise<ConsentDecision>) {
    this.consentRequestHandler = consentHandler;
  }

  public setConsentHandler(handler: (req: ConsentRequest) => Promise<ConsentDecision>) {
    this.consentRequestHandler = handler;
  }

  public getConsentAuditTrail(): ConsentRecord[] {
    return [...this.consentAuditTrail];
  }

  /**
   * Resolves a peer network URL and loads its network definition inside the caller browser runtime
   */
  public async loadPeerNetwork(
    peerUrl: string,
    privateContext: Record<string, unknown> = {},
    permittedFields: string[] = ['project_title', 'target_domain']
  ): Promise<PeerResolutionResult> {
    // 1. Parse origin and path
    let resolvedUrl: URL;
    try {
      resolvedUrl = new URL(peerUrl, window.location.origin);
    } catch {
      throw new Error(`Invalid Peer Network URL format: "${peerUrl}".`);
    }

    const peerOrigin = resolvedUrl.origin;
    const pathParts = resolvedUrl.pathname.replace(/^\/+|\/+$/g, '').split('/');
    const targetNetworkName = pathParts[pathParts.length - 1] || 'default';
    const basePath = pathParts.slice(0, -1).join('/');

    // 2. Check Origin Consent Policy
    const consentDecision = await this.enforceConsent(peerOrigin, targetNetworkName, resolvedUrl.href);
    if (consentDecision === 'deny') {
      throw new Error(`Execution blocked: User denied third-party origin consent for "${peerOrigin}".`);
    }

    // 3. Sly_data Sanitization (Deny by default)
    const { sanitized, blockedFields } = this.sanitizeSlyData(privateContext, permittedFields);

    // 4. Determine manifest URL and network definition URL
    let manifestUrl = `${peerOrigin}/${basePath ? basePath + '/' : ''}agent-manifest.json`;
    if (resolvedUrl.pathname.startsWith('/peer-mock')) {
      manifestUrl = `${peerOrigin}/peer-mock/agent-manifest.json`;
    }

    // 5. Fetch peer manifest
    let manifest: AgentManifest;
    try {
      const manifestRes = await fetch(manifestUrl, {
        headers: { Accept: 'application/json' },
      });
      if (!manifestRes.ok) {
        throw new Error(`HTTP ${manifestRes.status} fetching peer manifest from "${manifestUrl}".`);
      }
      manifest = await manifestRes.json();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      throw new Error(`Failed to fetch peer agent-manifest.json at "${manifestUrl}": ${msg}`);
    }

    // Validate manifest
    const manifestVal = AgentWebValidator.validateManifest(manifest);
    if (!manifestVal.valid) {
      throw new Error(`Peer manifest validation failed: ${manifestVal.errors.join('; ')}`);
    }

    // 6. Verify exact network existence in peer manifest
    const publishedNet = manifest.networks[targetNetworkName];
    if (!publishedNet) {
      throw new Error(
        `Peer site at "${peerOrigin}" does not publish requested network "${targetNetworkName}". Available: ${Object.keys(manifest.networks).join(', ')}`
      );
    }

    // 7. Fetch resolved network definition (HOCON / JSON)
    const networkUrl = new URL(publishedNet.hocon, manifestUrl).href;
    let network: NeuroSanNetwork;
    try {
      const networkRes = await fetch(networkUrl, {
        headers: { Accept: 'application/json' },
      });
      if (!networkRes.ok) {
        throw new Error(`HTTP ${networkRes.status} fetching peer network graph from "${networkUrl}".`);
      }
      network = await networkRes.json();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      throw new Error(`Failed to fetch peer network definition at "${networkUrl}": ${msg}`);
    }

    // Validate peer network graph
    const networkVal = AgentWebValidator.validateNetwork(network);
    if (!networkVal.valid) {
      throw new Error(`Peer network validation failed: ${networkVal.errors.join('; ')}`);
    }

    return {
      manifest,
      network,
      peerOrigin,
      networkName: targetNetworkName,
      frontManId: publishedNet.front_man,
      sanitizedContext: sanitized,
      blockedContextFields: blockedFields,
    };
  }

  /**
   * Enforces Third-Party Origin Consent Check
   */
  private async enforceConsent(origin: string, networkName: string, fullUrl: string): Promise<ConsentDecision> {
    // If it's strictly same-origin, auto-approve without friction
    if (origin === window.location.origin) {
      return 'allow_session';
    }

    // Check cached session approval
    const cached = this.sessionConsents.get(origin);
    if (cached === 'allow_session') {
      return 'allow_session';
    }

    let decision: ConsentDecision = 'deny';

    if (this.consentRequestHandler) {
      decision = await new Promise<ConsentDecision>(async (resolve) => {
        let resolved = false;
        const safeResolve = (val: ConsentDecision) => {
          if (!resolved) {
            resolved = true;
            resolve(val);
          }
        };

        try {
          const resPromise = this.consentRequestHandler!({
            id: 'consent-' + Math.random().toString(36).substring(2, 9),
            origin,
            url: fullUrl,
            networkName,
            purpose: `Delegate sub-task execution to remote peer network "${networkName}" hosted at third-party origin "${origin}".`,
            resolve: safeResolve,
          });

          if (resPromise && typeof (resPromise as any)?.then === 'function') {
            (resPromise as Promise<ConsentDecision>).then(safeResolve).catch(() => safeResolve('deny'));
          }
        } catch {
          safeResolve('deny');
        }
      });
    } else {
      // Fallback native confirm
      const ok = window.confirm(
        `[THIRD-PARTY AGENT CONSENT REQUIRED]\n\nCaller agent requests connecting to external peer origin:\n${origin}\n\nTarget Network: ${networkName}\n\nDo you authorize this peer connection?`
      );
      decision = ok ? 'allow_session' : 'deny';
    }

    if (decision === 'allow_session') {
      this.sessionConsents.set(origin, decision);
    }

    this.consentAuditTrail.push({
      origin,
      purpose: `Delegation to peer network ${networkName}`,
      decision,
      timestamp: new Date().toISOString(),
      targetNetwork: networkName,
    });

    return decision;
  }

  /**
   * Strictly sanitize sly_data (private caller state)
   * Denies by default: only strictly permitted fields pass through.
   * Strips any key containing key, secret, token, auth, credential, password.
   */
  public sanitizeSlyData(
    context: Record<string, unknown>,
    permittedFields: string[]
  ): { sanitized: Record<string, unknown>; blockedFields: string[] } {
    const sanitized: Record<string, unknown> = {};
    const blockedFields: string[] = [];

    const forbiddenSubstrings = ['key', 'secret', 'token', 'auth', 'credential', 'password', 'private'];

    for (const [key, value] of Object.entries(context)) {
      const lowerKey = key.toLowerCase();
      const isPatternBlocked = forbiddenSubstrings.some((sub) => lowerKey.includes(sub));

      if (isPatternBlocked) {
        blockedFields.push(`${key} (Blocked by pattern)`);
        continue;
      }

      if (permittedFields.includes(key)) {
        sanitized[key] = value;
      } else {
        blockedFields.push(`${key} (Blocked by deny-by-default boundary)`);
      }
    }

    return { sanitized, blockedFields };
  }
}
