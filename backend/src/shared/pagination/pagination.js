export function buildPaginationMeta({ page, limit, total }) {
  return {
    page,
    limit,
    total,
  };
}

export function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
