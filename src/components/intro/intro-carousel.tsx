import { ArrowRight, type LucideIcon } from 'lucide-react-native';
import { type ElementRef, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

import { Button, Card, Text } from '@/components/ui';
import { useTheme } from '@/theme';

import { useScreenAmbientMotion } from '../motion/use-screen-ambient-motion';

export type IntroCard = {
  key: string;
  icon: LucideIcon;
  title: string;
  body: string;
};

export type IntroCarouselProps = {
  cards: IntroCard[];
  finishLabel?: string;
  onFinish?: () => void;
};

/**
 * Swipeable intro with an always-available Next button and tappable page
 * indicators, so it is usable without a swipe gesture or with a screen reader.
 */
export function IntroCarousel({ cards, finishLabel = 'Done', onFinish }: IntroCarouselProps) {
  const { colors, radii, sizes } = useTheme();
  const { reduceMotion } = useScreenAmbientMotion();
  const { width: windowWidth } = useWindowDimensions();
  const [width, setWidth] = useState(Math.max(200, Math.min(windowWidth, 480) - sizes.screenPadding * 2));
  const [page, setPage] = useState(0);
  const scrollRef = useRef<ElementRef<typeof ScrollView>>(null);
  const count = cards.length;
  const isLast = page >= count - 1;

  const goTo = (index: number) => {
    const next = Math.min(count - 1, Math.max(0, index));
    scrollRef.current?.scrollTo({ x: next * width, animated: !reduceMotion });
    setPage(next);
  };

  const onMomentumScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const index = Math.round(event.nativeEvent.contentOffset.x / Math.max(width, 1));
    setPage(Math.min(count - 1, Math.max(0, index)));
  };

  const onLayout = (event: LayoutChangeEvent) => {
    setWidth(Math.max(200, event.nativeEvent.layout.width));
  };

  const handleNext = () => {
    if (isLast) {
      onFinish?.();
    } else {
      goTo(page + 1);
    }
  };

  return (
    <View testID="intro-carousel" style={styles.root} onLayout={onLayout}>
      <Text variant="caption" color="textSecondary" accessibilityLiveRegion="polite">
        {`Step ${page + 1} of ${count}`}
      </Text>

      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onMomentumScrollEnd={onMomentumScrollEnd}
        accessibilityLabel="Introduction slides">
        {cards.map((card, index) => {
          const Icon = card.icon;
          return (
            <View
              key={card.key}
              testID={`intro-card-${index}`}
              accessible
              accessibilityRole="text"
              accessibilityLabel={`Step ${index + 1} of ${count}: ${card.title}. ${card.body}`}
              style={[styles.slide, { width }]}>
              <Card tone="secondary" style={styles.card}>
                <View
                  style={[
                    styles.iconWrap,
                    {
                      borderRadius: radii.lg,
                      backgroundColor: colors.brandPrimarySoft,
                    },
                  ]}>
                  <Icon size={26} color={colors.brandPrimary} strokeWidth={2} />
                </View>
                <Text variant="subtitle">{card.title}</Text>
                <Text variant="bodySmall" color="textSecondary">
                  {card.body}
                </Text>
              </Card>
            </View>
          );
        })}
      </ScrollView>

      <View style={styles.controls}>
        <View style={styles.indicators} accessibilityLabel="Intro step indicators">
          {cards.map((card, index) => (
            <Pressable
              key={card.key}
              testID={`intro-page-${index}`}
              accessibilityRole="button"
              accessibilityLabel={`Go to step ${index + 1} of ${count}: ${card.title}`}
              accessibilityState={{ selected: index === page }}
              onPress={() => goTo(index)}
              hitSlop={8}
              style={styles.indicatorHit}>
              <View
                style={[
                  styles.indicator,
                  {
                    backgroundColor: index === page ? colors.brandPrimary : colors.borderStrong,
                  },
                ]}
              />
            </Pressable>
          ))}
        </View>

        <Button
          title={isLast ? finishLabel : 'Next'}
          onPress={handleNext}
          accessibilityHint="Swipe the card, or tap a page indicator to choose a step."
          testID="intro-next"
          style={styles.nextButton}
          icon={<ArrowRight size={18} color={colors.onPrimary} strokeWidth={2} />}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: 12,
  },
  slide: {
    paddingRight: 2,
  },
  card: {
    gap: 10,
    minHeight: 156,
    justifyContent: 'center',
  },
  iconWrap: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  controls: {
    gap: 10,
  },
  indicators: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 2,
  },
  indicatorHit: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  indicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  nextButton: {
    alignSelf: 'stretch',
  },
});
