import { Blob } from 'node:buffer';
import { AIHttpError, fetchWithTimeout } from '../ai/httpClient.js';

export class STTProviderRegistry {
  constructor({ env, localProvider, cloudProvider, logger, modeManager = null }) { this.env = env; this.localProvider = localProvider; this.cloudProvider = cloudProvider; this.logger = logger; this.modeManager = modeManager; }
  providersForRequest() {
    const mode = this.modeManager?.mode() || this.env.APP_MODE;
    if (mode === 'offline') return [this.localProvider].filter(Boolean);
    if (mode === 'online') return [this.cloudProvider, this.localProvider].filter(Boolean);
    return [this.localProvider, this.cloudProvider].filter(Boolean);
  }
  async transcribe(input) {
    let lastError;
    for (const provider of this.providersForRequest()) {
      try {
        const result = await provider.transcribe(input);
        this.logger?.info({ provider: provider.name, model: provider.model }, 'STT provider served transcription');
        return { ...result, provider: provider.name, model: provider.model };
      } catch (error) { lastError = error; }
    }
    throw lastError || new Error('No speech-to-text provider is configured');
  }
}

export class LocalSTTProvider {
  constructor(env, http = fetchWithTimeout) { this.name = 'local-whisper-http'; this.model = env.LOCAL_STT_MODEL || ''; this.env = env; this.http = http; }
  async transcribe({ buffer, mimeType, language }) {
    if (!this.env.LOCAL_STT_BASE_URL) throw new Error('Local STT is not configured');
    const form = new globalThis.FormData();
    form.append('file', new Blob([Buffer.from(buffer)], { type: mimeType }), 'answer.audio');
    if (language) form.append('language', language);
    if (this.model) form.append('model', this.model);
    const response = await this.http(`${this.env.LOCAL_STT_BASE_URL.replace(/\/$/, '')}/v1/audio/transcriptions`, { method: 'POST', body: form }, this.env.VOICE_TRANSCRIPTION_TIMEOUT_MS);
    if (!response.ok) throw new AIHttpError(`Local STT returned HTTP ${response.status}`, response.status);
    const body = await response.json();
    return { text: String(body.text || '').trim(), language: body.language || language || null, confidence: body.confidence ?? null };
  }
}

export class CloudSTTProvider {
  constructor(env, http = fetchWithTimeout) { this.name = 'cloud-stt'; this.model = env.CLOUD_STT_MODEL || ''; this.env = env; this.http = http; }
  async transcribe({ buffer, mimeType, language }) {
    if (!this.env.CLOUD_STT_BASE_URL || !this.env.CLOUD_STT_API_KEY) throw new Error('Cloud STT is not configured');
    const form = new globalThis.FormData();
    form.append('file', new Blob([Buffer.from(buffer)], { type: mimeType }), 'answer.audio');
    if (language) form.append('language', language);
    if (this.model) form.append('model', this.model);
    const response = await this.http(`${this.env.CLOUD_STT_BASE_URL.replace(/\/$/, '')}/audio/transcriptions`, { method: 'POST', headers: { authorization: `Bearer ${this.env.CLOUD_STT_API_KEY}` }, body: form }, this.env.VOICE_TRANSCRIPTION_TIMEOUT_MS);
    if (!response.ok) throw new AIHttpError(`Cloud STT returned HTTP ${response.status}`, response.status);
    const body = await response.json();
    return { text: String(body.text || '').trim(), language: body.language || language || null, confidence: body.confidence ?? null };
  }
}
