import { NotFoundError, ConflictError, BadRequestError } from '../utils/appError.js';
import { parsePagination, buildPagination } from '../utils/pagination.js';

export class UserService {
  constructor(repository) { this.repository = repository; }

  async getProfile(userId) {
    const user = await this.repository.findById(userId);
    if (!user) throw new NotFoundError('User not found');
    return this.safeProfile(user);
  }

  safeProfile(user) {
    return {
      id: String(user._id), name: user.name, email: user.email, role: user.role, status: user.status,
      profile: user.profile, skills: user.skills, education: user.education, workExperience: user.workExperience,
      careerPreferences: user.careerPreferences, syncVersion: user.syncVersion, updatedAt: user.updatedAt
    };
  }

  async updateProfile(userId, input) {
    const user = await this.repository.updateById(userId, { $set: Object.fromEntries(Object.entries(input).map(([key, value]) => [`profile.${key}`, value])) , $inc: { syncVersion: 1 } });
    if (!user) throw new NotFoundError('User not found');
    return this.safeProfile(user);
  }

  async listSkills(userId) {
    const user = await this.repository.findById(userId);
    if (!user) throw new NotFoundError('User not found');
    return user.skills;
  }
  async catalogSkills() { return this.repository.listSkills(); }
  async addSkill(userId, input) {
    const skill = await this.repository.findSkill(input.skillId);
    if (!skill) throw new NotFoundError('Skill not found');
    const user = await this.repository.findById(userId);
    if (!user) throw new NotFoundError('User not found');
    if (user.skills.some((item) => String(item.skillId) === input.skillId)) throw new ConflictError('Skill already exists for user');
    const item = await this.repository.addSubdocument(userId, 'skills', input);
    if (!item) throw new NotFoundError('User not found');
    await this.repository.updateById(userId, { $inc: { syncVersion: 1 } });
    return item;
  }
  async updateSkill(userId, skillEntryId, input) {
    const item = await this.repository.updateSubdocument(userId, 'skills', skillEntryId, input);
    if (!item) throw new NotFoundError('Skill entry not found');
    await this.repository.updateById(userId, { $inc: { syncVersion: 1 } });
    return item;
  }
  async deleteSkill(userId, skillEntryId) {
    const item = await this.repository.deleteSubdocument(userId, 'skills', skillEntryId);
    if (!item) throw new NotFoundError('Skill entry not found');
    await this.repository.updateById(userId, { $inc: { syncVersion: 1 } });
    return { id: String(item._id) };
  }

  async listEducation(userId) { const user = await this.repository.findById(userId); if (!user) throw new NotFoundError('User not found'); return user.education; }
  async addEducation(userId, input) { const item = await this.repository.addSubdocument(userId, 'education', input); if (!item) throw new NotFoundError('User not found'); await this.repository.updateById(userId, { $inc: { syncVersion: 1 } }); return item; }
  async updateEducation(userId, id, input) { const item = await this.repository.updateSubdocument(userId, 'education', id, input); if (!item) throw new NotFoundError('Education entry not found'); await this.repository.updateById(userId, { $inc: { syncVersion: 1 } }); return item; }
  async deleteEducation(userId, id) { const item = await this.repository.deleteSubdocument(userId, 'education', id); if (!item) throw new NotFoundError('Education entry not found'); await this.repository.updateById(userId, { $inc: { syncVersion: 1 } }); return { id: String(item._id) }; }

  async listExperience(userId) { const user = await this.repository.findById(userId); if (!user) throw new NotFoundError('User not found'); return user.workExperience; }
  async addExperience(userId, input) { const item = await this.repository.addSubdocument(userId, 'workExperience', input); if (!item) throw new NotFoundError('User not found'); await this.repository.updateById(userId, { $inc: { syncVersion: 1 } }); return item; }
  async updateExperience(userId, id, input) { const item = await this.repository.updateSubdocument(userId, 'workExperience', id, input); if (!item) throw new NotFoundError('Work experience entry not found'); await this.repository.updateById(userId, { $inc: { syncVersion: 1 } }); return item; }
  async deleteExperience(userId, id) { const item = await this.repository.deleteSubdocument(userId, 'workExperience', id); if (!item) throw new NotFoundError('Work experience entry not found'); await this.repository.updateById(userId, { $inc: { syncVersion: 1 } }); return { id: String(item._id) }; }

  async updatePreferences(userId, input) {
    const set = { 'careerPreferences.updatedAt': new Date() };
    for (const [key, value] of Object.entries(input)) set[`careerPreferences.${key}`] = value;
    const user = await this.repository.updateById(userId, { $set: set, $inc: { syncVersion: 1 } });
    if (!user) throw new NotFoundError('User not found');
    return user.careerPreferences;
  }

  async updateTargetRoles(userId, input) {
    const validSlugs = await this.repository.findActiveRoleSlugs(input.targetRoleSlugs);
    if (input.targetRoleSlugs.length && validSlugs.length !== input.targetRoleSlugs.length) throw new NotFoundError('One or more target job roles are not valid');
    const user = await this.repository.updateById(userId, { $set: { 'careerPreferences.targetRoleSlugs': input.targetRoleSlugs, 'careerPreferences.updatedAt': new Date() }, $inc: { syncVersion: 1 } });
    if (!user) throw new NotFoundError('User not found');
    return { targetRoleSlugs: user.careerPreferences.targetRoleSlugs };
  }

  async history(userId, query) {
    const pagination = parsePagination(query);
    const result = await this.repository.history(userId, { ...query, ...pagination });
    return { items: result.items, pagination: buildPagination({ total: result.total, ...pagination }) };
  }

  async adminList(query) {
    const pagination = parsePagination(query);
    const result = await this.repository.listUsers({ ...query, ...pagination });
    return { items: result.items, pagination: buildPagination({ total: result.total, ...pagination }) };
  }
  async adminGet(id) { const user = await this.repository.adminFindById(id); if (!user) throw new NotFoundError('User not found'); return user; }
  async adminSetStatus(adminId, userId, status, req) {
    if (String(adminId) === String(userId) && status === 'suspended') throw new BadRequestError('Cannot suspend yourself');
    const user = await this.repository.adminUpdate(userId, { status, $inc: { syncVersion: 1 } });
    if (!user) throw new NotFoundError('User not found');
    await this.repository.audit({ actorId: adminId, action: `admin_${status}`, resource: `users/${userId}`, ip: req.ip || null, outcome: 'success' });
    return user;
  }
  async adminSetRole(adminId, userId, role, req) {
    const user = await this.repository.adminUpdate(userId, { role, $inc: { syncVersion: 1 } });
    if (!user) throw new NotFoundError('User not found');
    await this.repository.audit({ actorId: adminId, action: 'admin_change_role', resource: `users/${userId}`, ip: req.ip || null, outcome: 'success' });
    return user;
  }
  async adminSoftDelete(adminId, userId, req) {
    if (String(adminId) === String(userId)) throw new BadRequestError('Cannot soft-delete yourself');
    const user = await this.repository.adminUpdate(userId, { status: 'deleted', $inc: { syncVersion: 1 } });
    if (!user) throw new NotFoundError('User not found');
    await this.repository.audit({ actorId: adminId, action: 'admin_soft_delete', resource: `users/${userId}`, ip: req.ip || null, outcome: 'success' });
    return user;
  }
}
