import { AIHttpError, fetchWithTimeout } from '../ai/httpClient.js';

export class TTSProviderRegistry {
  constructor({ env, localProvider, cloudProvider, logger, modeManager = null }) { this.env = env; this.localProvider = localProvider; this.cloudProvider = cloudProvider; this.logger = logger; this.modeManager = modeManager; }
  providersForRequest() {
    const mode = this.modeManager?.mode() || this.env.APP_MODE;
    if (mode === 'offline') return [this.localProvider].filter(Boolean);
    if (mode === 'online') return [this.cloudProvider, this.localProvider].filter(Boolean);
    return [this.localProvider, this.cloudProvider].filter(Boolean);
  }
  async synthesize(input) {
    let lastError;
    for (const provider of this.providersForRequest()) {
      try {
        const result = await provider.synthesize(input);
        this.logger?.info({ provider: provider.name, model: provider.model }, 'TTS provider served audio');
        return { ...result, provider: provider.name, model: provider.model };
      } catch (error) { lastError = error; }
    }
    throw lastError || new Error('No text-to-speech provider is configured');
  }
}

export class LocalTTSProvider {
  constructor(env, http = fetchWithTimeout) { this.name = 'local-piper-http'; this.model = env.LOCAL_TTS_MODEL || ''; this.env = env; this.http = http; }
  async synthesize({ text }) {
    if (!this.env.LOCAL_TTS_BASE_URL) throw new Error('Local TTS is not configured');
    const response = await this.http(`${this.env.LOCAL_TTS_BASE_URL.replace(/\/$/, '')}/v1/audio/speech`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model: this.model, input: text, response_format: 'mp3' }) }, this.env.VOICE_TTS_TIMEOUT_MS);
    if (!response.ok) throw new AIHttpError(`Local TTS returned HTTP ${response.status}`, response.status);
    return { buffer: Buffer.from(await response.arrayBuffer()), mimeType: response.headers.get('content-type') || 'audio/mpeg' };
  }
}

export class CloudTTSProvider {
  constructor(env, http = fetchWithTimeout) { this.name = 'cloud-tts'; this.model = env.CLOUD_TTS_MODEL || ''; this.env = env; this.http = http; }
  async synthesize({ text }) {
    if (!this.env.CLOUD_TTS_BASE_URL || !this.env.CLOUD_TTS_API_KEY) throw new Error('Cloud TTS is not configured');
    const response = await this.http(`${this.env.CLOUD_TTS_BASE_URL.replace(/\/$/, '')}/audio/speech`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${this.env.CLOUD_TTS_API_KEY}` }, body: JSON.stringify({ model: this.model, input: text, response_format: 'mp3' }) }, this.env.VOICE_TTS_TIMEOUT_MS);
    if (!response.ok) throw new AIHttpError(`Cloud TTS returned HTTP ${response.status}`, response.status);
    return { buffer: Buffer.from(await response.arrayBuffer()), mimeType: response.headers.get('content-type') || 'audio/mpeg' };
  }
}
