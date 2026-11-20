import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, create } from 'react-test-renderer';
import type { ReactTestRenderer } from 'react-test-renderer';

import QuizTakingScreen from '@/app/quiz/[quizId]';
import {
  useCheckQuizAnswer,
  useQuiz,
  useQuizAttempt,
  useStartQuizAttempt,
  useSubmitQuizAttempt,
} from '@/hooks/use-quiz';
import { ThemeProvider } from '@/theme';

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ quizId: 'quiz-1' }),
  useRouter: () => ({ canGoBack: () => true, back: jest.fn(), replace: jest.fn() }),
  useIsFocused: () => true,
}));

jest.mock('@/hooks/use-hardware-back', () => ({ useHardwareBack: jest.fn() }));

jest.mock('@/hooks/use-quiz', () => ({
  buildAnswerList: jest.fn(() => []),
  useCheckQuizAnswer: jest.fn(),
  useQuiz: jest.fn(),
  useQuizAttempt: jest.fn(),
  useStartQuizAttempt: jest.fn(),
  useSubmitQuizAttempt: jest.fn(),
}));

jest.mock('lucide-react-native', () => ({
  ArrowLeft: () => null,
  ArrowRight: () => null,
  Check: () => null,
  CircleAlert: () => null,
  CircleCheck: () => null,
  CircleHelp: () => null,
  Code2: () => null,
  Eye: () => null,
  EyeOff: () => null,
  Info: () => null,
  Lightbulb: () => null,
  PenLine: () => null,
  ShieldCheck: () => null,
  Timer: () => null,
  TriangleAlert: () => null,
  X: () => null,
}));

const mockCheck = useCheckQuizAnswer as jest.MockedFunction<typeof useCheckQuizAnswer>;
const mockQuiz = useQuiz as jest.MockedFunction<typeof useQuiz>;
const mockAttempt = useQuizAttempt as jest.MockedFunction<typeof useQuizAttempt>;
const mockStart = useStartQuizAttempt as jest.MockedFunction<typeof useStartQuizAttempt>;
const mockSubmit = useSubmitQuizAttempt as jest.MockedFunction<typeof useSubmitQuizAttempt>;

let checkResult = { correct: true, explanation: 'Typing the address avoids spoofed links.' };

const question = {
  id: 'q1',
  type: 'multiple_choice',
  prompt: 'Which link is safest?',
  options: ['Open the email link', 'Type the site address', 'Reply with your password'],
  points: 1,
  correctAnswer: 'Type the site address',
  explanation: 'Typing the address avoids spoofed links.',
};

function configureHooks() {
  mockQuiz.mockReturnValue({
    data: { quiz: { id: 'quiz-1', title: 'Basics', timeLimitSeconds: null }, questions: [question], moduleTitle: null },
    isPending: false,
    isError: false,
    refetch: jest.fn(),
  } as unknown as ReturnType<typeof useQuiz>);
  mockStart.mockReturnValue({
    data: { id: 'attempt-1', startedAt: new Date().toISOString() },
    isPending: false,
    isError: false,
    isSuccess: true,
    mutateAsync: jest.fn(),
  } as unknown as ReturnType<typeof useStartQuizAttempt>);
  mockAttempt.mockReturnValue({ data: null } as unknown as ReturnType<typeof useQuizAttempt>);
  mockCheck.mockReturnValue({
    isPending: false,
    mutateAsync: jest.fn(() => Promise.resolve(checkResult)),
  } as unknown as ReturnType<typeof useCheckQuizAnswer>);
  mockSubmit.mockReturnValue({
    isPending: false,
    mutateAsync: jest.fn(),
  } as unknown as ReturnType<typeof useSubmitQuizAttempt>);
}

function press(renderer: ReactTestRenderer, predicate: (node: { props: Record<string, unknown> }) => boolean) {
  const node = renderer.root.findAll(predicate as never)[0];
  if (!node) throw new Error('Pressable target not found');
  return act(async () => {
    await (node.props.onPress as () => void)();
  });
}

async function answerAndCheck(): Promise<string> {
  let renderer!: ReactTestRenderer;
  act(() => {
    renderer = create(
      <ThemeProvider>
        <QuizTakingScreen />
      </ThemeProvider>,
    );
  });

  await press(renderer, (node) => node.props.accessibilityLabel === 'Type the site address');
  await press(renderer, (node) => node.props.testID === 'quiz-check-answer');

  return JSON.stringify(renderer.toJSON() ?? null);
}

describe('Quiz feedback accessibility', () => {
  beforeEach(() => {
    checkResult = { correct: true, explanation: 'Typing the address avoids spoofed links.' };
    configureHooks();
  });

  it('announces a correct answer with text and explanation, not motion alone', async () => {
    const json = await answerAndCheck();

    expect(json).toContain('Correct');
    expect(json).toContain('Typing the address avoids spoofed links.');
    expect(json).toContain('"testID":"quiz-feedback"');
  });

  it('announces a wrong answer with distinct text and explanation', async () => {
    checkResult = { correct: false, explanation: 'Email links can lead to a lookalike site.' };
    configureHooks();
    const json = await answerAndCheck();

    expect(json).toContain('Not quite');
    expect(json).not.toContain('"Correct"');
    expect(json).toContain('Email links can lead to a lookalike site.');
  });
});
