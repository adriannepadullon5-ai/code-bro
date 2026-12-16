import { describe, expect, it } from '@jest/globals';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(__dirname, '../..');

function walk(dir: string, files: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry === '.git') continue;
    const full = path.join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) walk(full, files);
    else if (/\.(ts|tsx)$/.test(entry)) files.push(full);
  }
  return files;
}

function readAll(): string {
  return walk(ROOT).map((f) => readFileSync(f, 'utf8')).join('\n');
}

describe('mobile app contains no admin code', () => {
  it('has no src/app/admin route directory', () => {
    expect(() => readdirSync(path.join(ROOT, 'src/app/admin'))).toThrow();
  });

  it('imports no admin modules', () => {
    const text = readAll();
    expect(text).not.toMatch(/from ['"]@\/components\/admin/);
    expect(text).not.toMatch(/from ['"]@\/lib\/admin-/);
    expect(text).not.toMatch(/from ['"]@\/hooks\/use-admin/);
    expect(text).not.toMatch(/adminRouteRedirect|learnerRouteRedirect/);
  });

  it('contains no admin route paths in the route tree', () => {
    const text = readAll();
    expect(text).not.toMatch(/'\/admin'/);
    expect(text).not.toMatch(/\/admin\/learners/);
  });
});
