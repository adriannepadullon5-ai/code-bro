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

  it('keeps the admin accent readable against app surfaces in both schemes', () => {
    expect(contrast(palettes.light.adminAccent, palettes.light.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(palettes.light.adminAccent, palettes.light.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(palettes.dark.adminAccent, palettes.dark.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(palettes.dark.adminAccent, palettes.dark.surface)).toBeGreaterThanOrEqual(4.5);
  });

  it('uses the exact approved palette values in both schemes', () => {
    for (const colors of [palettes.light, palettes.dark]) {
      expect(colors.background).toBe('#0A0F1C');
      expect(colors.surface).toBe('#131D31');
      expect(colors.backgroundElevated).toBe('#1A2640');
      expect(colors.surfaceSecondary).toBe('#1A2640');
      expect(colors.surfaceMuted).toBe('#1A2640');
      expect(colors.border).toBe('#2A3A5C');
      expect(colors.borderStrong).toBe('#3B4F7A');
      expect(colors.textPrimary).toBe('#F1F5F9');
      expect(colors.textSecondary).toBe('#A3B1C9');
      expect(colors.textTertiary).toBe('#7585A3');
      expect(colors.brandPrimary).toBe('#3B82F6');
      expect(colors.brandPrimarySoft).toBe('rgba(59, 130, 246, 0.15)');
      expect(colors.adminAccent).toBe('#3B82F6');
      expect(colors.actionPrimary).toBe('#2563EB');
      expect(colors.actionPrimaryHover).toBe('#1D4ED8');
      expect(colors.actionPrimaryPressed).toBe('#1E40AF');
      expect(colors.onPrimary).toBe('#FFFFFF');
      expect(colors.success).toBe('#34D399');
      expect(colors.warning).toBe('#FBBF24');
      expect(colors.danger).toBe('#F87171');
      expect(colors.rankGold).toBe('#FBBF24');
      expect(colors.rankSilver).toBe('#A8B8D8');
      expect(colors.rankBronze).toBe('#E07A3F');
      expect(colors.overlay).toBe('rgba(59, 130, 246, 0.35)');
      expect(colors.shadow).toBe('rgba(59, 130, 246, 0.35)');
    }
  });
});
