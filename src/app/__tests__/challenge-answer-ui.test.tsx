import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { TextInput } from 'react-native';
import { act, create } from 'react-test-renderer';
import type { ReactTestRenderer } from 'react-test-renderer';

import ChallengeScreen from '@/app/challenge/[challengeId]';
import { useChallenge } from '@/hooks/use-challenges';
import { useProgress } from '@/hooks/use-progress';
import { ThemeProvider } from '@/theme';
import type { ChallengeDetail } from '@/types';

const mockSubmitAnswer = jest.fn<(...args: unknown[]) => Promise<unknown>>();

jest.mock('expo-router', () => ({
  useRouter: () => ({
    canGoBack: () => true,
    back: jest.fn(),
    replace: jest.fn(),
    push: jest.fn(),
  }),
  useIsFocused: () => true,
  useLocalSearchParams: () => ({ challengeId: 'chal-pass-reuse' }),
}));

jest.mock('@/hooks/use-hardware-back', () => ({ useHardwareBack: jest.fn() }));

jest.mock('lucide-react-native', () =>
  new Proxy(
    {},
    {
      get: (_target, name) => {
        if (name === '__esModule') return false;
        return () => null;
      },
    },
  ),
);

jest.mock('@/components/motion/count-up', () => {
  const ReactModule = jest.requireActual<typeof import('react')>('react');
  const { Text: RNText } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    CountUpNumber: ({ value }: { value: number }) =>
      ReactModule.createElement(RNText, null, String(value)),
  };
});

jest.mock('@/hooks/use-challenges', () => ({
  useChallenge: jest.fn(),
  useChallenges: jest.fn(() => ({ data: [] })),
  useSubmitAnswer: () => ({ mutateAsync: mockSubmitAnswer, isPending: false }),
  useSubmitFlag: () => ({ mutateAsync: mockSubmitAnswer, isPending: false }),
  useRevealHint: () => ({ mutate: jest.fn(), isPending: false }),
}));

jest.mock('@/hooks/use-progress', () => ({ useProgress: jest.fn() }));

const mockUseChallenge = useChallenge as jest.MockedFunction<typeof useChallenge>;
const mockUseProgress = useProgress as jest.MockedFunction<typeof useProgress>;

function detail(overrides: Partial<ChallengeDetail>): ChallengeDetail {
  return {
    id: 'chal-pass-reuse',
    slug: 'one-password-everywhere',
    title: 'One password everywhere',
    category: 'passwords',
    difficulty: 'beginner',
    points: 100,
    prompt: 'What habit let one breach become many takeovers?',
    estimatedMinutes: 4,
    isSolved: false,
    hints: [],
    payload: { type: 'text', content: 'Evidence' },
    explanation: null,
    ...overrides,
  } as ChallengeDetail;
}

function configure(challenge: ChallengeDetail) {
  mockUseChallenge.mockReturnValue({
    data: challenge,
    isPending: false,
    isError: false,
    refetch: jest.fn(),
  } as unknown as ReturnType<typeof useChallenge>);
  mockUseProgress.mockReturnValue({
    data: { challenges: [challenge] },
  } as unknown as ReturnType<typeof useProgress>);
}

function renderScreen(): ReactTestRenderer {
  let renderer!: ReactTestRenderer;
  act(() => {
    renderer = create(
      <ThemeProvider>
        <ChallengeScreen />
      </ThemeProvider>,
    );
  });
  return renderer;
}

async function pressLabel(renderer: ReactTestRenderer, label: string) {
  const node = renderer.root.findAll(
    (candidate) => candidate.props.accessibilityLabel === label,
  )[0];
  if (!node) throw new Error(`Missing accessibility label: ${label}`);
  await act(async () => {
    await (node.props.onPress as () => void)();
  });
}

describe('challenge answer UI', () => {
  beforeEach(() => {
    mockSubmitAnswer.mockReset();
    mockSubmitAnswer.mockResolvedValue({
      correct: false,
      message: 'Not quite.',
      xpAwarded: 0,
      xp: 0,
      level: 1,
      previousLevel: 1,
      leveledUp: false,
    });
  });

  it('renders selectable options and no typed input for multiple choice', async () => {
    configure(
      detail({
        answerType: 'multiple_choice',
        options: [
          { id: 'opt-a', label: 'Unique passwords' },
          { id: 'opt-b', label: 'Password reuse' },
        ],
      }),
    );
    const renderer = renderScreen();
    const tree = JSON.stringify(renderer.toJSON());

    expect(tree).toContain('Choose one option');
    expect(renderer.root.findAllByType(TextInput)).toHaveLength(0);

    await pressLabel(renderer, 'Choose Password reuse');
    await pressLabel(renderer, 'Submit answer');
    expect(mockSubmitAnswer).toHaveBeenCalledWith({
      challengeId: 'chal-pass-reuse',
      answer: 'opt-b',
    });
  });

  it('uses true/false copy and option ids for true/false challenges', async () => {
    configure(
      detail({
        id: 'chal-web-padlock',
        answerType: 'true_false',
        options: [
          { id: 'tf-true', label: 'True' },
          { id: 'tf-false', label: 'False' },
        ],
      }),
    );
    const renderer = renderScreen();

    expect(JSON.stringify(renderer.toJSON())).toContain('True or false?');
    expect(renderer.root.findAllByType(TextInput)).toHaveLength(0);

    await pressLabel(renderer, 'Choose False');
    await pressLabel(renderer, 'Submit answer');
    expect(mockSubmitAnswer).toHaveBeenCalledWith({
      challengeId: 'chal-web-padlock',
      answer: 'tf-false',
    });
  });

  it('keeps a typed input for identification answers', async () => {
    configure(
      detail({
        answerType: 'identification',
        options: [],
      }),
    );
    const renderer = renderScreen();
    const tree = JSON.stringify(renderer.toJSON());

    expect(tree).toContain('Type the exact answer you found.');
    const inputs = renderer.root.findAllByType(TextInput);
    expect(inputs).toHaveLength(1);
  });
});
