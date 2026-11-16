import { tokenizeLines } from '@/lib/code-highlight';

function flat(code: string, language: Parameters<typeof tokenizeLines>[1]) {
  return tokenizeLines(code, language).flat();
}

describe('tokenizeLines', () => {
  it('classifies keywords, strings and comments', () => {
    const tokens = flat('const answer = "42"; const count = 42; // the answer', 'javascript');

    expect(tokens.filter((token) => token.type === 'keyword').map((token) => token.value)).toEqual([
      'const',
      'const',
    ]);
    expect(tokens.find((token) => token.type === 'string')?.value).toBe('"42"');
    expect(tokens.find((token) => token.type === 'number')?.value).toBe('42');
    expect(tokens.find((token) => token.type === 'comment')?.value).toBe('// the answer');
  });

  it('splits multi-line block comments across lines', () => {
    const lines = tokenizeLines('/* first\nsecond */\nconst value = 1;', 'typescript');

    expect(lines[0]).toEqual([{ type: 'comment', value: '/* first' }]);
    expect(lines[1]).toEqual([{ type: 'comment', value: 'second */' }]);
    expect(lines[2]?.some((token) => token.type === 'keyword' && token.value === 'const')).toBe(
      true,
    );
  });

  it('detects function calls', () => {
    const tokens = flat('validate(input);', 'javascript');
    expect(tokens.find((token) => token.type === 'function')?.value).toBe('validate');
  });

  it('matches SQL keywords case-insensitively', () => {
    const tokens = flat('select id from users where active = true', 'sql');
    const keywords = tokens.filter((token) => token.type === 'keyword').map((token) => token.value);

    expect(keywords).toEqual(['select', 'from', 'where']);
    expect(tokens.find((token) => token.type === 'boolean')?.value).toBe('true');
  });

  it('handles Python triple-quoted strings', () => {
    const lines = tokenizeLines('"""first\nsecond"""\nprint("done")', 'python');

    expect(lines[0]).toEqual([{ type: 'string', value: '"""first' }]);
    expect(lines[1]?.[0]).toEqual({ type: 'string', value: 'second"""' });
    expect(lines[2]?.some((token) => token.type === 'function' && token.value === 'print')).toBe(
      true,
    );
  });

  it('keeps empty lines and drops the trailing phantom line', () => {
    expect(tokenizeLines('a\n\nb\n', 'text')).toHaveLength(3);
    expect(tokenizeLines('', 'text')).toEqual([[]]);
  });
});
