import { ApiResponse } from '../utils/apiResponse.js';

export class AdminController {
  constructor(service) { this.service = service; }
  list = async (req, res) => ApiResponse.success(res, { data: await this.service.adminList(req.validatedQuery || req.query), message: 'Users retrieved' });
  get = async (req, res) => ApiResponse.success(res, { data: await this.service.adminGet(req.params.id), message: 'User retrieved' });
  suspend = async (req, res) => ApiResponse.success(res, { data: await this.service.adminSetStatus(req.user.id, req.params.id, 'suspended', req), message: 'User suspended' });
  activate = async (req, res) => ApiResponse.success(res, { data: await this.service.adminSetStatus(req.user.id, req.params.id, 'active', req), message: 'User activated' });
  changeRole = async (req, res) => ApiResponse.success(res, { data: await this.service.adminSetRole(req.user.id, req.params.id, req.body.role, req), message: 'User role updated' });
  softDelete = async (req, res) => ApiResponse.success(res, { data: await this.service.adminSoftDelete(req.user.id, req.params.id, req), message: 'User soft-deleted' });
}
