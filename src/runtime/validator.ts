import type { AgentManifest, NeuroSanNetwork, AgentNode } from '../types/agentWeb';

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export class AgentWebValidator {
  /**
   * Validate agent-manifest.json according to MVP Profile 0.3
   */
  public static validateManifest(manifest: unknown): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    if (!manifest || typeof manifest !== 'object') {
      return { valid: false, errors: ['Manifest must be a non-null JSON object.'], warnings: [] };
    }

    const m = manifest as Partial<AgentManifest>;

    if (m.spec_version !== '0.3') {
      errors.push(`Invalid or unsupported spec_version "${m.spec_version}". Expected "0.3".`);
    }

    if (!m.site_id || typeof m.site_id !== 'string') {
      errors.push('Manifest missing required string property "site_id".');
    }

    if (!m.networks || typeof m.networks !== 'object' || Object.keys(m.networks).length === 0) {
      errors.push('Manifest must define at least one published network in "networks".');
    } else {
      for (const [netId, netDef] of Object.entries(m.networks)) {
        if (!netDef || typeof netDef !== 'object') {
          errors.push(`Network "${netId}" definition is invalid.`);
          continue;
        }
        if (!netDef.front_man) {
          errors.push(`Network "${netId}" must declare a "front_man" entry point.`);
        }
        if (!netDef.hocon) {
          errors.push(`Network "${netId}" must declare a "hocon" path to its network definition.`);
        }
      }
    }

    if (!m.peer_policy) {
      warnings.push('Manifest does not declare "peer_policy"; defaulting to strict deny-all.');
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    };
  }

  /**
   * Validate a resolved Neuro SAN-compatible Network definition
   */
  public static validateNetwork(network: unknown): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    if (!network || typeof network !== 'object') {
      return { valid: false, errors: ['Network definition must be a valid JSON object.'], warnings: [] };
    }

    const n = network as Partial<NeuroSanNetwork>;

    if (!n.network_id || typeof n.network_id !== 'string') {
      errors.push('Network definition missing required string "network_id".');
    }

    if (!n.front_man || typeof n.front_man !== 'string') {
      errors.push('Network definition missing required string "front_man".');
    }

    if (!n.agents || typeof n.agents !== 'object' || Object.keys(n.agents).length === 0) {
      errors.push('Network definition must contain at least one agent in "agents".');
      return { valid: false, errors, warnings };
    }

    // Verify front_man exists in agents map
    if (n.front_man && !n.agents[n.front_man]) {
      errors.push(`Declared front_man "${n.front_man}" does not exist in agents map.`);
    }

    // Verify agent definitions and references
    const agentIds = new Set(Object.keys(n.agents));
    for (const [agentId, agentNode] of Object.entries(n.agents)) {
      const agent = agentNode as Partial<AgentNode>;
      if (!agent.role) {
        warnings.push(`Agent "${agentId}" has no specified role.`);
      }
      if (!agent.instruction) {
        errors.push(`Agent "${agentId}" is missing required "instruction".`);
      }

      // Check delegate existence or flag as external/symbolic
      if (Array.isArray(agent.delegates)) {
        for (const delegateId of agent.delegates) {
          if (!agentIds.has(delegateId)) {
            // Can be an external peer link
            warnings.push(`Agent "${agentId}" delegates to "${delegateId}", which is not internal (treated as peer link).`);
          }
        }
      }
    }

    // Check for direct self-delegation cycles
    for (const [agentId, agentNode] of Object.entries(n.agents)) {
      const agent = agentNode as Partial<AgentNode>;
      if (agent.delegates?.includes(agentId)) {
        errors.push(`Direct cycle detected: Agent "${agentId}" delegates to itself.`);
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    };
  }

  /**
   * Detect infinite delegation cycles across internal agents
   */
  public static detectCycles(agents: Record<string, { delegates?: string[] }>): string[] | null {
    const visited = new Set<string>();
    const recStack = new Set<string>();
    const cyclePath: string[] = [];

    function dfs(node: string, path: string[]): boolean {
      visited.add(node);
      recStack.add(node);
      path.push(node);

      const delegates = agents[node]?.delegates || [];
      for (const next of delegates) {
        if (!agents[next]) continue; // External peer
        if (!visited.has(next)) {
          if (dfs(next, [...path])) return true;
        } else if (recStack.has(next)) {
          cyclePath.push(...path, next);
          return true;
        }
      }

      recStack.delete(node);
      return false;
    }

    for (const agentId of Object.keys(agents)) {
      if (!visited.has(agentId)) {
        if (dfs(agentId, [])) {
          return cyclePath;
        }
      }
    }

    return null;
  }
}
