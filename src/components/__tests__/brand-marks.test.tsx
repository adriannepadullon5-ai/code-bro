import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { Platform } from 'react-native';
import { Circle, Path, Svg } from 'react-native-svg';
import { act, create } from 'react-test-renderer';

import { BroMascot, CodeBroMark } from '@/components/brand';
import { palettes } from '@/theme/tokens';
import { ThemeProvider } from '@/theme';

jest.mock('lucide-react-native', () => ({ ShieldCheck: () => null }));

jest.mock('@/store/settings-store', () => {
  const state = { themePreference: 'light' as 'light' | 'dark' };
  return {
    useSettingsStore: (selector: (value: typeof state) => unknown) => selector(state),
    __setPreference: (value: 'light' | 'dark') => {
      state.themePreference = value;
    },
  };
});

const setPreference = (value: 'light' | 'dark') =>
  (jest.requireMock('@/store/settings-store') as { __setPreference: (v: 'light' | 'dark') => void })
    .__setPreference(value);

function render(mark: React.ReactElement) {
  let renderer!: ReturnType<typeof create>;
  act(() => {
    renderer = create(<ThemeProvider>{mark}</ThemeProvider>);
  });
  return renderer;
}

function svgProps(renderer: ReturnType<typeof create>) {
  return renderer.root.findByType(Svg).props as Record<string, unknown>;
}

afterEach(() => {
  jest.restoreAllMocks();
  setPreference('light');
});

describe('CodeBroMark and BroMascot across platforms and themes', () => {
  it.each(['light', 'dark'] as const)('renders CodeBroMark in %s with theme colors', (scheme) => {
    setPreference(scheme);
    const renderer = render(<CodeBroMark size={48} label="CodeBro" />);
    const props = svgProps(renderer);

    expect(props.width).toBe(48);
    expect(props.height).toBe(48);
    expect(props.viewBox).toBe('0 0 100 100');
    expect(props.accessibilityRole).toBe('image');
    expect(props.accessibilityLabel).toBe('CodeBro');
    // Native keeps the accessibility flag; web must not leak it into the DOM.
    expect(props.accessible).toBe(true);
    const shield = renderer.root.findAllByType(Path)[0];
    expect(shield.props.fill).toBe(palettes[scheme].brandPrimary);
    expect(renderer.root.findByType(Circle).props.fill).toBe(palettes[scheme].brandAccent);
  });

  it.each(['light', 'dark'] as const)('renders BroMascot in %s with theme colors', (scheme) => {
    setPreference(scheme);
    const renderer = render(<BroMascot size={64} />);
    const props = svgProps(renderer);

    expect(props.width).toBe(64);
    expect(props.accessibilityRole).toBe('image');
    expect(props.accessible).toBe(true);
    expect(renderer.root.findAllByType(Path)[0].props.fill).toBe(palettes[scheme].brandPrimarySoft);
  });

  it('omits accessible on web while keeping the role and label', () => {
    jest.replaceProperty(Platform, 'OS', 'web');
    setPreference('dark');

    const mark = render(<CodeBroMark label="CodeBro" />);
    expect(svgProps(mark).accessible).toBeUndefined();
    expect(svgProps(mark).accessibilityRole).toBe('image');
    expect(svgProps(mark).accessibilityLabel).toBe('CodeBro');
    expect(mark.root.findAllByType(Path)[0].props.fill).toBe(palettes.dark.brandPrimary);

    const mascot = render(<BroMascot />);
    expect(svgProps(mascot).accessible).toBeUndefined();
    expect(mascot.root.findAllByType(Path)[0].props.fill).toBe(palettes.dark.brandPrimarySoft);
  });

  it('does not label an unlabelled mark on any platform', () => {
    expect(svgProps(render(<CodeBroMark />)).accessibilityRole).toBeUndefined();
    jest.replaceProperty(Platform, 'OS', 'web');
    expect(svgProps(render(<CodeBroMark />)).accessible).toBeUndefined();
  });
});
