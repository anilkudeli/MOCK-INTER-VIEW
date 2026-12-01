import { describe, it, expect, vi } from 'vitest';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { VoiceService } from '../../src/services/voice.service.js';

function wavBuffer() { return Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WAVE'), Buffer.alloc(64)]); }

describe('VoiceService', () => {
  it('rejects spoofed audio and excessive duration', async () => {
    const repo = { userAudioBytes: vi.fn(async () => 0) };
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'mockmate-voice-test-'));
    const service = new VoiceService({ repository: repo, sttRegistry: {}, ttsRegistry: {}, env: { UPLOAD_DIRECTORY: dir, VOICE_MAX_SIZE_BYTES: 1000000, ALLOWED_AUDIO_FORMATS: 'wav', ALLOWED_AUDIO_MIME_TYPES: 'audio/wav', MAX_AUDIO_DURATION_SECONDS: 60, VOICE_USER_QUOTA_BYTES: 1000000 }, logger: null });
    expect(() => service.validateUpload({ originalname: 'bad.wav', mimetype: 'audio/wav', size: 12, buffer: Buffer.from('spoof') }, 10)).toThrow();
    expect(() => service.validateUpload({ originalname: 'long.wav', mimetype: 'audio/wav', size: 12, buffer: wavBuffer() }, 61)).toThrow();
    await fs.rm(dir, { recursive: true, force: true });
  });

  it('uses cached TTS and does not synthesize again', async () => {
    const cached = { _id: 'cached', kind: 'tts', storagePath: '/tmp/cached.mp3' };
    const repo = { findSession: vi.fn(async () => ({ mode: 'voice' })), findQuestion: vi.fn(async () => ({ text: 'Question?' })), findCachedTTS: vi.fn(async () => cached) };
    const synthesize = vi.fn();
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'mockmate-tts-test-'));
    const service = new VoiceService({ repository: repo, sttRegistry: {}, ttsRegistry: { synthesize }, env: { UPLOAD_DIRECTORY: dir, VOICE_MAX_SIZE_BYTES: 1000000, MAX_AUDIO_DURATION_SECONDS: 600, VOICE_USER_QUOTA_BYTES: 1000000 }, logger: null });
    await expect(service.getQuestionAudio('507f1f77bcf86cd799439011', '507f1f77bcf86cd799439012', '507f1f77bcf86cd799439013')).resolves.toBe(cached);
    expect(synthesize).not.toHaveBeenCalled();
    await fs.rm(dir, { recursive: true, force: true });
  });

  it('transcription success creates a linked InterviewAnswer', async () => {
    const now = new Date();
    const repo = {
      updateTranscription: vi.fn(async () => ({ status: 'completed' })),
      updateAudioStatus: vi.fn(async () => ({})),
      findAnswer: vi.fn(async () => null),
      findQuestion: vi.fn(async () => ({ presentedAt: now })),
      createAnswer: vi.fn(async (data) => data)
    };
    const sttRegistry = { transcribe: vi.fn(async () => ({ text: 'I used an index', language: 'en', confidence: 0.9, provider: 'mock-stt', model: 'mock' })) };
    const service = new VoiceService({ repository: repo, sttRegistry, ttsRegistry: {}, env: {}, logger: null, clock: () => now });
    const audio = { _id: '507f1f77bcf86cd799439014', sessionId: '507f1f77bcf86cd799439011', questionId: '507f1f77bcf86cd799439012', userId: '507f1f77bcf86cd799439013', mimeType: 'audio/wav' };
    await service.processTranscription('507f1f77bcf86cd799439015', audio, wavBuffer());
    expect(repo.createAnswer).toHaveBeenCalledWith(expect.objectContaining({ transcript: 'I used an index', audioRef: audio._id }));
  });

  it('removes expired voice files during retention cleanup', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'mockmate-cleanup-test-'));
    const file = path.join(dir, 'expired.wav');
    await fs.writeFile(file, wavBuffer());
    const repo = {
      listRetentionExpired: vi.fn(async () => [{ _id: 'expired', storagePath: file }]),
      softDeleteAudio: vi.fn(async () => ({ _id: 'expired' }))
    };
    const service = new VoiceService({ repository: repo, sttRegistry: {}, ttsRegistry: {}, env: { UPLOAD_DIRECTORY: dir, FILE_RETENTION_DAYS: 30 }, logger: null, clock: () => new Date('2026-11-25T00:00:00Z') });
    await expect(service.cleanupExpired()).resolves.toMatchObject({ deleted: 1 });
    await expect(fs.access(file)).rejects.toBeTruthy();
    await fs.rm(dir, { recursive: true, force: true });
  });

  it('enforces owner lookup and physical cleanup on delete', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'mockmate-delete-test-'));
    const file = path.join(dir, 'answer.wav');
    await fs.writeFile(file, wavBuffer());
    const repo = {
      findAudio: vi.fn(async (_id, userId) => userId === 'owner' ? { _id: 'audio', userId, storagePath: file, mimeType: 'audio/wav' } : null),
      deleteAudioAndTranscription: vi.fn(async () => ({}))
    };
    const service = new VoiceService({ repository: repo, sttRegistry: {}, ttsRegistry: {}, env: { UPLOAD_DIRECTORY: dir }, logger: null });
    await expect(service.streamAudio('audio', 'foreign')).rejects.toMatchObject({ statusCode: 404 });
    await expect(service.deleteAudio('audio', 'owner')).resolves.toEqual({ id: 'audio', deleted: true });
    await expect(fs.access(file)).rejects.toBeTruthy();
    await fs.rm(dir, { recursive: true, force: true });
  });

  it('transcription failure is status-failed and leaves answer absent', async () => {
    const repo = { updateTranscription: vi.fn(async () => ({})), updateAudioStatus: vi.fn(async () => ({})) };
    const sttRegistry = { transcribe: vi.fn(async () => { throw new Error('engine down'); }) };
    const service = new VoiceService({ repository: repo, sttRegistry, ttsRegistry: {}, env: {}, logger: null });
    await service.processTranscription('transcription-id', { _id: 'audio-id', mimeType: 'audio/wav' }, wavBuffer());
    expect(repo.updateTranscription).toHaveBeenCalledWith('transcription-id', expect.objectContaining({ status: 'failed', errorCode: 'STT_FAILED' }));
  });
});
