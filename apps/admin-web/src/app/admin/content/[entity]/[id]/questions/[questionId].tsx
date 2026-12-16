import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useIsFocused, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';

import { AdminHeader } from '@admin/components/admin';
import { QuestionEditor } from '@admin/components/admin/content-editors';
import { ErrorState, KeyboardScreen, LoadingState, Screen } from '@/components/ui';
import { useAdminQuestions } from '@admin/hooks/use-admin';
import { useHardwareBack } from '@/hooks/use-hardware-back';
import { invalidateContentCaches } from '@admin/lib/admin-cache';
import { getBackend } from '@/services/backend';
import type {
  AdminQuestionInput,
} from '@admin/types/admin';


export default function AdminQuestionEditorScreen() {
  const router = useRouter();
  const isFocused = useIsFocused();
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{ id?: string; questionId?: string }>();
  const quizId = String(params.id ?? '');
  const questionId = String(params.questionId ?? 'new');
  const isNew = questionId === 'new';

  const questionsQuery = useAdminQuestions(quizId);
  const existing = questionsQuery.data?.find((question) => question.id === questionId) ?? null;

  const save = useMutation({
    mutationFn: (input: AdminQuestionInput) => getBackend().admin.saveQuizQuestion(input),
    onSuccess: async () => {
      await invalidateContentCaches(queryClient);
      if (router.canGoBack()) router.back();
      else router.replace(`/admin/content/quiz/${quizId}`);
    },
  });

  const leave = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
      return true;
    }
    router.replace(`/admin/content/quiz/${quizId}`);
    return true;
  }, [quizId, router]);

  useHardwareBack(leave, isFocused);

  const title = isNew ? 'New question' : 'Edit question';

  if (!isNew && questionsQuery.isPending) {
    return (
      <Screen edges={[]} wide contentContainerStyle={styles.state}>
        <AdminHeader title={title} breadcrumb={['Console', 'Content', 'Quiz', title]} />
        <LoadingState message="Loading question…" />
      </Screen>
    );
  }

  if (!isNew && !existing) {
    return (
      <Screen edges={[]} wide contentContainerStyle={styles.state}>
        <AdminHeader title={title} breadcrumb={['Console', 'Content', 'Quiz', title]} />
        <View style={styles.stateBody}>
          <ErrorState
            title="Couldn't find that question"
            description="It may have been removed. Go back to the quiz and try again."
            onRetry={leave}
          />
        </View>
      </Screen>
    );
  }

  return (
    <KeyboardScreen
      edges={[]}
      wide
      header={
        <AdminHeader
          title={title}
          breadcrumb={['Console', 'Content', 'Quiz', title]}
          subtitle={`Quiz ${quizId}`}
        />
      }
      contentContainerStyle={styles.scrollContent}>
        <QuestionEditor
          key={questionId}
          quizId={quizId}
          initial={existing}
          isNew={isNew}
          saving={save.isPending}
          error={save.error instanceof Error ? save.error.message : null}
          onSave={(input) => save.mutate(input)}
        />
    </KeyboardScreen>
  );
}

const styles = StyleSheet.create({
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
