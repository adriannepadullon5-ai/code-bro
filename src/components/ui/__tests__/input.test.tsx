import { describe, expect, it } from '@jest/globals';
import { act, create } from 'react-test-renderer';
import type { ReactTestRenderer } from 'react-test-renderer';
import { StyleSheet, TextInput, type StyleProp, type ViewStyle } from 'react-native';

import { Input, type InputProps } from '@/components/ui/input';
import { ThemeProvider } from '@/theme';

jest.mock('lucide-react-native', () => ({
  Eye: () => null,
  EyeOff: () => null,
}));

function renderInput(props: Partial<InputProps> = {}): ReactTestRenderer {
  let renderer!: ReactTestRenderer;
  act(() => {
    renderer = create(
      <ThemeProvider>
        <Input testID="email" placeholder="Email" {...props} />
      </ThemeProvider>,
    );
  });
  return renderer;
}

function findHost(renderer: ReactTestRenderer, testID: string) {
  return renderer.root
    .findAllByProps({ testID })
    .filter((node) => typeof node.type === 'string');
}

function flattenStyle(node: { props: { style?: unknown } }): Record<string, unknown> {
  return (StyleSheet.flatten(node.props.style as StyleProp<ViewStyle>) ?? {}) as Record<
    string,
    unknown
  >;
}

describe('shared Input web focus behaviour', () => {
  it('removes the browser outline from the text input', () => {
    const renderer = renderInput();
    const input = renderer.root.findByType(TextInput);
    const style = flattenStyle(input);

    expect(style.outlineStyle).toBe('none');
    expect(style.outlineWidth).toBe(0);
  });

  it('uses the wrapper as the single field with a stable border width', () => {
    const renderer = renderInput();
    const field = findHost(renderer, 'email-field')[0];
    const input = renderer.root.findByType(TextInput);

    expect(field).toBeDefined();
    expect(flattenStyle(field).borderWidth).toBe(1);
    expect(flattenStyle(field).backgroundColor).toBe('#1A2640');
    expect(flattenStyle(field).borderColor).toBe('#2A3A5C');
    expect(input.props.placeholderTextColor).toBe('#7585A3');
    expect(flattenStyle(input).borderWidth).toBeUndefined();
  });

  it('shows a focus ring on focus and removes it on blur without shifting layout', () => {
    const renderer = renderInput();
    const input = renderer.root.findByType(TextInput);
    const field = findHost(renderer, 'email-field')[0];

    expect(findHost(renderer, 'email-field-focus-ring')).toHaveLength(0);

    act(() => {
      (input.props.onFocus as (event: unknown) => void)({});
    });
    expect(findHost(renderer, 'email-field-focus-ring')).toHaveLength(1);
    expect(flattenStyle(field).borderWidth).toBe(1);
    expect(flattenStyle(field).borderColor).toBe('#3B82F6');

    const ring = flattenStyle(findHost(renderer, 'email-field-focus-ring')[0]);
    expect(ring.borderWidth).toBe(2);
    expect(ring.borderColor).toBe('rgba(59, 130, 246, 0.35)');

    act(() => {
      (input.props.onBlur as (event: unknown) => void)({});
    });
    expect(findHost(renderer, 'email-field-focus-ring')).toHaveLength(0);
    expect(flattenStyle(field).borderWidth).toBe(1);
  });

  it('distinguishes error, disabled and filled states without layout shift', () => {
    const empty = flattenStyle(findHost(renderInput(), 'email-field')[0]);
    const filled = flattenStyle(findHost(renderInput({ value: 'Maya' }), 'email-field')[0]);
    const errored = flattenStyle(findHost(renderInput({ error: 'Enter an email' }), 'email-field')[0]);

    expect(empty.borderColor).toBe('#2A3A5C');
    expect(filled.borderColor).toBe(empty.borderColor);
    expect(errored.borderColor).not.toBe(empty.borderColor);
    expect(empty.borderWidth).toBe(1);
    expect(filled.borderWidth).toBe(1);
    expect(errored.borderWidth).toBe(1);

    const errorRenderer = renderInput({ error: 'Enter an email' });
    expect(JSON.stringify(errorRenderer.toJSON())).toContain('Enter an email');

    const disabledRenderer = renderInput({ editable: false });
    const disabledInput = disabledRenderer.root.findByType(TextInput);
    expect(disabledInput.props.editable).toBe(false);
    act(() => {
      (disabledInput.props.onFocus as (event: unknown) => void)({});
    });
    expect(findHost(disabledRenderer, 'email-field-focus-ring')).toHaveLength(0);
  });
});
