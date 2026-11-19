import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useIsFocused, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { QuestionEditor } from '@/components/admin/content-editors';
import { ErrorState, LoadingState, Screen, ScreenHeader } from '@/components/ui';
import { useAdminQuestions } from '@/hooks/use-admin';
import { useHardwareBack } from '@/hooks/use-hardware-back';
import { invalidateContentCaches } from '@/lib/admin-cache';
import { getBackend } from '@/services/backend';
import type { AdminQuestionInput } from '@/types';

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
      <Screen edges={['top', 'left', 'right', 'bottom']}>
        <ScreenHeader title={title} onBack={leave} backLabel="Quiz" />
        <LoadingState message="Loading question…" />
      </Screen>
    );
  }

  if (!isNew && !existing) {
    return (
      <Screen edges={['top', 'left', 'right', 'bottom']}>
        <ScreenHeader title={title} onBack={leave} backLabel="Quiz" />
        <View style={styles.state}>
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
    <Screen edges={['top', 'left', 'right', 'bottom']}>
      <ScreenHeader title={title} onBack={leave} backLabel="Quiz" />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="never">
        <QuestionEditor
          key={questionId}
          quizId={quizId}
          initial={existing}
          isNew={isNew}
          saving={save.isPending}
          error={save.error instanceof Error ? save.error.message : null}
          onSave={(input) => save.mutate(input)}
        />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 24, paddingTop: 16, paddingBottom: 40 },
  state: { paddingHorizontal: 24, paddingTop: 24 },
});
