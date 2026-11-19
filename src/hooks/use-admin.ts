import { useQuery } from '@tanstack/react-query';

import { getBackend } from '@/services/backend';
import type { AdminAuditEntry, AdminContentItem, AdminStats } from '@/types';

export const adminKeys = {
  all: ['admin'] as const,
  stats: () => [...adminKeys.all, 'stats'] as const,
  audit: (limit: number) => [...adminKeys.all, 'audit', limit] as const,
  content: (entity: string, status: string) =>
    [...adminKeys.all, 'content', entity, status] as const,
};

export function useAdminStats() {
  return useQuery<AdminStats>({
    queryKey: adminKeys.stats(),
    queryFn: () => getBackend().admin.getDashboardStats(),
  });
}

export function useAdminAuditLog(limit = 8) {
  return useQuery<AdminAuditEntry[]>({
    queryKey: adminKeys.audit(limit),
    queryFn: () => getBackend().admin.getAuditLog(limit),
  });
}

export function useAdminContent(
  entity: string,
  status: 'all' | 'published' | 'draft' = 'all',
) {
  return useQuery<AdminContentItem[]>({
    queryKey: adminKeys.content(entity, status),
    queryFn: () => getBackend().admin.listContent(entity, status),
    enabled: Boolean(entity),
  });
}
