import { NotFoundError, ForbiddenError, ConflictError } from '../utils/appError.js';
import { parsePagination, buildPagination } from '../utils/pagination.js';

export class RoleService {
  constructor(repository) { this.repository = repository; }
  async list(query) {
    const pagination = parsePagination(query);
    const result = await this.repository.list({ ...query, ...pagination });
    return { items: result.items, pagination: buildPagination({ total: result.total, ...pagination }) };
  }
  async get(id) { const role = await this.repository.findById(id); if (!role) throw new NotFoundError('Job role not found'); return role; }
  async validateTargetSlug(slug) { const role = await this.repository.findBySlug(slug); if (!role || !role.isActive) throw new NotFoundError('Target job role not found'); return role; }
  async createCustom(userId, input) {
    if (await this.repository.findBySlug(input.slug)) throw new ConflictError('Job role slug already exists');
    return this.repository.create({ ...input, isCustom: true, createdBy: userId, isActive: true });
  }
  async updateCustom(userId, roleId, input) {
    const role = await this.repository.findById(roleId);
    if (!role) throw new NotFoundError('Job role not found');
    if (!role.isCustom || String(role.createdBy) !== String(userId)) throw new ForbiddenError('Only the owner can update this custom role');
    if (input.slug && input.slug !== role.slug && await this.repository.findBySlug(input.slug)) throw new ConflictError('Job role slug already exists');
    return this.repository.update(roleId, input);
  }
  async deleteCustom(userId, roleId) {
    const role = await this.repository.findById(roleId);
    if (!role) throw new NotFoundError('Job role not found');
    if (!role.isCustom || String(role.createdBy) !== String(userId)) throw new ForbiddenError('Only the owner can delete this custom role');
    await this.repository.delete(roleId);
    return { id: roleId };
  }
  async adminUpdate(roleId, input) { const role = await this.repository.findById(roleId); if (!role) throw new NotFoundError('Job role not found'); return this.repository.update(roleId, input); }
  experienceLevels() { return ['Fresher', 'Entry Level', 'Intermediate', 'Experienced']; }
}
