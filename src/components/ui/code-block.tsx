import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { tokenizeLines, type Token, type TokenType } from '@/lib/code-highlight';
import { useTheme } from '@/theme';
import type { CodeColors } from '@/theme';
import type { CodeLanguage } from '@/types';

import { Text } from './text';

export type CodeBlockProps = {
  code: string;
  language?: CodeLanguage;
  caption?: string;
  showLineNumbers?: boolean;
  style?: StyleProp<ViewStyle>;
};

function colorForToken(type: TokenType, colors: CodeColors): string {
  switch (type) {
    case 'keyword':
    case 'boolean':
      return colors.keyword;
    case 'string':
      return colors.string;
    case 'number':
      return colors.number;
    case 'comment':
      return colors.comment;
    case 'function':
      return colors.function;
    case 'type':
      return colors.type;
    case 'operator':
      return colors.operator;
    case 'punctuation':
      return colors.punctuation;
    default:
      return colors.text;
  }
}

function Line({ tokens, lineNumber, colors, width }: { tokens: Token[]; lineNumber: number; colors: CodeColors; width: number }) {
  return (
    <View style={styles.line}>
      {width > 0 ? (
        <Text
          variant="monoSm"
          style={[styles.lineNumber, { color: colors.comment, width }]}>
          {lineNumber}
        </Text>
      ) : null}
      <Text variant="monoSm" style={{ color: colors.text }}>
        {tokens.length === 0
          ? ' '
          : tokens.map((token, tokenIndex) => (
              <Text
                key={`${lineNumber}-${tokenIndex}`}
                variant="monoSm"
                style={{ color: colorForToken(token.type, colors) }}>
                {token.value}
              </Text>
            ))}
      </Text>
    </View>
  );
}

export function CodeBlock({
  code,
  language = 'text',
  caption,
  showLineNumbers = true,
  style,
}: CodeBlockProps) {
  const { colors, radii } = useTheme();
  const lines = tokenizeLines(code, language);
  const gutterWidth = showLineNumbers ? Math.max(18, String(lines.length).length * 8 + 8) : 0;

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.code.background,
          borderRadius: radii.md,
          borderColor: colors.border,
        },
        style,
      ]}>
      <View
        style={[
          styles.header,
          {
            backgroundColor: colors.code.header,
            borderTopLeftRadius: radii.md,
            borderTopRightRadius: radii.md,
          },
        ]}>
        <Text variant="label" style={{ color: colors.code.muted }}>
          {language.toUpperCase()}
        </Text>
        {caption ? (
          <Text variant="caption" style={{ color: colors.code.muted }} numberOfLines={1}>
            {caption}
          </Text>
        ) : null}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        bounces={false}
        contentContainerStyle={styles.codeScroll}>
        <View>
          {lines.map((tokens, lineIndex) => (
            <Line
              key={lineIndex}
              tokens={tokens}
              lineNumber={lineIndex + 1}
              colors={colors.code}
              width={gutterWidth}
            />
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  header: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  codeScroll: {
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  line: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  lineNumber: {
    textAlign: 'right',
    marginRight: 12,
    opacity: 0.8,
  },
});
