import { ApiResponse } from '../utils/apiResponse.js';

export class AnalyticsController {
  constructor(service) { this.service = service; }
  summary = async (req, res) => ApiResponse.success(res, { message: 'User analytics summary retrieved', data: await this.service.summary(req.user.id) });
  skills = async (req, res) => ApiResponse.success(res, { message: 'Skill analytics retrieved', data: await this.service.skills(req.user.id) });
  communication = async (req, res) => ApiResponse.success(res, { message: 'Communication analytics retrieved', data: await this.service.communication(req.user.id) });
  weakAreas = async (req, res) => ApiResponse.success(res, { message: 'Weak areas retrieved', data: await this.service.weakAreas(req.user.id) });
  progress = async (req, res) => ApiResponse.success(res, { message: 'Progress timeline retrieved', data: await this.service.progress(req.user.id, req.validatedQuery) });
  history = async (req, res) => ApiResponse.success(res, { message: 'Interview analytics history retrieved', data: await this.service.history(req.user.id) });
  rebuild = async (req, res) => ApiResponse.success(res, { message: 'User analytics rebuilt', data: await this.service.rebuildAndReturn(req.user.id) });
  adminOverview = async (req, res) => ApiResponse.success(res, { message: 'Aggregate analytics overview retrieved', data: await this.service.adminOverview() });
}
