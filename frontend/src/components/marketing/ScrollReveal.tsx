import { useEffect, useRef, useState } from 'react';
import { View, Animated, Easing, useWindowDimensions, LayoutChangeEvent, Platform } from 'react-native';

type Context = {
  scrollY: Animated.Value;
  windowHeight: number;
};

// Simple singleton — the landing page hosts a single scroll container so a module-level
// value keeps things straightforward without prop drilling.
const shared: Context = {
  scrollY: new Animated.Value(0),
  windowHeight: typeof window !== 'undefined' ? window.innerHeight : 900,
};

export function useScrollRevealContext() {
  return shared;
}

export function setScrollRevealWindow(height: number) {
  shared.windowHeight = height;
}

/**
 * Section wrapper that fades in + slides up as it enters the viewport.
 * Physics-based easing, one-time reveal.
 */
export function ScrollReveal({
  children,
  offset = 60,
  duration = 800,
  delay = 0,
  parallax = 0,
  style,
  testID,
}: {
  children: React.ReactNode;
  /** How far below the viewport bottom the section starts revealing */
  offset?: number;
  duration?: number;
  delay?: number;
  /** parallax factor (0 = none, ~0.15 = slight background drift) */
  parallax?: number;
  style?: any;
  testID?: string;
}) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(28)).current;
  const [revealed, setRevealed] = useState(false);
  const layoutY = useRef(0);
  const listenerId = useRef<string | null>(null);
  const { height: winH } = useWindowDimensions();

  useEffect(() => {
    if (!shared.scrollY) return;
    const check = (scrollY: number) => {
      const triggerAt = layoutY.current - (winH || shared.windowHeight) + offset;
      if (scrollY >= triggerAt && !revealed) {
        setRevealed(true);
      }
    };
    listenerId.current = shared.scrollY.addListener(({ value }) => check(value));
    // Check once on mount too (in case the section is already visible on page load)
    check((shared.scrollY as any).__getValue ? (shared.scrollY as any).__getValue() : 0);
    return () => {
      if (listenerId.current) shared.scrollY.removeListener(listenerId.current);
    };
  }, [offset, winH, revealed]);

  useEffect(() => {
    if (revealed) {
      Animated.parallel([
        Animated.timing(opacity, { toValue: 1, duration, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        Animated.timing(translateY, { toValue: 0, duration, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      ]).start();
    }
  }, [revealed, duration, delay, opacity, translateY]);

  const onLayout = (e: LayoutChangeEvent) => {
    // On web, e.nativeEvent.layout.y is relative to the scroll container which is what we want
    layoutY.current = e.nativeEvent.layout.y;
  };

  // Optional parallax: shift by scrollY * parallax
  const parallaxY = parallax
    ? shared.scrollY.interpolate({
        inputRange: [0, 2000],
        outputRange: [0, -2000 * parallax],
      })
    : 0;

  return (
    <Animated.View
      onLayout={onLayout}
      testID={testID}
      style={[
        style,
        {
          opacity,
          transform: [
            { translateY: parallax ? Animated.add(translateY, parallaxY as any) : translateY },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

/** Wrap the landing page ScrollView with this to feed scroll position into the shared context. */
export function ScrollRevealHost({ children, style, contentContainerStyle }: any) {
  const onScroll = Animated.event(
    [{ nativeEvent: { contentOffset: { y: shared.scrollY } } }],
    { useNativeDriver: false }
  );
  return (
    <Animated.ScrollView
      style={style}
      contentContainerStyle={contentContainerStyle}
      onScroll={onScroll}
      scrollEventThrottle={16}
      showsVerticalScrollIndicator={false}
    >
      {children}
    </Animated.ScrollView>
  );
}
