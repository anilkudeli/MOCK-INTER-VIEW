import { CircuitBreaker } from './circuitBreaker.js';
import { checkConnectivity } from './connectivity.js';

export class ProviderRegistry {
  constructor({ env, localProvider, cloudProvider, logger, modeManager = null }) {
    this.env = env;
    this.localProvider = localProvider;
    this.cloudProvider = cloudProvider;
    this.logger = logger;
    this.modeManager = modeManager;
    this.breakers = new Map([
      ['ollama', new CircuitBreaker()],
      ['cloud', new CircuitBreaker()] 
    ]);
  }

  async providersForRequest() {
    const mode = this.modeManager?.mode() || this.env.APP_MODE;
    if (mode === 'offline') return this.localProvider ? [this.localProvider] : [];
    if (mode === 'online') return [this.cloudProvider, this.localProvider].filter(Boolean);
    const localHealthy = await checkConnectivity(this.env.LOCAL_AI_BASE_URL, this.env.SYNC_CONNECTIVITY_TIMEOUT_MS || 5000);
    if (!localHealthy && this.cloudProvider) return [this.cloudProvider, ...(this.localProvider ? [this.localProvider] : [])];
    return [this.localProvider, this.cloudProvider].filter(Boolean);
  }

  async execute(method, input, providerOverride) {
    let providers = await this.providersForRequest();
    if (providerOverride) {
      const overrideName = providerOverride === 'local' ? 'ollama' : 'cloud';
      providers = providers.filter((provider) => provider.name === overrideName);
      if (!providers.length) {
        providers = overrideName === 'cloud'
          ? [this.cloudProvider, this.localProvider].filter(Boolean)
          : [this.localProvider].filter(Boolean);
      }
    }
    let lastError;
    for (const provider of providers) {
      const breaker = this.breakers.get(provider.name);
      if (breaker?.isOpen()) continue;
      for (let attempt = 0; attempt <= this.env.AI_MAX_RETRIES; attempt += 1) {
        try {
          const data = await provider[method](input);
          breaker?.recordSuccess();
          this.logger.info({ provider: provider.name, model: provider.model, method, attempt: attempt + 1 }, 'AI provider request served');
          return { data, provider: provider.name, model: provider.model, promptVersion: input.promptVersion || 'v1' };
        } catch (error) {
          lastError = error;
          if (error.status === 429) break;
          if (attempt < this.env.AI_MAX_RETRIES) await new Promise((resolve) => setTimeout(resolve, Math.min(1000 * 2 ** attempt, 10000)));
        }
      }
      breaker?.recordFailure();
    }
    throw lastError || new Error('No AI provider is configured');
  }

  async status() {
    const statuses = [];
    for (const provider of [this.localProvider, this.cloudProvider].filter(Boolean)) {
      statuses.push(await provider.healthCheck());
    }
    return { mode: this.modeManager?.mode() || this.env.APP_MODE, providers: statuses };
  }
}
