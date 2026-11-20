import { Stack } from 'expo-router';

import { useQuizWebLeaveGuard } from '@/hooks/use-quiz-web-leave-guard';

export default function QuizLayout() {
  useQuizWebLeaveGuard();

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: 'transparent' },
        animation: 'slide_from_right',
      }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="results" />
    </Stack>
  );
}
