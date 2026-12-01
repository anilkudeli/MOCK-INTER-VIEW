import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import path from 'node:path';
import { NotFoundError, BadRequestError } from '../utils/appError.js';
import { validateSafeOriginalName, detectResumeMime } from '../utils/fileValidation.js';
import { extractResumeText } from '../integrations/resume/resumeTextExtractor.js';
import { extractDeterministic } from '../integrations/resume/resumeExtractor.js';
import { enrichResumeWithAI } from '../integrations/resume/aiEnrichmentHook.js';

export class ResumeService {
  constructor({ repository, env, logger, aiService = null }) { Object.assign(this, { repository, env, logger, aiService }); }

  async parseBuffer(buffer, mimeType, userId = null) {
    let text;
    try { text = await extractResumeText(buffer, mimeType); }
    catch (error) { this.logger.warn({ err: error }, 'Resume text extraction failed'); return { text: '', status: 'failed', parsed: extractDeterministic(''), confidence: 'unknown' }; }
    if (!text.trim()) return { text: '', status: 'no_extractable_text', parsed: extractDeterministic(''), confidence: 'unknown' };
    const parsed = extractDeterministic(text, await this.repository.listSkills());
    const enriched = await enrichResumeWithAI(parsed, { aiService: this.aiService, userId });
    return { text: text.slice(0, 200000), status: 'completed', parsed: enriched, confidence: parsed.parsingConfidence };
  }

  async upload(userId, file, _options = {}) {
    if (!file) throw new BadRequestError('Resume file is required');
    let originalName;
    try { originalName = validateSafeOriginalName(file.originalname); } catch (error) { if (file.path) await fs.rm(file.path, { force: true }); throw new BadRequestError(error.message); }
    const mimeType = detectResumeMime(file.buffer || await fs.readFile(file.path), originalName);
    if (!mimeType) { if (file.path) await fs.rm(file.path, { force: true }); throw new BadRequestError('File type or magic bytes are invalid'); }
    if (file.size === 0) throw new BadRequestError('Empty files are not allowed');
    if (file.size > this.env.RESUME_MAX_SIZE_BYTES) { if (file.path) await fs.rm(file.path, { force: true }); throw new BadRequestError('Resume file exceeds maximum size'); }

    const buffer = file.buffer || await fs.readFile(file.path);
    const checksum = crypto.createHash('sha256').update(buffer).digest('hex');
    await fs.mkdir(this.env.UPLOAD_DIRECTORY, { recursive: true });
    const storedFileName = `${crypto.randomUUID()}${mimeType === 'application/pdf' ? '.pdf' : '.docx'}`;
    const storagePath = path.resolve(this.env.UPLOAD_DIRECTORY, storedFileName);
    await fs.writeFile(storagePath, buffer, { flag: 'wx', mode: 0o600 });

    const parsedResult = await this.parseBuffer(buffer, mimeType, userId);
    const existingPrimary = await this.repository.list(userId).then((items) => items.find((item) => item.isPrimary));
    const resume = await this.repository.create({
      userId, originalFileName: originalName, storedFileName, mimeType, size: buffer.length, checksum, storagePath,
      extractedText: parsedResult.text, parsed: parsedResult.parsed, parsingStatus: parsedResult.status,
      parsingConfidence: parsedResult.confidence, isPrimary: !existingPrimary
    });
    return resume;
  }

  async list(userId) { return this.repository.list(userId); }
  async get(userId, id) { const resume = await this.repository.findOwner(userId, id); if (!resume) throw new NotFoundError('Resume not found'); return resume; }
  async download(userId, id) {
    const resume = await this.repository.findOwner(userId, id).select('+storagePath');
    if (!resume) throw new NotFoundError('Resume not found');
    await fs.access(resume.storagePath);
    return resume;
  }
  async replace(userId, id, file, edit = {}) {
    const existing = await this.repository.findOwner(userId, id).select('+storagePath');
    if (!existing) throw new NotFoundError('Resume not found');
    if (file) {
      let originalName;
      try { originalName = validateSafeOriginalName(file.originalname); } catch (error) { throw new BadRequestError(error.message); }
      const buffer = file.buffer;
      const mimeType = detectResumeMime(buffer, originalName);
      if (!mimeType) throw new BadRequestError('File type or magic bytes are invalid');
      if (buffer.length === 0) throw new BadRequestError('Empty files are not allowed');
      if (buffer.length > this.env.RESUME_MAX_SIZE_BYTES) throw new BadRequestError('Resume file exceeds maximum size');
      await fs.rm(existing.storagePath, { force: true });
      const storedFileName = `${crypto.randomUUID()}${mimeType === 'application/pdf' ? '.pdf' : '.docx'}`;
      const storagePath = path.resolve(this.env.UPLOAD_DIRECTORY, storedFileName);
      await fs.mkdir(this.env.UPLOAD_DIRECTORY, { recursive: true });
      await fs.writeFile(storagePath, buffer, { flag: 'wx', mode: 0o600 });
      const parsed = await this.parseBuffer(buffer, mimeType, userId);
      await this.repository.update(id, {
        originalFileName: originalName,
        storedFileName,
        mimeType,
        size: buffer.length,
        checksum: crypto.createHash('sha256').update(buffer).digest('hex'),
        storagePath,
        extractedText: parsed.text,
        parsed: parsed.parsed,
        parsingStatus: parsed.status,
        parsingConfidence: parsed.confidence,
        version: existing.version + 1
      });
      return this.repository.findOwner(userId, id);
    }
    if (edit.parsed) {
      existing.parsed = edit.parsed;
      existing.parsingNote = 'Parsed fields edited by user; extracted fields may be inaccurate.';
      existing.version += 1;
    }
    await existing.save();
    return existing;
  }
  async setPrimary(userId, id) {
    const resume = await this.repository.findOwner(userId, id); if (!resume) throw new NotFoundError('Resume not found');
    await this.repository.clearPrimary(userId, id);
    resume.isPrimary = true; resume.version += 1; await resume.save(); return resume;
  }
  async delete(userId, id) {
    const resume = await this.repository.findOwner(userId, id).select('+storagePath');
    if (!resume) throw new NotFoundError('Resume not found');
    await fs.rm(resume.storagePath, { force: true });
    await this.repository.softDelete(id);
    if (resume.isPrimary) {
      const remaining = await this.repository.list(userId);
      if (remaining[0]) {
        const nextPrimary = await this.repository.findOwner(userId, remaining[0]._id);
        nextPrimary.isPrimary = true;
        await nextPrimary.save();
      }
    }
    return { id: String(resume._id) };
  }
  async reparse(userId, id) {
    const resume = await this.repository.findOwner(userId, id).select('+storagePath');
    if (!resume) throw new NotFoundError('Resume not found');
    const buffer = await fs.readFile(resume.storagePath);
    const parsed = await this.parseBuffer(buffer, resume.mimeType, userId);
    resume.extractedText = parsed.text;
    resume.parsed = parsed.parsed;
    resume.parsingStatus = parsed.status;
    resume.parsingConfidence = parsed.confidence;
    resume.version += 1;
    await resume.save();
    return resume;
  }
  async generateQuestions(userId, id) {
    if (!this.aiService) throw new BadRequestError('AI provider engine is not configured');
    const resume = await this.repository.findOwner(userId, id).select('+storagePath');
    if (!resume) throw new NotFoundError('Resume not found');
    const text = resume.extractedText.slice(0, 12000);
    return this.aiService.generateQuestions({ role: 'Resume-based interview', level: 'Intermediate', difficulty: 'medium', category: 'Resume', type: 'resume', resume: text, count: 5 }, userId);
  }

  async cleanupOrphans() {
    await fs.mkdir(this.env.UPLOAD_DIRECTORY, { recursive: true });
    const files = await fs.readdir(this.env.UPLOAD_DIRECTORY);
    let removed = 0;
    for (const name of files) {
      const full = path.resolve(this.env.UPLOAD_DIRECTORY, name);
      const used = await this.repository.Resume.exists({ storagePath: full, deletedAt: null });
      if (!used) { await fs.rm(full, { force: true }); removed += 1; }
    }
    return { removed };
  }
}
