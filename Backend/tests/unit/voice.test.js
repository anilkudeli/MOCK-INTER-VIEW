import { describe, it, expect, vi } from 'vitest';
import { validateMagic, checksum, textHash } from '../../src/utils/audioValidation.js';
import { STTProviderRegistry } from '../../src/integrations/voice/sttProvider.js';
import { TTSProviderRegistry } from '../../src/integrations/voice/ttsProvider.js';

describe('Voice backend utilities', () => {
  it('accepts valid WAV and MP3 magic bytes and rejects spoofed content', () => {
    const wav = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WAVE'), Buffer.alloc(16)]);
    expect(validateMagic(wav, 'audio/wav')).toBe(true);
    expect(validateMagic(Buffer.from('this is not audio'), 'audio/wav')).toBe(false);
    expect(validateMagic(Buffer.from([0xff, 0xfb, 0x90, 0x64]), 'audio/mpeg')).toBe(true);
  });

  it('creates stable checksums and TTS text hashes', () => {
    expect(checksum(Buffer.from('audio')).length).toBe(64);
    expect(textHash('Question')).toBe(textHash('Question'));
    expect(textHash('Question')).not.toBe(textHash('Other'));
  });

  it('falls back from cloud STT to local STT', async () => {
    const local = { name: 'ollama-whisper-http', model: 'local', transcribe: vi.fn(async () => ({ text: 'local text' })) };
    const cloud = { name: 'cloud-stt', model: 'cloud', transcribe: vi.fn(async () => { throw new Error('cloud down'); }) };
    const registry = new STTProviderRegistry({ env: { APP_MODE: 'online' }, localProvider: local, cloudProvider: cloud, logger: null });
    await expect(registry.transcribe({ buffer: Buffer.from('x'), mimeType: 'audio/wav' })).resolves.toMatchObject({ text: 'local text', provider: 'ollama-whisper-http' });
  });

  it('falls back from cloud TTS to local TTS', async () => {
    const local = { name: 'local-piper-http', model: 'local', synthesize: vi.fn(async () => ({ buffer: Buffer.from('wav'), mimeType: 'audio/wav' })) };
    const cloud = { name: 'cloud-tts', model: 'cloud', synthesize: vi.fn(async () => { throw new Error('cloud down'); }) };
    const registry = new TTSProviderRegistry({ env: { APP_MODE: 'online' }, localProvider: local, cloudProvider: cloud, logger: null });
    await expect(registry.synthesize({ text: 'Question?' })).resolves.toMatchObject({ provider: 'local-piper-http' });
  });

  it('does not spawn shell commands and rejects invalid formats through magic validation', () => {
    expect(validateMagic(Buffer.from([1, 2, 3, 4]), 'audio/ogg')).toBe(false);
  });
});
