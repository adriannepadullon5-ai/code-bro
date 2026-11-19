import { describe, expect, it } from '@jest/globals';

import { flagHash, sha256Hex } from '../hash';

describe('sha256Hex', () => {
  it('matches known SHA-256 vectors', () => {
    expect(sha256Hex('')).toBe(
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    );
    expect(sha256Hex('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
    expect(sha256Hex('The quick brown fox jumps over the lazy dog')).toBe(
      'd7a8fbb307d7809469ca9abcb0082e4f8d5651e46d3cdb762d02d0bf37c9e592',
    );
  });

  it('handles multi-byte UTF-8 input', () => {
    expect(sha256Hex('é')).toBe(
      '4a99557e4033c3539de2eb65472017cad5f9557f7a0625a09f1c3f6e2ba69c4c',
    );
  });
});

describe('flagHash', () => {
  it('normalises case, surrounding spaces and internal whitespace', () => {
    expect(flagHash('  M9   Secret ')).toBe(flagHash('m9 secret'));
    expect(flagHash('M9 Secret')).toBe(
      'b7bbf5f487f89434c8dc48537a4b9d5969455af5bfee156d219d5e746dde3447',
    );
  });

  it('matches the server scheme for a seeded flag', () => {
    expect(flagHash('acme-invoices.co')).toBe(
      'db1b232ba9ef0c5cd044bd6d1b5e22fdd5f89178776f28628b87cb4fe56a33c3',
    );
  });
});
