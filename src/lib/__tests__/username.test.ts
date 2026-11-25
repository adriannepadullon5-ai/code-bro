import { describe, expect, it } from '@jest/globals';

import { isValidUsername, playerName } from '@/lib/username';

describe('isValidUsername', () => {
  it('accepts safe usernames', () => {
    expect(isValidUsername('Night_Owl-1')).toBe(true);
    expect(isValidUsername('  MayaChen  ')).toBe(true);
  });

  it.each([
    '<script>alert(1)</script>',
    '<img src=x onerror=alert(1)>',
    '"><svg/onload=alert(1)>',
    'javascript:alert(1)',
    '<iframe src="javascript:alert(1)"></iframe>',
    'ab',
    'has spaces',
    'name@example.com',
  ])('rejects unsafe or invalid input %s', (value) => {
    expect(isValidUsername(value)).toBe(false);
  });
});

describe('playerName', () => {
  it('prefers the username and falls back to the display name', () => {
    expect(playerName({ displayName: 'Maya Chen', nickname: 'NightOwl' }, 'there')).toBe('NightOwl');
    expect(playerName({ displayName: 'Maya Chen', nickname: null }, 'there')).toBe('Maya Chen');
    expect(playerName(null, 'there')).toBe('there');
  });
});
