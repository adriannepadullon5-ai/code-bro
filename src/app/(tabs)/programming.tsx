import { useNetworkState } from 'expo-network';
import { useRouter } from 'expo-router';
import { CodeXml } from 'lucide-react-native';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { useNavChrome } from '@/components/navigation/nav-chrome-context';
import {
  mergeVisitedIds,
  ProgrammingLanguageCard,
} from '@/components/programming/programming-ui';
import {
  ErrorState,
  LoadingState,
  Screen,
  ScreenHeader,
  Text,
} from '@/components/ui';
import { useProgrammingCatalog } from '@/hooks/use-learning';
import { readOffline, writeOffline } from '@/lib/offline-cache';
import { buildProgrammingOverview } from '@/lib/programming';
import { radii, sizes, spacing, useTheme } from '@/theme';

const CONTENT_MAX_WIDTH = 1120;

/**
 * The Programming tab is a guided language picker. Each language owns one
 * lesson and four problems; the problem list lives on that language's screen
 * after its lesson is complete.
 */
export default function ProgrammingScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const navChrome = useNavChrome();
  const network = useNetworkState();
  const catalog = useProgrammingCatalog();
  const [visitedIds, setVisitedIds] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    void readOffline<string[]>('programming-visited').then((ids) => {
      if (active && Array.isArray(ids)) setVisitedIds(ids);
    });
    return () => {
      active = false;
    };
  }, []);

  const markVisited = (id: string) => {
    setVisitedIds((current) => {
      const next = mergeVisitedIds(current, id);
      void writeOffline('programming-visited', next).catch(() => {});
      return next;
    });
  };

  const offline = network.isConnected === false;
  const overview = useMemo(
    () =>
      buildProgrammingOverview(
        catalog.data?.exercises ?? [],
        catalog.data?.lessons ?? [],
        visitedIds,
      ),
    [catalog.data, visitedIds],
  );

  const header = (
    <View style={styles.headerWrap}>
      <ScreenHeader
        title="Programming"
        left={
          navChrome ? undefined : (
            <View
              testID="programming-header-icon"
              accessible
              accessibilityRole="image"
              accessibilityLabel="Programming code lab"
              style={[
                styles.headerIcon,
                { backgroundColor: colors.surface, borderRadius: radii.md },
              ]}>
              <CodeXml size={sizes.icon} color={colors.brandPrimary} strokeWidth={1.8} />
            </View>
          )
        }
      />
    </View>
  );

  function renderState(content: ReactNode) {
    return (
      <Screen edges={['top', 'left', 'right']} wide>
        {header}
        <ScrollView contentContainerStyle={[styles.content, styles.stateContent]}>
          {content}
        </ScrollView>
      </Screen>
    );
  }

  if (catalog.isPending) {
    return renderState(<LoadingState message="Loading your code lab…" />);
  }

  if (catalog.isError || !catalog.data) {
    return renderState(
      <>
        {offline ? <OfflineNotice saved={false} /> : null}
        <ErrorState
          title="Couldn't load the code lab"
          description={
            offline
              ? 'You are offline and no saved code lab is available yet. Reconnect and try again.'
              : 'Check your connection and pull to refresh.'
          }
          onRetry={() => {
            void catalog.refetch();
          }}
        />
      </>,
    );
  }

  return (
    <Screen edges={['top', 'left', 'right']} wide>
      {header}
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="never"
        refreshControl={
          <RefreshControl
            refreshing={catalog.isRefetching}
            onRefresh={() => {
              void catalog.refetch();
            }}
          />
        }>
        {offline ? <OfflineNotice saved /> : null}

        <View style={styles.intro}>
          <Text variant="h1">Learn to code</Text>
          <Text variant="body" color="textSecondary">
            Pick a language. Finish its short lesson to unlock four hands-on problems. Answers are
            checked by safe patterns — no code you write is ever executed.
          </Text>
          <Text testID="programming-total" variant="captionMedium" color="brandPrimary">
            {`${overview.solved}/${overview.total} problems solved · ${overview.lessonsCompleted}/4 lessons complete`}
          </Text>
        </View>

        <View style={styles.languageList}>
          {overview.languages.map((entry, index) => (
            <ProgrammingLanguageCard
              key={entry.language}
              entry={entry}
              index={index}
              onPress={() => {
                if (entry.lesson) markVisited(entry.lesson.id);
                router.push(`/programming/${entry.language}`);
              }}
            />
          ))}
        </View>
      </ScrollView>
    </Screen>
  );
}

function OfflineNotice({ saved }: { saved: boolean }) {
  const { colors } = useTheme();
  return (
    <View
      testID="programming-offline"
      style={[styles.offline, { backgroundColor: colors.surfaceSecondary }]}>
      <Text variant="captionMedium" color="warning">
        {saved
          ? 'Offline — showing your last saved code lab'
          : 'Offline — connect to load your code lab'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  headerWrap: {
    width: '100%',
    maxWidth: CONTENT_MAX_WIDTH,
    alignSelf: 'center',
  },
  headerIcon: {
    width: sizes.iconButton,
    height: sizes.iconButton,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    width: '100%',
    maxWidth: CONTENT_MAX_WIDTH,
    alignSelf: 'center',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
    paddingBottom: spacing['3xl'],
    gap: spacing.lg,
  },
  stateContent: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  intro: { gap: spacing.sm },
  languageList: { gap: spacing.md },
  offline: {
    padding: spacing.sm,
    borderRadius: radii.md,
    alignItems: 'center',
  },
});
