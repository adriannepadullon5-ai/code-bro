import AsyncStorage from '@react-native-async-storage/async-storage';

import { PROGRAMMING_LESSON_REQUIRED_CODE } from '@/lib/programming';
import { hasBackendErrorCode, type Backend } from '@/services/backend';
import type { QuizAnswer } from '@/types';

/**
 * Progress writes that could not reach the backend are queued here and replayed
 * once a sync runs. Replay is safe by design: every completion-style write the
 * queue can hold (lesson completion, quiz attempt submission, exercise
 * submission, challenge solve) is idempotent on the backend, so a retried write
 * can never award XP twice.
 */

export type QueuedWrite =
  | { id: string; kind: 'lesson'; lessonId: string }
  | { id: string; kind: 'quiz-attempt'; attemptId: string; answers: QuizAnswer[] }
  | { id: string; kind: 'exercise'; exerciseId: string; code: string; hintsUsed: number }
  | {
      id: string;
      kind: 'challenge';
      challengeId: string;
      answer: string;
      /** Legacy queues used `flag`; new writes use `answer`. */
      flag?: string;
    };

const KEY = 'codebro.offline.queue';

export async function enqueueWrite(write: QueuedWrite): Promise<void> {
  const pending = await pendingWrites();
  const next = [...pending.filter((entry) => entry.id !== write.id), write];
  await AsyncStorage.setItem(KEY, JSON.stringify(next));
}

export async function pendingWrites(): Promise<QueuedWrite[]> {
  const raw = await AsyncStorage.getItem(KEY);
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as QueuedWrite[]) : [];
  } catch {
    return [];
  }
}

export async function dismissWrite(id: string): Promise<void> {
  const pending = (await pendingWrites()).filter((entry) => entry.id !== id);
  await AsyncStorage.setItem(KEY, JSON.stringify(pending));
}

export async function clearOfflineQueue(): Promise<void> {
  await AsyncStorage.removeItem(KEY);
}

/**
 * A locked programming write is permanently invalid — retrying it on every sync
 * would spam the server forever. Everything else may be a transient failure.
 */
export function isPermanentWriteFailure(error: unknown): boolean {
  return hasBackendErrorCode(error, PROGRAMMING_LESSON_REQUIRED_CODE);
}

/** Replays queued progress writes through the backend. Idempotent by design. */
export async function flushOfflineQueue(backend: Backend): Promise<number> {
  const pending = await pendingWrites();
  const keep: QueuedWrite[] = [];
  let replayed = 0;
  for (const write of pending) {
    try {
      switch (write.kind) {
        case 'lesson':
          await backend.content.completeLesson(write.lessonId);
          break;
        case 'quiz-attempt':
          await backend.quizzes.submitAttempt(write.attemptId, write.answers);
          break;
        case 'exercise':
          await backend.exercises.submitExercise(write.exerciseId, write.code, write.hintsUsed);
          break;
        case 'challenge':
          await backend.challenges.submitAnswer(
            write.challengeId,
            write.answer ?? write.flag ?? '',
          );
          break;
      }
      replayed += 1;
    } catch (error) {
      // A locked write will never succeed; drop it instead of retrying forever.
      if (isPermanentWriteFailure(error)) continue;
      keep.push(write);
    }
  }
  await AsyncStorage.setItem(KEY, JSON.stringify(keep));
  return replayed;
}
