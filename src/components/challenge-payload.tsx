import { Mail, Terminal } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { Card, CodeBlock, Text } from '@/components/ui';
import { useTheme } from '@/theme';
import type { ChallengePayload } from '@/types';

export type ChallengePayloadViewProps = {
  payload: ChallengePayload;
};

/**
 * Renders the evidence attached to a challenge. Payloads are static content
 * from the seed data; nothing here is executed or fetched remotely.
 */
export function ChallengePayloadView({ payload }: ChallengePayloadViewProps) {
  const { colors } = useTheme();

  if (payload.type === 'code') {
    return <CodeBlock code={payload.code} language={payload.language} caption="Evidence" />;
  }

  if (payload.type === 'logs') {
    return (
      <View
        style={[
          styles.logs,
          { backgroundColor: colors.code.background, borderColor: colors.border },
        ]}>
        <View
          style={[
            styles.logsHeader,
            { backgroundColor: colors.code.header, borderBottomColor: colors.border },
          ]}>
          <Terminal size={14} color={colors.code.muted} strokeWidth={1.8} />
          <Text variant="label" style={{ color: colors.code.muted }}>
            LOG EXTRACT
          </Text>
        </View>
        <View style={styles.logsBody}>
          {payload.lines.map((line, index) => (
            <Text
              key={`log-${index}`}
              variant="monoSm"
              style={[styles.logLine, { color: colors.code.text }]}>
              {line}
            </Text>
          ))}
        </View>
      </View>
    );
  }

  if (payload.type === 'email') {
    return (
      <Card tone="surface" padded style={styles.emailCard} testID="challenge-payload">
        <View style={styles.emailHead}>
          <View style={[styles.iconCircle, { backgroundColor: colors.surfaceSecondary }]}>
            <Mail size={17} color={colors.textPrimary} strokeWidth={1.8} />
          </View>
          <Text variant="label" color="textSecondary">
            MESSAGE
          </Text>
        </View>
        <View style={styles.field}>
          <Text variant="label" color="textSecondary">
            FROM
          </Text>
          <Text variant="monoSm">{payload.from}</Text>
        </View>
        <View style={styles.field}>
          <Text variant="label" color="textSecondary">
            SUBJECT
          </Text>
          <Text variant="bodySmallMedium">{payload.subject}</Text>
        </View>
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <Text variant="bodySmall" color="textSecondary">
          {payload.body}
        </Text>
      </Card>
    );
  }

  return (
    <Card tone="surface" padded style={styles.textCard} testID="challenge-payload">
      <Text variant="bodySmall" color="textSecondary">
        {payload.content}
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  textCard: { gap: 8 },
  emailCard: { gap: 10 },
  emailHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  field: { gap: 3 },
  divider: { height: StyleSheet.hairlineWidth, marginVertical: 2 },
  logs: { borderRadius: 12, borderWidth: 1, overflow: 'hidden' },
  logsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  logsBody: { padding: 14, gap: 6 },
  logLine: { lineHeight: 20 },
});
