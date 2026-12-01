import { ApiResponse } from '../utils/apiResponse.js';

export class AIController {
  constructor(service) { this.service = service; }
  status = async (req, res) => ApiResponse.success(res, { data: await this.service.status(), message: 'AI provider status retrieved' });
  test = async (req, res) => ApiResponse.success(res, { data: await this.service.generateText({ prompt: 'Return JSON with ok=true and text="MockMate provider test"' }, req.user.id), message: 'AI provider test completed' });
}
