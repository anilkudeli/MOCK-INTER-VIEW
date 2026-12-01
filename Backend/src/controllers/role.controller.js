import { ApiResponse } from '../utils/apiResponse.js';

export class RoleController {
  constructor(service) { this.service = service; }
  list = async (req, res) => ApiResponse.success(res, { data: await this.service.list(req.validatedQuery || req.query), message: 'Job roles retrieved' });
  get = async (req, res) => ApiResponse.success(res, { data: await this.service.get(req.params.id), message: 'Job role retrieved' });
  create = async (req, res) => ApiResponse.success(res, { status: 201, data: await this.service.createCustom(req.user.id, req.body), message: 'Custom job role created' });
  update = async (req, res) => ApiResponse.success(res, { data: await this.service.updateCustom(req.user.id, req.params.id, req.body), message: 'Custom job role updated' });
  delete = async (req, res) => ApiResponse.success(res, { data: await this.service.deleteCustom(req.user.id, req.params.id), message: 'Custom job role deleted' });
  experienceLevels = async (req, res) => ApiResponse.success(res, { data: this.service.experienceLevels(), message: 'Experience levels retrieved' });
  adminUpdate = async (req, res) => ApiResponse.success(res, { data: await this.service.adminUpdate(req.params.id, req.body), message: 'Job role updated' });
}
