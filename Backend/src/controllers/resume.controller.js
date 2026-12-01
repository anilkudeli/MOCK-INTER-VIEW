import fs from 'node:fs';
import { ApiResponse } from '../utils/apiResponse.js';

export class ResumeController {
  constructor(service) { this.service = service; }
  upload = async (req, res) => ApiResponse.success(res, { status: 201, data: await this.service.upload(req.user.id, req.file), message: 'Resume uploaded' });
  list = async (req, res) => ApiResponse.success(res, { data: await this.service.list(req.user.id), message: 'Resumes retrieved' });
  get = async (req, res) => ApiResponse.success(res, { data: await this.service.get(req.user.id, req.params.id), message: 'Resume retrieved' });
  download = async (req, res, next) => {
    try {
      const resume = await this.service.download(req.user.id, req.params.id);
      res.setHeader('Content-Disposition', `attachment; filename="${resume.originalFileName}"`);
      res.setHeader('Content-Type', resume.mimeType);
      fs.createReadStream(resume.storagePath).on('error', next).pipe(res);
    } catch (error) { next(error); }
  };
  replace = async (req, res) => ApiResponse.success(res, { data: await this.service.replace(req.user.id, req.params.id, req.file, req.body), message: 'Resume updated' });
  primary = async (req, res) => ApiResponse.success(res, { data: await this.service.setPrimary(req.user.id, req.params.id), message: 'Primary resume updated' });
  delete = async (req, res) => ApiResponse.success(res, { data: await this.service.delete(req.user.id, req.params.id), message: 'Resume deleted' });
  reparse = async (req, res) => ApiResponse.success(res, { data: await this.service.reparse(req.user.id, req.params.id), message: 'Resume reparsed' });
  generateQuestions = async (req, res) => ApiResponse.success(res, { data: await this.service.generateQuestions(req.user.id, req.params.id), message: 'Resume interview questions generated' });
}
