import fs from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { setImmediate } from 'node:timers';
import { BadRequestError, ConflictError, NotFoundError } from '../utils/appError.js';
import { checksum, extensionFromMime, safeRandomName, textHash, validateMagic, safeInsideStorage } from '../utils/audioValidation.js';

const execFileAsync = promisify(execFile);

export class VoiceService {
  constructor({ repository, sttRegistry, ttsRegistry, env, logger, clock = () => new Date() }) {
    this.repository = repository;
    this.sttRegistry = sttRegistry;
    this.ttsRegistry = ttsRegistry;
    this.env = env;
    this.logger = logger;
    this.clock = clock;
  }

  async probeDuration(buffer) {
    if (!this.env.FFPROBE_PATH) return null;
    try {
      const os = await import('node:os');
      const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'mockmate-audio-'));
      const tempFile = path.join(tempDir, 'probe.audio');
      await fs.writeFile(tempFile, buffer);
      const { stdout } = await execFileAsync(this.env.FFPROBE_PATH, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', tempFile], { timeout: 10000, windowsHide: true });
      await fs.rm(tempDir, { recursive: true, force: true });
      const duration = Number(stdout.trim());
      return Number.isFinite(duration) ? duration : null;
    } catch { return null; }
  }

  async ensureStorage() { await fs.mkdir(this.env.UPLOAD_DIRECTORY, { recursive: true, mode: 0o700 }); }

  validateUpload(file, declaredDuration) {
    if (!file) throw new BadRequestError('Audio file is required');
    if (file.size > this.env.VOICE_MAX_SIZE_BYTES) throw new BadRequestError('Audio file exceeds the configured size limit');
    const allowedFormats = this.env.ALLOWED_AUDIO_FORMATS.split(',').map((item) => item.trim().toLowerCase());
    const allowedMime = this.env.ALLOWED_AUDIO_MIME_TYPES.split(',').map((item) => item.trim().toLowerCase());
    const extension = String(file.originalname || '').split('.').pop()?.toLowerCase();
    if (!allowedFormats.includes(extension) || !allowedMime.includes(String(file.mimetype || '').toLowerCase())) throw new BadRequestError('Unsupported audio format');
    const expectedExtension = extensionFromMime(String(file.mimetype).toLowerCase());
    if (!expectedExtension || extension !== expectedExtension) throw new BadRequestError('Audio extension and MIME type do not match');
    if (!validateMagic(file.buffer, String(file.mimetype).toLowerCase())) throw new BadRequestError('Audio file content is spoofed or invalid');
    const duration = Number(declaredDuration);
    if (Number.isFinite(duration) && duration > this.env.MAX_AUDIO_DURATION_SECONDS) throw new BadRequestError('Audio duration exceeds the configured limit');
  }

  async uploadAnswer(sessionId, questionId, userId, file, body = {}) {
    const session = await this.repository.findSession(sessionId, userId);
    if (!session) throw new NotFoundError('Interview session not found');
    if (session.mode !== 'voice') throw new ConflictError('This interview is not configured for voice answers');
    if (session.status !== 'in_progress') throw new ConflictError('Voice answers can only be uploaded while the interview is in progress');
    const question = await this.repository.findQuestion(sessionId, questionId);
    if (!question) throw new NotFoundError('Interview question not found');
    if (!question.presentedAt) throw new BadRequestError('Question must be presented before uploading an answer');

    this.validateUpload(file, body.durationSeconds);
    await this.ensureStorage();
    const probedDuration = await this.probeDuration(file.buffer);
    const duration = probedDuration ?? (Number(body.durationSeconds) > 0 ? Number(body.durationSeconds) : 0);
    if (duration > this.env.MAX_AUDIO_DURATION_SECONDS) throw new BadRequestError('Audio duration exceeds the configured limit');

    const used = await this.repository.userAudioBytes(userId);
    if (used + file.size > this.env.VOICE_USER_QUOTA_BYTES) throw new BadRequestError('Per-user audio storage quota exceeded');

    await this.repository.rerecord(sessionId, questionId, userId);
    const extension = extensionFromMime(String(file.mimetype).toLowerCase());
    const directory = path.resolve(this.env.UPLOAD_DIRECTORY, 'voice', 'answers', String(userId));
    await fs.mkdir(directory, { recursive: true, mode: 0o700 });
    const storagePath = path.join(directory, safeRandomName(extension));
    await fs.writeFile(storagePath, file.buffer, { flag: 'wx', mode: 0o600 });

    let audio;
    try {
      audio = await this.repository.createAudio({
        userId, sessionId, questionId, kind: 'answer', storagePath,
        mimeType: String(file.mimetype).toLowerCase(), size: file.size, duration,
        checksum: checksum(file.buffer), originalName: path.basename(file.originalname).slice(0, 255), transcriptionStatus: 'queued'
      });
      const transcription = await this.repository.createTranscription({
        audioId: audio._id, userId, sessionId, questionId, engine: 'pending', provider: 'pending', status: 'queued', retryCount: 0
      });
      setImmediate(() => this.processTranscription(transcription._id, audio, file.buffer).catch((error) => this.logger?.error({ err: error, audioId: String(audio._id) }, 'Voice transcription job failed')));
      return { audioId: String(audio._id), transcriptionId: String(transcription._id), status: 'queued', disclaimer: 'The transcript is an automated estimate and must not be treated as verified text.' };
    } catch (error) {
      await fs.rm(storagePath, { force: true });
      throw error;
    }
  }

  async processTranscription(transcriptionId, audio, buffer) {
    await this.repository.updateTranscription(transcriptionId, { status: 'processing', startedAt: this.clock(), errorCode: null });
    await this.repository.updateAudioStatus(audio._id, 'processing');
    try {
      const result = await this.sttRegistry.transcribe({ buffer, mimeType: audio.mimeType, language: null });
      const text = String(result.text || '').trim();
      if (!text) throw new Error('STT engine returned no transcript');
      const now = this.clock();
      await this.repository.updateTranscription(transcriptionId, { text, language: result.language || null, confidence: result.confidence ?? null, engine: 'stt-http', provider: result.provider, model: result.model || null, status: 'completed', completedAt: now, errorCode: null });
      await this.repository.updateAudioStatus(audio._id, 'completed');

      const existing = await this.repository.findAnswer(audio.sessionId, audio.questionId, audio.userId);
      if (!existing) {
        await this.repository.createAnswer({
          sessionId: audio.sessionId, questionId: audio.questionId, userId: audio.userId,
          answerText: text, transcript: text, audioRef: audio._id,
          operationId: `voice-${audio._id}`, submittedAt: now,
          timeTakenSeconds: Math.max(0, Math.floor((now.getTime() - new Date((await this.repository.findQuestion(audio.sessionId, audio.questionId)).presentedAt).getTime()) / 1000))
        });
      } else {
        await this.repository.updateAnswerTranscript(existing._id, { answerText: text, transcript: text, audioRef: audio._id });
      }
    } catch {
      await this.repository.updateTranscription(transcriptionId, { status: 'failed', completedAt: this.clock(), errorCode: 'STT_FAILED' });
      await this.repository.updateAudioStatus(audio._id, 'failed');
    }
  }

  async getQuestionAudio(sessionId, questionId, userId) {
    const session = await this.repository.findSession(sessionId, userId);
    if (!session) throw new NotFoundError('Interview session not found');
    if (session.mode !== 'voice') throw new ConflictError('This interview is not configured for voice');
    const question = await this.repository.findQuestion(sessionId, questionId);
    if (!question) throw new NotFoundError('Interview question not found');
    if (String(question.text).length > 4000) throw new BadRequestError('Question text is too long for synthesis');

    const hash = textHash(`${question.text}|${question.category}|${question.difficulty}`);
    const cached = await this.repository.findCachedTTS(questionId, hash);
    if (cached) return cached;

    const result = await this.ttsRegistry.synthesize({ text: question.text });
    await this.ensureStorage();
    const directory = path.resolve(this.env.UPLOAD_DIRECTORY, 'voice', 'tts', String(userId));
    await fs.mkdir(directory, { recursive: true, mode: 0o700 });
    const mimeType = String(result.mimeType || 'audio/mpeg').toLowerCase();
    const extension = extensionFromMime(mimeType) || 'mp3';
    const storagePath = path.join(directory, safeRandomName(extension));
    await fs.writeFile(storagePath, result.buffer, { flag: 'wx', mode: 0o600 });
    return this.repository.createAudio({
      userId, sessionId, questionId, kind: 'tts', storagePath, mimeType, size: result.buffer.length,
      duration: 0, checksum: checksum(result.buffer), textHash: hash, transcriptionStatus: 'completed'
    });
  }

  async streamAudio(audioId, userId) {
    const audio = await this.repository.findAudio(audioId, userId);
    if (!audio) throw new NotFoundError('Audio not found');
    if (!safeInsideStorage(audio.storagePath, this.env.UPLOAD_DIRECTORY)) throw new BadRequestError('Invalid private audio storage path');
    await fs.access(audio.storagePath);
    return audio;
  }

  async deleteAudio(audioId, userId) {
    const audio = await this.repository.findAudio(audioId, userId);
    if (!audio) throw new NotFoundError('Audio not found');
    await this.repository.deleteAudioAndTranscription(audioId, userId);
    await fs.rm(audio.storagePath, { force: true });
    return { id: String(audioId), deleted: true };
  }

  async getTranscription(transcriptionId, userId) {
    const transcription = await this.repository.findTranscription(transcriptionId, userId);
    if (!transcription) throw new NotFoundError('Transcription not found');
    return transcription;
  }

  async retryTranscription(transcriptionId, userId) {
    const transcription = await this.repository.findTranscription(transcriptionId, userId);
    if (!transcription) throw new NotFoundError('Transcription not found');
    if (transcription.status === 'processing' || transcription.status === 'queued') return transcription;
    const audio = await this.repository.findAudio(transcription.audioId, userId);
    if (!audio) throw new NotFoundError('Audio not found');
    await fs.access(audio.storagePath);
    const buffer = await fs.readFile(audio.storagePath);
    await this.repository.updateTranscription(transcriptionId, { status: 'queued', retryCount: transcription.retryCount + 1, errorCode: null });
    await this.repository.updateAudioStatus(audio._id, 'queued');
    setImmediate(() => this.processTranscription(transcriptionId, audio, buffer).catch((error) => this.logger?.error({ err: error }, 'STT retry failed')));
    return this.repository.findTranscription(transcriptionId, userId);
  }

  async correctTranscription(transcriptionId, userId, correctedText) {
    const transcription = await this.repository.findTranscription(transcriptionId, userId);
    if (!transcription) throw new NotFoundError('Transcription not found');
    const text = String(correctedText || '').trim();
    if (!text) throw new BadRequestError('Corrected transcript cannot be empty');
    if (text.length > 20000) throw new BadRequestError('Corrected transcript is too long');
    const updated = await this.repository.updateTranscription(transcriptionId, { correctedText: text, status: 'corrected' });
    const audio = await this.repository.findAudio(transcription.audioId, userId);
    if (audio) await this.repository.updateAudioStatus(audio._id, 'corrected');
    const answer = await this.repository.findAnswer(transcription.sessionId, transcription.questionId, userId);
    if (answer) await this.repository.updateAnswerTranscript(answer._id, { transcript: text, answerText: text });
    return updated;
  }

  async cleanupExpired() {
    const cutoff = new Date(this.clock().getTime() - this.env.FILE_RETENTION_DAYS * 24 * 60 * 60 * 1000);
    const expired = await this.repository.listRetentionExpired(cutoff);
    let deleted = 0;
    for (const audio of expired) {
      const removed = await this.repository.softDeleteAudio(audio._id);
      if (removed) {
        await fs.rm(audio.storagePath, { force: true });
        deleted += 1;
      }
    }
    return { deleted, cutoff };
  }
}
