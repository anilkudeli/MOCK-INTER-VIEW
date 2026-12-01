import { ApiResponse } from '../utils/apiResponse.js';

export class EvaluationController {
  constructor(service) { this.service = service; }
  startBatch = async (req, res) => ApiResponse.success(res, { status: 202, message: 'Batch evaluation started', data: await this.service.startBatch(req.params.id, req.user.id, req.body) });
  status = async (req, res) => ApiResponse.success(res, { message: 'Evaluation status retrieved', data: await this.service.getStatus(req.params.id, req.user.id) });
  overall = async (req, res) => ApiResponse.success(res, { message: 'Interview evaluation retrieved', data: await this.service.getOverall(req.params.id, req.user.id) });
  question = async (req, res) => ApiResponse.success(res, { message: 'Question evaluation retrieved', data: await this.service.getQuestionEvaluation(req.params.id, req.params.qid, req.user.id) });
  evaluateQuestion = async (req, res) => ApiResponse.success(res, { message: 'Question evaluation completed', data: await this.service.evaluateOne(req.params.id, req.params.qid, req.user.id, req.body) });
  reevaluate = async (req, res) => ApiResponse.success(res, { status: 202, message: 'Interview re-evaluation started', data: await this.service.startBatch(req.params.id, req.user.id, { ...req.body, force: true, reason: 'manual' }) });
  rubric = async (req, res) => ApiResponse.success(res, { message: 'Evaluation rubric retrieved', data: await this.service.getRubric() });
}
