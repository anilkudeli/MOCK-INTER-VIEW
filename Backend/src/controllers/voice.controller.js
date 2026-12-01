import fs from 'node:fs';
import { ApiResponse } from '../utils/apiResponse.js';

export class VoiceController {
  constructor(service) { this.service = service; }
  uploadAnswer = async (req, res) => ApiResponse.success(res, { status: 202, message: 'Audio answer queued for transcription', data: await this.service.uploadAnswer(req.params.id, req.params.qid, req.user.id, req.file, req.body) });
  questionAudio = async (req, res) => {
    const audio = await this.service.getQuestionAudio(req.params.id, req.params.qid, req.user.id);
    res.setHeader('Content-Type', audio.mimeType);
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader('Cache-Control', 'private, max-age=86400');
    const stream = fs.createReadStream(audio.storagePath);
    stream.on('error', () => res.destroy());
    stream.pipe(res);
  };
  stream = async (req, res) => {
    const audio = await this.service.streamAudio(req.params.id, req.user.id);
    res.setHeader('Content-Type', audio.mimeType);
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader('Cache-Control', 'private, no-store');
    const stream = fs.createReadStream(audio.storagePath);
    stream.on('error', () => res.destroy());
    stream.pipe(res);
  };
  remove = async (req, res) => ApiResponse.success(res, { message: 'Audio deleted', data: await this.service.deleteAudio(req.params.id, req.user.id) });
  transcription = async (req, res) => ApiResponse.success(res, { message: 'Transcription retrieved', data: await this.service.getTranscription(req.params.id, req.user.id) });
  retry = async (req, res) => ApiResponse.success(res, { message: 'Transcription retry queued', data: await this.service.retryTranscription(req.params.id, req.user.id) });
  correct = async (req, res) => ApiResponse.success(res, { message: 'Transcript corrected', data: await this.service.correctTranscription(req.params.id, req.user.id, req.body.text) });
}
