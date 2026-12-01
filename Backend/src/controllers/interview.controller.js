import { ApiResponse } from '../utils/apiResponse.js';

export class InterviewController {
  constructor(service) { this.service = service; }
  create = async (req, res) => ApiResponse.success(res, { status: 201, message: 'Interview created', data: await this.service.create(req.user.id, req.body) });
  list = async (req, res) => ApiResponse.success(res, { message: 'Interviews retrieved', data: await this.service.list(req.user.id, req.validatedQuery) });
  get = async (req, res) => ApiResponse.success(res, { message: 'Interview retrieved', data: await this.service.get(req.params.id, req.user.id) });
  remove = async (req, res) => ApiResponse.success(res, { message: 'Interview deleted', data: await this.service.remove(req.params.id, req.user.id) });
  start = async (req, res) => ApiResponse.success(res, { message: 'Interview started', data: await this.service.start(req.params.id, req.user.id) });
  pause = async (req, res) => ApiResponse.success(res, { message: 'Interview paused', data: await this.service.pause(req.params.id, req.user.id) });
  resume = async (req, res) => ApiResponse.success(res, { message: 'Interview resumed', data: await this.service.resume(req.params.id, req.user.id) });
  complete = async (req, res) => ApiResponse.success(res, { message: 'Interview completed and ready for evaluation', data: await this.service.complete(req.params.id, req.user.id) });
  cancel = async (req, res) => ApiResponse.success(res, { message: 'Interview cancelled', data: await this.service.cancel(req.params.id, req.user.id) });
  generateQuestions = async (req, res) => ApiResponse.success(res, { status: 201, message: 'Interview questions generated', data: await this.service.generateQuestions(req.params.id, req.user.id, req.body.count) });
  questions = async (req, res) => ApiResponse.success(res, { message: 'Interview questions retrieved', data: await this.service.questions(req.params.id, req.user.id) });
  nextQuestion = async (req, res) => ApiResponse.success(res, { message: 'Next interview question retrieved', data: await this.service.nextQuestion(req.params.id, req.user.id) });
  followUp = async (req, res) => ApiResponse.success(res, { status: 201, message: 'Follow-up question generated', data: await this.service.followUp(req.params.id, req.user.id, req.params.qid) });
  submitAnswer = async (req, res) => ApiResponse.success(res, { status: 201, message: 'Answer submitted', data: await this.service.submitAnswer(req.params.id, req.user.id, req.body) });
  answers = async (req, res) => ApiResponse.success(res, { message: 'Interview answers retrieved', data: await this.service.answers(req.params.id, req.user.id) });
  progress = async (req, res) => ApiResponse.success(res, { message: 'Interview progress retrieved', data: await this.service.progress(req.params.id, req.user.id) });
}
