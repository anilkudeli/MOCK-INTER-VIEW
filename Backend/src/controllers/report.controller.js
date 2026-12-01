import { ApiResponse } from '../utils/apiResponse.js';

export class ReportController {
  constructor(service) { this.service = service; }
  list = async (req, res) => ApiResponse.success(res, { message: 'Interview reports retrieved', data: await this.service.list(req.user.id, req.validatedQuery || {}) });
  get = async (req, res) => ApiResponse.success(res, { message: 'Interview report retrieved', data: await this.service.get(req.params.id, req.user.id) });
  forSession = async (req, res) => ApiResponse.success(res, { message: 'Interview report retrieved', data: await this.service.forSession(req.params.id, req.user.id) });
  generate = async (req, res) => ApiResponse.success(res, { status: 201, message: 'Interview report generated', data: await this.service.generate(req.params.id, req.user.id, { force: true }) });
  compare = async (req, res) => ApiResponse.success(res, { message: 'Interview report comparison retrieved', data: await this.service.compare(req.params.id, req.params.otherId, req.user.id) });
  attempts = async (req, res) => ApiResponse.success(res, { message: 'Interview attempt history retrieved', data: await this.service.attempts(req.user.id, req.validatedQuery?.jobRoleId) });
  pdf = async (req, res) => {
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="interview-report-${req.params.id}.pdf"`);
    res.setHeader('Cache-Control', 'private, no-store');
    const doc = await this.service.pdf(req.params.id, req.user.id);
    doc.pipe(res);
  };
}
