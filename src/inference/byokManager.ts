import type { BYOKConfig } from '../types/agentWeb';

const STORAGE_KEY = 'anas_agentic_byok_config_v1';

export class BYOKManager {
  /**
   * Load active BYOK configuration from origin-scoped localStorage
   */
  public static loadConfig(): BYOKConfig {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed.routerUrl && parsed.model) {
          return {
            routerUrl: parsed.routerUrl,
            apiKey: parsed.apiKey || '',
            model: parsed.model,
            customHeaders: parsed.customHeaders || {},
          };
        }
      }
    } catch (e) {
      console.warn('Failed to parse stored BYOK config:', e);
    }

    // Default BYOK template
    return {
      routerUrl: 'https://api.openai.com/v1',
      apiKey: '',
      model: 'gpt-4o',
      customHeaders: {},
    };
  }

  /**
   * Save BYOK configuration to origin-scoped localStorage
   */
  public static saveConfig(config: BYOKConfig): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  }

  /**
   * Wipe stored API key and profile completely from origin storage
   */
  public static wipeConfig(): void {
    localStorage.removeItem(STORAGE_KEY);
  }

  /**
   * Mask API key for secure presentation in UI (e.g. sk-proj-...4f8A)
   */
  public static maskKey(key: string): string {
    if (!key) return '(No Key Set)';
    if (key.length <= 8) return '********';
    return `${key.slice(0, 4)}••••••••${key.slice(-4)}`;
  }
}

