import type { Backend } from '@/services/backend';

import { clearOfflineQueue, dismissWrite, enqueueWrite, flushOfflineQueue, pendingWrites } from '@/lib/offline-queue';

describe('offline write queue', () => {
  beforeEach(async () => {
    await clearOfflineQueue();
  });

  it('queues writes that failed while offline', async () => {
    await enqueueWrite({ id: 'lesson:les-phish-1', kind: 'lesson', lessonId: 'les-phish-1' });

    const pending = await pendingWrites();
    expect(pending).toHaveLength(1);
    expect(pending[0]).toMatchObject({ kind: 'lesson', lessonId: 'les-phish-1' });

    await dismissWrite('lesson:les-phish-1');
    expect(await pendingWrites()).toHaveLength(0);
  });

  it('keeps one entry per write id', async () => {
    await enqueueWrite({ id: 'lesson:les-phish-1', kind: 'lesson', lessonId: 'les-phish-1' });
    await enqueueWrite({ id: 'lesson:les-phish-1', kind: 'lesson', lessonId: 'les-phish-1' });

    expect(await pendingWrites()).toHaveLength(1);
  });

  it('replays queued writes through the backend and clears the queue', async () => {
    const completeLesson = jest.fn().mockResolvedValue({ xpAwarded: 40 });
    const backend = {
      content: { completeLesson },
      quizzes: { submitAttempt: jest.fn() },
      exercises: { submitExercise: jest.fn() },
      challenges: { submitFlag: jest.fn() },
    } as unknown as Backend;

    await enqueueWrite({ id: 'lesson:les-phish-1', kind: 'lesson', lessonId: 'les-phish-1' });
    const replayed = await flushOfflineQueue(backend);

    expect(replayed).toBe(1);
    expect(completeLesson).toHaveBeenCalledWith('les-phish-1');
    expect(await pendingWrites()).toHaveLength(0);
  });
});
