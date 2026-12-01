export function parsePagination(query = {}) {
  const page = Math.min(1000, Math.max(1, Number.parseInt(query.page, 10) || 1));
  const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || 20));
  return { page, limit, skip: (page - 1) * limit };
}

export function buildPagination(meta) {
  const totalPages = meta.total === 0 ? 0 : Math.ceil(meta.total / meta.limit);
  return { page: meta.page, limit: meta.limit, total: meta.total, totalPages, hasNext: meta.page < totalPages, hasPrevious: meta.page > 1 };
}
