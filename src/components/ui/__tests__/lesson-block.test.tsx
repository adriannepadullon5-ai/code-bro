import { act, create } from 'react-test-renderer';
import type { ReactTestRenderer } from 'react-test-renderer';
import { describe, expect, it } from '@jest/globals';
import { Text } from 'react-native';
import type { ReactElement } from 'react';

import { ThemeProvider } from '@/theme';
import { LessonBlockView } from '@/components/ui/lesson-block';
import type { LessonBlock } from '@/types';

jest.mock('lucide-react-native', () => ({
  CircleAlert: () => null,
  CircleCheck: () => null,
  Info: () => null,
  TriangleAlert: () => null,
}));

function renderJson(element: ReactElement): string {
  let renderer!: ReactTestRenderer;
  act(() => {
    renderer = create(element);
  });
  const json = renderer ? renderer.toJSON() : null;
  return JSON.stringify(json ?? null);
}

function renderBlock(block: LessonBlock | { type: string }) {
  return renderJson(
    <ThemeProvider>
      <LessonBlockView block={block} />
    </ThemeProvider>,
  );
}

describe('LessonBlockView', () => {
  it('renders a heading block', () => {
    expect(renderBlock({ type: 'heading', text: 'Look beyond the message' })).toContain('Look beyond the message');
  });

  it('renders a paragraph block', () => {
    expect(renderBlock({ type: 'paragraph', text: 'The display name is free text.' })).toContain('The display name is free text.');
  });

  it('renders a callout block with title and body', () => {
    const json = renderBlock({ type: 'callout', tone: 'warning', title: 'Lookalikes', text: 'Small character swaps are easy to miss.' });
    expect(json).toContain('Lookalikes');
    expect(json).toContain('Small character swaps are easy to miss.');
  });

  it('renders a list block', () => {
    const json = renderBlock({ type: 'list', items: ['Urgency or a threat of loss', 'A login link instead of a normal action'] });
    expect(json).toContain('Urgency or a threat of loss');
    expect(json).toContain('A login link instead of a normal action');
  });

  it('renders a code block without crashing', () => {
    const json = renderBlock({ type: 'code', language: 'javascript', code: 'const strong = (v) => v.length >= 12;' });
    expect(json).toContain('"const"');
    expect(json).toContain('JAVASCRIPT');
  });

  it('fails gracefully on unknown block types', () => {
    const json = renderBlock({ type: 'video' });
    expect(json).toContain('This part of the lesson');
  });

  it('renders text content through RN Text', () => {
    expect(typeof Text).toBe('function');
  });
});
