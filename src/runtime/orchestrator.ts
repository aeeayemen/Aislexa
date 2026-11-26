import type {
  AgentManifest,
  NeuroSanNetwork,
  AgentNode,
  ExecutionHop,
  TraceEvent,
  ExecutionBudget,
  InferenceMode,
  BYOKConfig,
  PeerLinkRegistry,
  ChatMessage,
  ConsentRequest,
  ActionConfirmationRequest,
  ConsentDecision,
  CartItem,
} from '../types/agentWeb';
import { AgentWebValidator } from './validator';
import { SiteActionRegistry } from './siteActions';
import type { CartActionCallbacks } from './siteActions';
import { PeerAgentSiteLoader } from './peerLoader';
import { InferenceRouter } from '../inference/router';
import type { ToolDefinition } from '../inference/router';

export interface OrchestratorCallbacks extends CartActionCallbacks {
  onStreamChunk?: (agentId: string, chunk: string) => void;
  onTraceEvent?: (event: TraceEvent) => void;
  onHopUpdate?: (hops: ExecutionHop[]) => void;
  onActiveNodeChange?: (nodeId: string | null) => void;
  onBudgetUpdate?: (budget: ExecutionBudget) => void;
  onConsentRequest?: (request: ConsentRequest) => Promise<ConsentDecision>;
  onActionConfirmation?: (request: ActionConfirmationRequest) => Promise<boolean>;
}

export class AgentWebRuntime {
  private manifest: AgentManifest | null = null;
  private network: NeuroSanNetwork | null = null;
  private peerLinks: PeerLinkRegistry | null = null;

  public siteActions: SiteActionRegistry;
  public peerLoader: PeerAgentSiteLoader;

  private hops: ExecutionHop[] = [];
  private traces: TraceEvent[] = [];
  private budget: ExecutionBudget = {
    maxHops: 5,
    usedHops: 0,
    maxInvocations: 12,
    usedInvocations: 0,
    timeoutMs: 30000,
    elapsedMs: 0,
  };

  private callbacks: OrchestratorCallbacks;

  constructor(callbacks: OrchestratorCallbacks = {}) {
    this.callbacks = callbacks;
    this.siteActions = new SiteActionRegistry(callbacks.onActionConfirmation, {
      isAuthenticated: callbacks.isAuthenticated,
      onAddToCart: callbacks.onAddToCart,
      onFilterCatalog: callbacks.onFilterCatalog,
      onPlaceOrder: callbacks.onPlaceOrder,
      onTrackOrder: callbacks.onTrackOrder,
    });
    this.peerLoader = new PeerAgentSiteLoader(callbacks.onConsentRequest);
  }

  public setCallbacks(callbacks: OrchestratorCallbacks) {
    this.callbacks = callbacks;
    if (callbacks.onActionConfirmation) {
      this.siteActions.setConfirmationHandler(callbacks.onActionConfirmation);
    }
    this.siteActions.setCartCallbacks({
      isAuthenticated: callbacks.isAuthenticated,
      onAddToCart: callbacks.onAddToCart,
      onFilterCatalog: callbacks.onFilterCatalog,
      onPlaceOrder: callbacks.onPlaceOrder,
      onTrackOrder: callbacks.onTrackOrder,
    });
    if (callbacks.onConsentRequest) {
      this.peerLoader.setConsentHandler(callbacks.onConsentRequest);
    }
  }

  /**
   * Initializes runtime by loading published manifest, network, and default peer links
   */
  public async initialize(): Promise<void> {
    try {
      let networkRes = await fetch('/agents/aislexa_store.network.json');
      if (!networkRes.ok) {
        networkRes = await fetch('/agents/fashion_store.network.json');
      }

      const [manifestRes, linksRes] = await Promise.all([
        fetch('/agents/agent-manifest.json'),
        fetch('/agents/links.json'),
      ]);

      if (!manifestRes.ok || !networkRes.ok) {
        throw new Error('Failed to fetch published agent artifacts from /agents/');
      }

      this.manifest = await manifestRes.json();
      this.network = await networkRes.json();

      if (linksRes.ok) {
        this.peerLinks = await linksRes.json();
      }

      // Check for user-defined localStorage overrides for peer links
      const customLinks = localStorage.getItem('anas_agentic_custom_peer_links');
      if (customLinks && this.peerLinks) {
        try {
          const parsed = JSON.parse(customLinks);
          this.peerLinks.links = { ...this.peerLinks.links, ...parsed };
        } catch {
          // ignore error
        }
      }

      // Validate artifacts fail-closed
      const mVal = AgentWebValidator.validateManifest(this.manifest);
      if (!mVal.valid) {
        throw new Error(`Invalid Agent Manifest: ${mVal.errors.join(', ')}`);
      }

      const nVal = AgentWebValidator.validateNetwork(this.network);
      if (!nVal.valid) {
        throw new Error(`Invalid Network Definition: ${nVal.errors.join(', ')}`);
      }

      if (this.network) {
        // Check cycles
        const cycle = AgentWebValidator.detectCycles(this.network.agents);
        if (cycle) {
          throw new Error(`Deadlock / Cyclic delegation detected across internal agents: ${cycle.join(' -> ')}`);
        }
      }

      this.emitTrace('hop_started', 'system', 'aislexa_store', 'Storefront agent runtime initialized with zero-trust sly_data policies.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      this.emitTrace('error', 'system', 'aislexa_store', `Runtime Initialization Failed: ${msg}`);
      throw err;
    }
  }

  public getManifest(): AgentManifest | null {
    return this.manifest;
  }

  public getNetwork(): NeuroSanNetwork | null {
    return this.network;
  }

  public getPeerLinks(): PeerLinkRegistry | null {
    return this.peerLinks;
  }

  public getHops(): ExecutionHop[] {
    return [...this.hops];
  }

  public getTraces(): TraceEvent[] {
    return [...this.traces];
  }

  public getBudget(): ExecutionBudget {
    return { ...this.budget };
  }

  /**
   * Main multi-agent execution orchestrator
   */
  public async executeTask(
    userPrompt: string,
    mode: InferenceMode,
    byokConfig: BYOKConfig,
    onMessageUpdate?: (message: ChatMessage) => void,
    cartContext?: { items: CartItem[]; subtotal: number }
  ): Promise<ChatMessage> {
    if (!this.network) {
      await this.initialize();
    }

    if (!this.network) {
      throw new Error('Runtime failed to load agent network.');
    }

    const currentNetwork = this.network;

    // Reset budget and hops for fresh execution
    this.hops = [];
    this.budget = {
      maxHops: currentNetwork.execution_constraints?.max_hops || 5,
      usedHops: 0,
      maxInvocations: currentNetwork.execution_constraints?.max_agent_invocations || 12,
      usedInvocations: 0,
      timeoutMs: currentNetwork.execution_constraints?.timeout_ms || 30000,
      elapsedMs: 0,
    };
    this.updateBudget(0, 0);

    const startTime = Date.now();
    const frontManId = currentNetwork.front_man || 'order_concierge';
    const frontMan = currentNetwork.agents[frontManId];

    if (!frontMan) {
      throw new Error(`Front man "${frontManId}" not found in network.`);
    }

    this.emitTrace('hop_started', frontManId, currentNetwork.network_id, `Starting shopper request loop with front_man: "${frontManId}"`);
    this.callbacks.onActiveNodeChange?.(frontManId);

    // Dynamic cart calculation
    const totalItems = cartContext?.items?.length
      ? cartContext.items.reduce((s, it) => s + (it.quantity || 1), 0)
      : 1;
    const subtotal = cartContext?.subtotal ?? 25;
    const estWeight = Math.max(0.45, Number((totalItems * 0.45).toFixed(2)));
    const summary = cartContext?.items && cartContext.items.length > 0
      ? cartContext.items.map((it) => `${it.quantity}x ${it.product.name} (Size: ${it.size})`).join(', ')
      : '1x apparel item';

    // Private context simulating caller shopper session state with sly_data
    const sessionSlyData: Record<string, unknown> = {
      session_id: 'sess_shopper_' + Math.random().toString(36).substring(2, 8),
      destination_city: 'Austin, TX',
      postal_code: '12211',
      package_weight_kg: estWeight,
      order_subtotal: subtotal,
      item_count: totalItems,
      cart_items_summary: summary,
      // Sensitive fields that MUST be filtered across peer boundaries:
      shopper_card_number: '4111-XXXX-XXXX-9912',
      shopper_auth_token: 'secret_jwt_shopper_tok_9918237',
      shopper_cvv: '882',
      shopper_private_profile: 'VIP Gold Member with saved payment vault',
    };

    let streamBuffer = '';
    const assistantMessage: ChatMessage = {
      id: 'msg-' + Date.now(),
      role: 'assistant',
      agentId: frontManId,
      content: '',
      timestamp: new Date().toISOString(),
      toolCalls: [],
    };

    const handleStream = (chunk: string) => {
      streamBuffer += chunk;
      assistantMessage.content = streamBuffer;
      this.callbacks.onStreamChunk?.(frontManId, chunk);
      onMessageUpdate?.({ ...assistantMessage });
    };

    // Step 1: Execute front_man
    const availableTools = this.buildToolDefinitions(frontMan);

    this.checkBudget();
    this.budget.usedInvocations++;
    this.updateBudget(0, 1);

    const frontManResponse = await InferenceRouter.executeAgentStep({
      agent: frontMan,
      userPrompt,
      availableTools,
      mode,
      byokConfig,
      onStreamChunk: handleStream,
      sessionContext: sessionSlyData,
    });

    assistantMessage.content = frontManResponse.content;
    onMessageUpdate?.({ ...assistantMessage });

    // Step 2: Handle Tool Calls
    if (frontManResponse.toolCalls && frontManResponse.toolCalls.length > 0) {
      for (const toolCall of frontManResponse.toolCalls) {
        this.checkBudget();
        this.budget.usedHops++;
        this.updateBudget(1, 0);

        const currentHop: ExecutionHop = {
          hopNumber: this.budget.usedHops,
          sourceAgent: frontManId,
          targetAgent: toolCall.name,
          isPeer: false,
          timestamp: new Date().toISOString(),
          status: 'active',
          inputSummary: JSON.stringify(toolCall.args),
        };
        this.hops.push(currentHop);
        this.callbacks.onHopUpdate?.([...this.hops]);

        // A. Is it an internal delegate agent (e.g. customer_support)?
        if (currentNetwork.agents[toolCall.name]) {
          const delegateAgent = currentNetwork.agents[toolCall.name];
          this.emitTrace('agent_delegated', toolCall.name, currentNetwork.network_id, `Front man delegated to internal agent: "${toolCall.name}"`);
          this.callbacks.onActiveNodeChange?.(toolCall.name);

          this.budget.usedInvocations++;
          this.updateBudget(0, 1);

          let delegateStreamBuffer = '\n\n---\n';
          const delegateResponse = await InferenceRouter.executeAgentStep({
            agent: delegateAgent,
            userPrompt: JSON.stringify(toolCall.args),
            availableTools: this.buildToolDefinitions(delegateAgent),
            mode,
            byokConfig,
            onStreamChunk: (c) => {
              delegateStreamBuffer += c;
              assistantMessage.content = streamBuffer + delegateStreamBuffer;
              onMessageUpdate?.({ ...assistantMessage });
            },
          });

          streamBuffer += delegateStreamBuffer;
          currentHop.status = 'success';
          currentHop.outputSummary = delegateResponse.content.substring(0, 120) + '...';
          this.callbacks.onHopUpdate?.([...this.hops]);
        }
        // B. Is it a peer network link (e.g. shipping_estimator)?
        else if (this.peerLinks?.links[toolCall.name] || toolCall.name.includes('peer') || toolCall.name.includes('shipping')) {
          currentHop.isPeer = true;
          await this.executePeerLinkCall(toolCall.name, toolCall.args, frontMan, sessionSlyData, mode, byokConfig, currentHop, assistantMessage, onMessageUpdate);
        }
        // C. Is it a site action (e.g. add_to_cart, check_inventory_and_sizing)?
        else if (this.siteActions.getAction(toolCall.name)) {
          await this.executeSiteActionCall(toolCall.name, toolCall.args, frontManId, currentHop, assistantMessage, onMessageUpdate);
        }
      }
    }

    this.budget.elapsedMs = Date.now() - startTime;
    this.callbacks.onBudgetUpdate?.({ ...this.budget });
    this.callbacks.onActiveNodeChange?.(null);
    this.emitTrace('synthesis_completed', frontManId, currentNetwork.network_id, 'Shopper interaction successfully concluded.');

    return assistantMessage;
  }

  private async executePeerLinkCall(
    symbolicName: string,
    args: Record<string, unknown>,
    sourceAgent: AgentNode,
    sessionSlyData: Record<string, unknown>,
    mode: InferenceMode,
    byokConfig: BYOKConfig,
    hop: ExecutionHop,
    assistantMessage: ChatMessage,
    onMessageUpdate?: (msg: ChatMessage) => void
  ) {
    this.callbacks.onActiveNodeChange?.(symbolicName);
    const linkBinding = this.peerLinks?.links[symbolicName] || {
      target_network: 'shipping_estimator',
      url: '/peer-mock/shipping_estimator',
      symbolic_name: symbolicName,
      description: 'External Shipping & Delivery Estimator Network',
      requires_consent: true,
      sly_data_permitted_fields: ['destination_city', 'package_weight_kg', 'cart_items_summary', 'order_subtotal', 'item_count'],
    };

    hop.peerOrigin = linkBinding.url.startsWith('http') ? new URL(linkBinding.url).origin : window.location.origin;

    this.emitTrace('peer_resolved', sourceAgent.agent_id, this.network?.network_id || '', `Resolving peer link "${symbolicName}" -> URL: ${linkBinding.url}`);

    try {
      const permittedFields = linkBinding.sly_data_permitted_fields || ['destination_city', 'package_weight_kg', 'cart_items_summary', 'order_subtotal', 'item_count', 'tracking_number', 'shipment_id'];
      const peerRes = await this.peerLoader.loadPeerNetwork(linkBinding.url, sessionSlyData, permittedFields);

      this.emitTrace(
        'sly_data_filtered',
        sourceAgent.agent_id,
        linkBinding.target_network,
        `Sly_data sanitized across peer boundary. Permitted: [${Object.keys(peerRes.sanitizedContext).join(', ')}]. Strictly blocked: [${peerRes.blockedContextFields.join(', ')}]`
      );

      const peerFrontMan = peerRes.network.agents[peerRes.frontManId];
      if (!peerFrontMan) {
        throw new Error(`Remote peer front_man "${peerRes.frontManId}" not found in loaded network.`);
      }

      this.budget.usedInvocations++;
      this.updateBudget(0, 1);

      let peerStreamBuffer = '\n\n---\n';
      const peerResponse = await InferenceRouter.executeAgentStep({
        agent: peerFrontMan,
        userPrompt: JSON.stringify({ ...args, permitted_context: peerRes.sanitizedContext }),
        availableTools: [],
        mode,
        byokConfig,
        sessionContext: sessionSlyData,
        onStreamChunk: (c) => {
          peerStreamBuffer += c;
          assistantMessage.content += c;
          onMessageUpdate?.({ ...assistantMessage });
        },
      });

      hop.status = 'success';
      hop.outputSummary = peerResponse.content.substring(0, 120) + '...';
      this.callbacks.onHopUpdate?.([...this.hops]);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      hop.status = 'blocked';
      hop.outputSummary = `Blocked: ${msg}`;
      this.callbacks.onHopUpdate?.([...this.hops]);
      this.emitTrace('error', sourceAgent.agent_id, symbolicName, `Peer Execution Blocked: ${msg}`);

      assistantMessage.content += `\n\n> ⚠️ **Peer Delivery Estimator Notice:** ${msg}`;
      onMessageUpdate?.({ ...assistantMessage });
    }
  }

  private async executeSiteActionCall(
    actionName: string,
    args: Record<string, unknown>,
    agentId: string,
    hop: ExecutionHop,
    assistantMessage: ChatMessage,
    onMessageUpdate?: (msg: ChatMessage) => void
  ) {
    this.callbacks.onActiveNodeChange?.(actionName);
    this.emitTrace('action_requested', agentId, this.network?.network_id || '', `Agent "${agentId}" requested local site action: "${actionName}"`);

    const result = await this.siteActions.executeAction(actionName, args, {
      origin: window.location.origin,
      networkId: this.network?.network_id || 'fashion_store',
      agentId,
      sessionId: 'sess_' + Date.now(),
    });

    if (result.success) {
      hop.status = 'success';
      hop.outputSummary = result.message;
      this.emitTrace('action_executed', agentId, this.network?.network_id || '', `Site action "${actionName}" executed successfully.`);
      assistantMessage.content += `\n\n> 🛍️ **Cart Mutation Receipt:** \`${actionName}\` — ${result.message}`;
    } else {
      hop.status = 'blocked';
      hop.outputSummary = result.message;
      this.emitTrace('action_executed', agentId, this.network?.network_id || '', `Site action "${actionName}" aborted: ${result.message}`);
      assistantMessage.content += `\n\n> 🛑 **Action Aborted:** ${result.message}`;
    }

    this.callbacks.onHopUpdate?.([...this.hops]);
    onMessageUpdate?.({ ...assistantMessage });
  }

  private buildToolDefinitions(agent: AgentNode): ToolDefinition[] {
    const tools: ToolDefinition[] = [];

    // Internal delegates
    if (agent.delegates) {
      for (const delId of agent.delegates) {
        if (this.network?.agents[delId]) {
          const delAgent = this.network.agents[delId];
          tools.push({
            name: delId,
            description: `Delegate to internal support agent: ${delAgent.role}. ${delAgent.instruction.substring(0, 100)}...`,
            parameters: {
              type: 'object',
              properties: {
                inquiry: { type: 'string', description: 'Customer care or policy question' },
              },
              required: ['inquiry'],
            },
          });
        } else if (this.peerLinks?.links[delId] || delId === 'shipping_estimator' || delId === 'shipvex_shipping') {
          tools.push({
            name: delId,
            description: `Delegate to external peer network "${delId}" for dynamic logistics rates and delivery SLA estimation.`,
            parameters: {
              type: 'object',
              properties: {
                destination_city: { type: 'string', description: 'Destination city name' },
                package_weight_kg: { type: 'number', description: 'Estimated package weight in kg' },
              },
              required: ['destination_city'],
            },
          });
        }
      }
    }

    // Site actions
    if (agent.actions) {
      for (const actName of agent.actions) {
        const act = this.siteActions.getAction(actName);
        if (act) {
          tools.push({
            name: act.name,
            description: act.description,
            parameters: act.parameters,
          });
        }
      }
    }

    return tools;
  }

  private checkBudget() {
    if (this.budget.usedHops >= this.budget.maxHops) {
      throw new Error(`Execution Budget Exceeded: Max hops limit (${this.budget.maxHops}) reached.`);
    }
    if (this.budget.usedInvocations >= this.budget.maxInvocations) {
      throw new Error(`Execution Budget Exceeded: Max agent invocations (${this.budget.maxInvocations}) reached.`);
    }
  }

  private updateBudget(hopDelta: number, invocationDelta: number) {
    this.budget.usedHops += hopDelta;
    this.budget.usedInvocations += invocationDelta;
    this.callbacks.onBudgetUpdate?.({ ...this.budget });
  }

  private emitTrace(type: TraceEvent['type'], agentId: string, networkId: string, details: string, metadata?: Record<string, unknown>) {
    const event: TraceEvent = {
      id: 'trace-' + Math.random().toString(36).substring(2, 9),
      timestamp: new Date().toISOString(),
      type,
      agentId,
      networkId,
      details,
      metadata,
    };
    this.traces.push(event);
    this.callbacks.onTraceEvent?.(event);
  }
}
