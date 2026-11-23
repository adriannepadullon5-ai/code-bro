import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useIsFocused, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { AdminHeader } from '@/components/admin';
import { ContentEditor } from '@/components/admin/content-editors';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  Screen,
} from '@/components/ui';
import { useAdminContent, useAdminQuestions } from '@/hooks/use-admin';
import { useHardwareBack } from '@/hooks/use-hardware-back';
import { useLearnOverview } from '@/hooks/use-learning';
import { invalidateContentCaches } from '@/lib/admin-cache';
import { getBackend } from '@/services/backend';
import type {
  AdminBadgeInput,
  AdminChallengeInput,
  AdminContentInput,
  AdminContentItem,
  AdminContentResult,
  AdminExerciseInput,
  AdminModuleInput,
  AdminQuizInput,
} from '@/types';

const ENTITY_LABEL: Record<string, string> = {
  module: 'module',
  lesson: 'lesson',
  quiz: 'quiz',
  exercise: 'exercise',
  challenge: 'challenge',
  badge: 'badge',
};

function saveContent(entity: string, input: unknown) {
  const admin = getBackend().admin;
  switch (entity) {
    case 'module':
      return admin.saveModule(input as AdminModuleInput);
    case 'lesson':
      return admin.saveLesson(input as AdminContentInput);
    case 'quiz':
      return admin.saveQuiz(input as AdminQuizInput);
    case 'exercise':
      return admin.saveExercise(input as AdminExerciseInput);
    case 'challenge':
      return admin.saveChallenge(input as AdminChallengeInput);
    case 'badge':
      return admin.saveBadge(input as AdminBadgeInput);
    default:
      throw new Error('Unknown content type.');
  }
}

export default function AdminContentEditorScreen() {
  const router = useRouter();
  const isFocused = useIsFocused();
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{ entity?: string; id?: string }>();
  const entity = String(params.entity ?? '');
  const id = String(params.id ?? '');
  const isNew = id === 'new';
  const validEntity = Boolean(ENTITY_LABEL[entity]);

  const contentQuery = useAdminContent(validEntity ? entity : '', 'all');
  const modulesQuery = useAdminContent('module', 'all');
  const overview = useLearnOverview();
  const questionsQuery = useAdminQuestions(entity === 'quiz' && !isNew ? id : '');

  const existing = contentQuery.data?.find((item) => item.contentId === id) ?? null;

  const save = useMutation<AdminContentItem | AdminContentResult, Error, unknown>({
    mutationFn: (input: unknown) => saveContent(entity, input),
    onSuccess: async (saved) => {
      await invalidateContentCaches(queryClient);
      const savedId = 'contentId' in saved ? saved.contentId : saved.id;
      if (isNew) {
        // Stay in the editor so a new quiz can get its first question.
        router.replace(`/admin/content/${entity}/${savedId}`);
      } else if (router.canGoBack()) {
        router.back();
      } else {
        router.replace('/admin/content');
      }
    },
  });

  const leave = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
      return true;
    }
    router.replace('/admin/content');
    return true;
  }, [router]);

  useHardwareBack(leave, isFocused);

  const label = ENTITY_LABEL[entity] ?? 'content';
  const title = isNew ? `New ${label}` : `Edit ${label}`;

  if (!validEntity) {
    return (
      <Screen edges={[]} wide contentContainerStyle={styles.state}>
        <AdminHeader title="Content" breadcrumb={['Console', 'Content']} />
        <View style={styles.stateBody}>
          <EmptyState
            title="Unknown content type"
            description="Pick an entity from the content library."
          />
        </View>
      </Screen>
    );
  }

  if (!isNew && !existing && (contentQuery.isPending || contentQuery.isFetching)) {
    return (
      <Screen edges={[]} wide contentContainerStyle={styles.state}>
        <AdminHeader title={title} breadcrumb={['Console', 'Content', title]} />
        <LoadingState message={`Loading ${label}…`} />
      </Screen>
    );
  }

  if (!isNew && !existing) {
    return (
      <Screen edges={[]} wide contentContainerStyle={styles.state}>
        <AdminHeader title={title} breadcrumb={['Console', 'Content', title]} />
        <View style={styles.stateBody}>
          <ErrorState
            title={`Couldn't find that ${label}`}
            description="It may have been removed. Go back to the content library and try again."
            onRetry={leave}
          />
        </View>
      </Screen>
    );
  }

  const questions = questionsQuery.data ?? [];

  return (
    <Screen edges={[]} wide contentContainerStyle={styles.content}>
      <AdminHeader
        title={title}
        breadcrumb={['Console', 'Content', title]}
        subtitle={isNew ? 'Create a new record' : `Record ${id}`}
      />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="never">
        <ContentEditor
          key={`${entity}:${id}`}
          entity={entity}
          initial={existing?.jsonbData ?? null}
          isNew={isNew}
          saving={save.isPending}
          error={save.error instanceof Error ? save.error.message : null}
          paths={(overview.data?.paths ?? []).map((path) => ({ id: path.id, title: path.title }))}
          modules={modulesQuery.data ?? []}
          siblings={contentQuery.data ?? []}
          questions={questions}
          onSave={(input) => save.mutate(input)}
          onAddQuestion={() =>
            router.push(`/admin/content/quiz/${id}/questions/new`)
          }
          onEditQuestion={(questionId) =>
            router.push(`/admin/content/quiz/${id}/questions/${questionId}`)
          }
        />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    width: '100%',
    maxWidth: 1120,
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  scrollContent: { paddingBottom: 40 },
  state: {
    width: '100%',
    maxWidth: 1120,
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  stateBody: { paddingTop: 16 },
});
