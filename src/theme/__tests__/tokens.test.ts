import { palettes, type Palette } from '@/theme/tokens';

function channel(value: number): number {
  const normalized = value / 255;
  return normalized <= 0.03928 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const value = hex.replace('#', '');
  const red = channel(Number.parseInt(value.slice(0, 2), 16));
  const green = channel(Number.parseInt(value.slice(2, 4), 16));
  const blue = channel(Number.parseInt(value.slice(4, 6), 16));
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(foreground: string, background: string): number {
  const [lighter, darker] = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return (lighter + 0.05) / (darker + 0.05);
}

function expectReadable(colors: Palette) {
  expect(contrast(colors.textPrimary, colors.background)).toBeGreaterThanOrEqual(4.5);
  expect(contrast(colors.textSecondary, colors.background)).toBeGreaterThanOrEqual(4.5);
  expect(contrast(colors.onPrimary, colors.actionPrimary)).toBeGreaterThanOrEqual(4.5);
  expect(contrast(colors.textPrimary, colors.surface)).toBeGreaterThanOrEqual(4.5);
}

describe('theme tokens', () => {
  it('keeps light text readable', () => {
    expectReadable(palettes.light);
  });

  it('keeps dark text readable', () => {
    expectReadable(palettes.dark);
  });

  it('defines the same semantic keys in both palettes', () => {
    expect(Object.keys(palettes.light).sort()).toEqual(Object.keys(palettes.dark).sort());
    expect(Object.keys(palettes.light.code).sort()).toEqual(Object.keys(palettes.dark.code).sort());
  });
});
