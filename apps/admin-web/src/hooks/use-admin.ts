import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { getBackend } from '@/services/backend';
import type {
  AdminAuditEntry,
  AdminContentItem,
  AdminQuestion,
  AdminStats,
  AdminUserRow,
} from '@admin/types/admin';


export const adminKeys = {
  all: ['admin'] as const,
  stats: () => [...adminKeys.all, 'stats'] as const,
  audit: (limit: number) => [...adminKeys.all, 'audit', limit] as const,
  content: (entity: string, status: string) =>
    [...adminKeys.all, 'content', entity, status] as const,
  questions: (quizId: string) => [...adminKeys.all, 'questions', quizId] as const,
  users: (search: string) => [...adminKeys.all, 'users', search] as const,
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

export function useAdminQuestions(quizId: string) {
  return useQuery<AdminQuestion[]>({
    queryKey: adminKeys.questions(quizId),
    queryFn: () => getBackend().admin.getQuizQuestions(quizId),
    enabled: Boolean(quizId) && quizId !== 'new',
  });
}

export function useAdminUsers(search = '') {
  return useQuery<AdminUserRow[]>({
    queryKey: adminKeys.users(search),
    queryFn: () => getBackend().admin.listUsers(search),
  });
}

export function useHandleDeletionRequest() {
  const queryClient = useQueryClient();
  return useMutation<void, Error, string>({
    mutationFn: (userId: string) => getBackend().admin.handleDeletionRequest(userId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminKeys.all });
    },
  });
}

export function useDeleteUser() {
  const queryClient = useQueryClient();
  return useMutation<void, Error, string>({
    mutationFn: (userId: string) => getBackend().admin.deleteUser(userId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminKeys.all });
    },
  });
}
