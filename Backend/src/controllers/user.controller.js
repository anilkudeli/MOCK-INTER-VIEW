import { ApiResponse } from '../utils/apiResponse.js';

export class UserController {
  constructor(service) { this.service = service; }
  getProfile = async (req, res) => ApiResponse.success(res, { data: await this.service.getProfile(req.user.id), message: 'Profile retrieved' });
  updateProfile = async (req, res) => ApiResponse.success(res, { data: await this.service.updateProfile(req.user.id, req.body), message: 'Profile updated' });
  catalogSkills = async (req, res) => ApiResponse.success(res, { data: await this.service.catalogSkills(), message: 'Skills catalog retrieved' });
  listSkills = async (req, res) => ApiResponse.success(res, { data: await this.service.listSkills(req.user.id), message: 'User skills retrieved' });
  addSkill = async (req, res) => ApiResponse.success(res, { status: 201, data: await this.service.addSkill(req.user.id, req.body), message: 'Skill added' });
  updateSkill = async (req, res) => ApiResponse.success(res, { data: await this.service.updateSkill(req.user.id, req.params.id, req.body), message: 'Skill updated' });
  deleteSkill = async (req, res) => ApiResponse.success(res, { data: await this.service.deleteSkill(req.user.id, req.params.id), message: 'Skill removed' });
  listEducation = async (req, res) => ApiResponse.success(res, { data: await this.service.listEducation(req.user.id), message: 'Education retrieved' });
  addEducation = async (req, res) => ApiResponse.success(res, { status: 201, data: await this.service.addEducation(req.user.id, req.body), message: 'Education added' });
  updateEducation = async (req, res) => ApiResponse.success(res, { data: await this.service.updateEducation(req.user.id, req.params.id, req.body), message: 'Education updated' });
  deleteEducation = async (req, res) => ApiResponse.success(res, { data: await this.service.deleteEducation(req.user.id, req.params.id), message: 'Education removed' });
  listExperience = async (req, res) => ApiResponse.success(res, { data: await this.service.listExperience(req.user.id), message: 'Experience retrieved' });
  addExperience = async (req, res) => ApiResponse.success(res, { status: 201, data: await this.service.addExperience(req.user.id, req.body), message: 'Experience added' });
  updateExperience = async (req, res) => ApiResponse.success(res, { data: await this.service.updateExperience(req.user.id, req.params.id, req.body), message: 'Experience updated' });
  deleteExperience = async (req, res) => ApiResponse.success(res, { data: await this.service.deleteExperience(req.user.id, req.params.id), message: 'Experience removed' });
  updatePreferences = async (req, res) => ApiResponse.success(res, { data: await this.service.updatePreferences(req.user.id, req.body), message: 'Career preferences updated' });
  updateTargetRoles = async (req, res) => ApiResponse.success(res, { data: await this.service.updateTargetRoles(req.user.id, req.body), message: 'Target roles updated' });
  history = async (req, res) => ApiResponse.success(res, { data: await this.service.history(req.user.id, req.validatedQuery || req.query), message: 'Interview history retrieved' });
}
