import { describe, expect, it, jest } from '@jest/globals';
import { act, create } from 'react-test-renderer';

import { ContentEditor } from '@admin/components/admin/content-editors';
import { ThemeProvider } from '@/theme';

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

function labels(tree: unknown): string[] {
  const found: string[] = [];
  const visit = (node: { props?: Record<string, unknown>; children?: unknown[] }) => {
    const label = node.props?.accessibilityLabel;
    if (typeof label === 'string') found.push(label);
    for (const child of node.children ?? []) {
      if (child && typeof child === 'object') visit(child as never);
    }
  };
  visit(tree as never);
  return found;
}

describe('admin challenge answer editor', () => {
  it('edits answer type, public options and the correct option id', () => {
    let renderer!: ReturnType<typeof create>;
    act(() => {
      renderer = create(
        <ThemeProvider>
          <ContentEditor
            entity="challenge"
            initial={{
              id: 'chal-pass-reuse',
              slug: 'one-password-everywhere',
              title: 'One password everywhere',
              category: 'passwords',
              difficulty: 'beginner',
              points: 100,
              prompt: 'Name the habit.',
              payload: { type: 'text', content: 'Evidence' },
              answerType: 'multiple_choice',
              options: [
                { id: 'opt-a', label: 'Unique passwords' },
                { id: 'opt-b', label: 'Password reuse' },
              ],
              correctOptionId: 'opt-b',
              explanation: '',
              estimatedMinutes: 4,
              isPublished: true,
            }}
            isNew={false}
            saving={false}
            error={null}
            paths={[]}
            modules={[]}
            siblings={[]}
            questions={[]}
            onSave={jest.fn()}
            onAddQuestion={jest.fn()}
            onEditQuestion={jest.fn()}
          />
        </ThemeProvider>,
      );
    });

    const found = labels(renderer.toJSON());
    expect(found).toContain('Multiple choice');
    expect(found).toContain('True / false');
    expect(found).toContain('Identification');
    expect(found).toContain('Option 1 id');
    expect(found).toContain('Option 1 label');
    expect(found).toContain('Correct option');
    expect(found).not.toContain('Correct answer text');
  });
});
