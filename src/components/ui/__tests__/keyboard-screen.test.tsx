import { afterEach, describe, expect, it, jest } from '@jest/globals';
import type { ReactElement } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { ThemeProvider } from '@/theme';

import { KeyboardScreen } from '../keyboard-screen';

function render(node: ReactElement): ReactTestRenderer {
  let renderer!: ReactTestRenderer;
  act(() => {
    renderer = create(<ThemeProvider>{node}</ThemeProvider>);
  });
  return renderer;
}

describe('KeyboardScreen', () => {
  const originalOS = Platform.OS;

  afterEach(() => {
    jest.replaceProperty(Platform, 'OS', originalOS);
  });

  it('renders its children', () => {
    const renderer = render(
      <KeyboardScreen>
        <View testID="child">
          <Text>Form body</Text>
        </View>
      </KeyboardScreen>,
    );

    expect(renderer.root.findAllByProps({ testID: 'child' }).length).toBeGreaterThan(0);
  });

  it('uses padding keyboard avoidance on Android', () => {
    jest.replaceProperty(Platform, 'OS', 'android');

    const renderer = render(
      <KeyboardScreen>
        <Text>Form body</Text>
      </KeyboardScreen>,
    );

    const avoidingViews = renderer.root.findAllByType(KeyboardAvoidingView);
    expect(avoidingViews).toHaveLength(1);
    expect(avoidingViews[0]?.props.behavior).toBe('padding');
  });

  it('keeps taps working while the keyboard is open', () => {
    const renderer = render(
      <KeyboardScreen>
        <Text>Form body</Text>
      </KeyboardScreen>,
    );

    const scrollViews = renderer.root.findAllByType(ScrollView);
    expect(scrollViews).toHaveLength(1);
    expect(scrollViews[0]?.props.keyboardShouldPersistTaps).toBe('handled');
  });

  it('dismisses the keyboard on drag', () => {
    const renderer = render(
      <KeyboardScreen>
        <Text>Form body</Text>
      </KeyboardScreen>,
    );

    const scrollViews = renderer.root.findAllByType(ScrollView);
    expect(scrollViews[0]?.props.keyboardDismissMode).toBe('on-drag');
  });
});
