import type { CodeLanguage } from '@/types';

export type TokenType =
  | 'plain'
  | 'keyword'
  | 'string'
  | 'number'
  | 'comment'
  | 'function'
  | 'type'
  | 'operator'
  | 'punctuation'
  | 'boolean';

export type Token = {
  type: TokenType;
  value: string;
};

const JS_KEYWORDS = [
  'async',
  'await',
  'break',
  'case',
  'catch',
  'class',
  'const',
  'continue',
  'debugger',
  'default',
  'delete',
  'do',
  'else',
  'export',
  'extends',
  'finally',
  'for',
  'from',
  'function',
  'get',
  'if',
  'import',
  'in',
  'instanceof',
  'let',
  'new',
  'of',
  'return',
  'set',
  'static',
  'super',
  'switch',
  'this',
  'throw',
  'try',
  'typeof',
  'var',
  'void',
  'while',
  'yield',
];

const TS_KEYWORDS = [
  ...JS_KEYWORDS,
  'abstract',
  'any',
  'as',
  'boolean',
  'declare',
  'enum',
  'implements',
  'infer',
  'interface',
  'keyof',
  'namespace',
  'never',
  'number',
  'private',
  'protected',
  'public',
  'readonly',
  'satisfies',
  'string',
  'type',
  'unknown',
];

const SQL_KEYWORDS = [
  'add',
  'all',
  'alter',
  'and',
  'as',
  'asc',
  'avg',
  'between',
  'by',
  'case',
  'count',
  'create',
  'default',
  'delete',
  'desc',
  'distinct',
  'drop',
  'else',
  'end',
  'exists',
  'foreign',
  'from',
  'group',
  'having',
  'if',
  'in',
  'index',
  'inner',
  'insert',
  'into',
  'is',
  'join',
  'key',
  'left',
  'limit',
  'max',
  'min',
  'not',
  'null',
  'offset',
  'on',
  'or',
  'order',
  'outer',
  'primary',
  'references',
  'returning',
  'right',
  'select',
  'set',
  'sum',
  'table',
  'then',
  'union',
  'unique',
  'update',
  'values',
  'view',
  'when',
  'where',
  'with',
];

const BASH_KEYWORDS = [
  'awk',
  'case',
  'cat',
  'cd',
  'chmod',
  'cp',
  'curl',
  'do',
  'done',
  'echo',
  'elif',
  'else',
  'esac',
  'export',
  'fi',
  'for',
  'function',
  'grep',
  'if',
  'in',
  'local',
  'ls',
  'mkdir',
  'mv',
  'return',
  'rm',
  'sed',
  'source',
  'sudo',
  'then',
  'touch',
  'while',
];

const PYTHON_KEYWORDS = [
  'and',
  'as',
  'assert',
  'async',
  'await',
  'break',
  'case',
  'class',
  'continue',
  'def',
  'del',
  'elif',
  'else',
  'except',
  'finally',
  'for',
  'from',
  'global',
  'if',
  'import',
  'in',
  'is',
  'lambda',
  'match',
  'nonlocal',
  'not',
  'or',
  'pass',
  'raise',
  'return',
  'try',
  'while',
  'with',
  'yield',
];

const JAVA_KEYWORDS = [
  'abstract',
  'boolean',
  'break',
  'byte',
  'case',
  'catch',
  'char',
  'class',
  'const',
  'continue',
  'default',
  'do',
  'double',
  'else',
  'enum',
  'extends',
  'final',
  'finally',
  'float',
  'for',
  'if',
  'implements',
  'import',
  'instanceof',
  'int',
  'interface',
  'long',
  'native',
  'new',
  'package',
  'private',
  'protected',
  'public',
  'return',
  'short',
  'static',
  'strictfp',
  'super',
  'switch',
  'synchronized',
  'this',
  'throw',
  'throws',
  'transient',
  'try',
  'void',
  'volatile',
  'while',
];

const KEYWORDS: Record<CodeLanguage, ReadonlySet<string>> = {
  javascript: new Set(JS_KEYWORDS),
  typescript: new Set(TS_KEYWORDS),
  tsx: new Set(TS_KEYWORDS),
  json: new Set(),
  sql: new Set(SQL_KEYWORDS),
  bash: new Set(BASH_KEYWORDS),
  python: new Set(PYTHON_KEYWORDS),
  java: new Set(JAVA_KEYWORDS),
  css: new Set(),
  html: new Set(),
  text: new Set(),
};

const BOOLEANS = new Set(['true', 'false', 'null', 'undefined', 'nil', 'True', 'False', 'None']);

const JS_LIKE: ReadonlySet<CodeLanguage> = new Set(['javascript', 'typescript', 'tsx']);

export function normalizeLanguage(language?: string): CodeLanguage {
  const normalized = (language ?? 'text').toLowerCase();
  if (normalized === 'js' || normalized === 'jsx') return 'javascript';
  if (normalized === 'ts') return 'typescript';
  if (normalized === 'sh' || normalized === 'shell' || normalized === 'zsh') return 'bash';
  if (normalized === 'py') return 'python';
  if (normalized === 'htm') return 'html';
  if (normalized in KEYWORDS) return normalized as CodeLanguage;
  return 'text';
}

function lineCommentFor(language: CodeLanguage): string | null {
  if (JS_LIKE.has(language) || language === 'java') return '//';
  if (language === 'sql') return '--';
  if (language === 'bash' || language === 'python') return '#';
  return null;
}

/**
 * A deliberately small, dependency-free tokenizer for read-only code display.
 * It never executes code; it only classifies text into colored spans.
 */
export function tokenizeLines(source: string, language: CodeLanguage = 'text'): Token[][] {
  const lang = normalizeLanguage(language);
  const keywords = KEYWORDS[lang];
  const lineComment = lineCommentFor(lang);
  const supportsBlockComments = JS_LIKE.has(lang) || lang === 'java' || lang === 'css' || lang === 'sql';
  const supportsTripleQuotes = lang === 'python';

  const lines: Token[][] = [[]];
  let index = 0;

  const push = (type: TokenType, value: string) => {
    if (!value) return;
    const parts = value.split('\n');
    for (let partIndex = 0; partIndex < parts.length; partIndex += 1) {
      if (partIndex > 0) lines.push([]);
      const part = parts[partIndex];
      if (part) lines[lines.length - 1]!.push({ type, value: part });
    }
  };

  while (index < source.length) {
    const character = source[index]!;

    if (character === '\n') {
      lines.push([]);
      index += 1;
      continue;
    }

    const rest = source.slice(index);

    const whitespace = rest.match(/^[ \t\r]+/);
    if (whitespace) {
      push('plain', whitespace[0]);
      index += whitespace[0].length;
      continue;
    }

    if (lineComment && rest.startsWith(lineComment)) {
      const end = source.indexOf('\n', index);
      const value = end === -1 ? source.slice(index) : source.slice(index, end);
      push('comment', value);
      index += value.length;
      continue;
    }

    if (supportsBlockComments && rest.startsWith('/*')) {
      const end = source.indexOf('*/', index + 2);
      const value = end === -1 ? source.slice(index) : source.slice(index, end + 2);
      push('comment', value);
      index += value.length;
      continue;
    }

    if (supportsTripleQuotes && (rest.startsWith('"""') || rest.startsWith("'''"))) {
      const quote = rest.slice(0, 3);
      const end = source.indexOf(quote, index + 3);
      const value = end === -1 ? source.slice(index) : source.slice(index, end + 3);
      push('string', value);
      index += value.length;
      continue;
    }

    if (character === '"' || character === "'" || character === '`') {
      let cursor = index + 1;
      while (cursor < source.length) {
        if (source[cursor] === '\\') {
          cursor += 2;
          continue;
        }
        if (source[cursor] === character) {
          cursor += 1;
          break;
        }
        if (source[cursor] === '\n' && character !== '`') break;
        cursor += 1;
      }
      push('string', source.slice(index, cursor));
      index = cursor;
      continue;
    }

    const number = rest.match(/^(?:0[xX][\da-fA-F]+|0[bB][01]+|\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/);
    if (number) {
      push('number', number[0]);
      index += number[0].length;
      continue;
    }

    const identifier = rest.match(/^[A-Za-z_$][\w$]*/);
    if (identifier) {
      const word = identifier[0];
      const upper = word.toUpperCase();
      const isKeyword =
        keywords.has(word) || (lang === 'sql' && keywords.has(upper)) || (lang === 'sql' && keywords.has(word.toLowerCase()));

      let type: TokenType = 'plain';
      if (BOOLEANS.has(word)) {
        type = 'boolean';
      } else if (isKeyword) {
        type = 'keyword';
      } else {
        let cursor = index + word.length;
        while (cursor < source.length && (source[cursor] === ' ' || source[cursor] === '\t')) {
          cursor += 1;
        }
        const capitalized = /^[A-Z]/.test(word);
        if (source[cursor] === '(') {
          type = 'function';
        } else if (capitalized && (JS_LIKE.has(lang) || lang === 'python' || lang === 'java')) {
          type = 'type';
        }
      }

      push(type, word);
      index += word.length;
      continue;
    }

    const operator = rest.match(/^[+\-*/%=<>!&|^~?:]+/);
    if (operator) {
      push('operator', operator[0]);
      index += operator[0].length;
      continue;
    }

    if (/^[{}[\]();,.]/.test(character)) {
      push('punctuation', character);
      index += 1;
      continue;
    }

    push('plain', character);
    index += 1;
  }

  if (lines.length > 1 && lines[lines.length - 1]!.length === 0 && source.endsWith('\n')) {
    lines.pop();
  }

  return lines;
}
