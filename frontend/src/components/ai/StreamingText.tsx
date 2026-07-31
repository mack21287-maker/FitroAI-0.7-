import { useEffect, useState, useRef } from 'react';
import { View, Text, StyleSheet, Animated, Easing, TextStyle } from 'react-native';
import { colors, fonts } from '@/src/theme';

// Heuristics for auto-detecting high-yield medical terms
// - All-caps acronyms of 2-6 letters (RAAS, ADH, LVEDV, CO2, etc.)
// - Multi-word capitalized proper nouns (Frank-Starling, Henderson-Hasselbalch)
// - Common medical suffixes
const ACRONYM_RE = /\b([A-Z]{2,6}[0-9]?[A-Z]?)\b/g;
const HYPHENATED_PROPER_RE = /\b([A-Z][a-z]+-[A-Z][a-z]+(?:-[A-Z][a-z]+)?)\b/g;
const MED_SUFFIX_RE = /\b([A-Za-z]{4,}(?:ase|itis|emia|osis|otic|pnea|uria|penia|philia|megaly|ectomy|plegia|algia|opathy|dynia|trophy|lysis|gram|graphy|scopy))\b/gi;
const ARROW_RE = /(→|->)/g;

type Segment = { text: string; highlight?: boolean };

function segmentText(input: string): Segment[] {
  if (!input) return [];
  // Collect all match ranges
  const ranges: Array<{ start: number; end: number }> = [];
  const push = (m: RegExpExecArray) => {
    // Only skip if we've already covered this range
    const s = m.index;
    const e = m.index + m[0].length;
    if (!ranges.some((r) => r.start <= s && r.end >= e)) {
      ranges.push({ start: s, end: e });
    }
  };
  let m: RegExpExecArray | null;
  const re1 = new RegExp(ACRONYM_RE.source, 'g');
  while ((m = re1.exec(input))) push(m);
  const re2 = new RegExp(HYPHENATED_PROPER_RE.source, 'g');
  while ((m = re2.exec(input))) push(m);
  const re3 = new RegExp(MED_SUFFIX_RE.source, 'gi');
  while ((m = re3.exec(input))) push(m);
  ranges.sort((a, b) => a.start - b.start);
  // Merge overlaps
  const merged: typeof ranges = [];
  for (const r of ranges) {
    const last = merged[merged.length - 1];
    if (last && r.start <= last.end) last.end = Math.max(last.end, r.end);
    else merged.push({ ...r });
  }
  // Build segments
  const segs: Segment[] = [];
  let cursor = 0;
  for (const r of merged) {
    if (r.start > cursor) segs.push({ text: input.slice(cursor, r.start) });
    segs.push({ text: input.slice(r.start, r.end), highlight: true });
    cursor = r.end;
  }
  if (cursor < input.length) segs.push({ text: input.slice(cursor) });
  return segs;
}

/** Renders text with medical terms underlined in terracotta. */
export function HighlightedText({
  text,
  style,
  testID,
}: {
  text: string;
  style?: TextStyle;
  testID?: string;
}) {
  const segs = segmentText(text);
  return (
    <Text style={style} testID={testID}>
      {segs.map((s, i) =>
        s.highlight ? (
          <Text key={i} style={hStyles.hl}>{s.text}</Text>
        ) : (
          <Text key={i}>{s.text}</Text>
        )
      )}
    </Text>
  );
}

const hStyles = StyleSheet.create({
  hl: {
    color: colors.text,
    textDecorationLine: 'underline',
    textDecorationColor: colors.accent,
    textDecorationStyle: 'solid',
    fontFamily: fonts.sansSemi,
  } as any,
});

/**
 * Streaming text reveal.
 * - Chunks text word by word
 * - Terracotta blinking cursor while streaming
 * - Terms already styled with terracotta underline as they appear
 */
export function StreamingText({
  text,
  style,
  wordsPerSecond = 55,
  delayMs = 0,
  onDone,
  paused = false,
  testID,
}: {
  text: string;
  style?: TextStyle;
  wordsPerSecond?: number;
  delayMs?: number;
  onDone?: () => void;
  paused?: boolean;
  testID?: string;
}) {
  const words = text ? text.split(/(\s+)/) : []; // keep whitespace
  const [count, setCount] = useState(0);
  const [done, setDone] = useState(false);
  const cursorOpacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    setCount(0);
    setDone(false);
  }, [text]);

  useEffect(() => {
    if (paused || done || !text) return;
    if (count >= words.length) {
      setDone(true);
      onDone?.();
      return;
    }
    const perWordMs = 1000 / wordsPerSecond;
    const isFirst = count === 0;
    const t = setTimeout(() => setCount((c) => c + 1), isFirst ? delayMs : perWordMs);
    return () => clearTimeout(t);
  }, [count, paused, done, text, words.length, wordsPerSecond, delayMs, onDone]);

  useEffect(() => {
    if (done) {
      Animated.timing(cursorOpacity, { toValue: 0, duration: 400, useNativeDriver: true }).start();
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(cursorOpacity, { toValue: 0.1, duration: 500, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(cursorOpacity, { toValue: 1, duration: 500, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [done, cursorOpacity]);

  const revealed = words.slice(0, count).join('');
  const segs = segmentText(revealed);

  return (
    <View testID={testID} style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
      <Text style={style}>
        {segs.map((s, i) =>
          s.highlight ? (
            <Text key={i} style={hStyles.hl}>{s.text}</Text>
          ) : (
            <Text key={i}>{s.text}</Text>
          )
        )}
        {!done && (
          <Animated.Text style={[style, { opacity: cursorOpacity, color: colors.accent }]}>
            {'▍'}
          </Animated.Text>
        )}
      </Text>
    </View>
  );
}

const THINKING_MESSAGES = [
  'Finding the clearest way to explain this…',
  'Breaking this down simply…',
  'Checking the analogy holds up…',
  'Mapping the mechanism to everyday terms…',
  'Grounding this in first principles…',
];

/** Premium thinking indicator with pulsing dots and rotating messages. */
export function ThinkingIndicator({ testID }: { testID?: string }) {
  const [msgIdx, setMsgIdx] = useState(0);
  const dotAnims = useRef([new Animated.Value(0.3), new Animated.Value(0.3), new Animated.Value(0.3)]).current;
  const msgOpacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const loops = dotAnims.map((a, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 180),
          Animated.timing(a, { toValue: 1, duration: 500, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
          Animated.timing(a, { toValue: 0.3, duration: 500, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        ])
      )
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [dotAnims]);

  useEffect(() => {
    const iv = setInterval(() => {
      Animated.timing(msgOpacity, { toValue: 0, duration: 300, useNativeDriver: true }).start(() => {
        setMsgIdx((i) => (i + 1) % THINKING_MESSAGES.length);
        Animated.timing(msgOpacity, { toValue: 1, duration: 400, useNativeDriver: true }).start();
      });
    }, 2200);
    return () => clearInterval(iv);
  }, [msgOpacity]);

  return (
    <View testID={testID} style={tiStyles.wrap}>
      <View style={tiStyles.dots}>
        {dotAnims.map((a, i) => (
          <Animated.View key={i} style={[tiStyles.dot, { opacity: a }]} />
        ))}
      </View>
      <Animated.Text style={[tiStyles.msg, { opacity: msgOpacity }]}>
        {THINKING_MESSAGES[msgIdx]}
      </Animated.Text>
    </View>
  );
}

const tiStyles = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  dots: { flexDirection: 'row', gap: 5 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.accent },
  msg: { fontFamily: fonts.sansMedium, fontSize: 14, color: colors.textSecondary, letterSpacing: -0.1 },
});

/**
 * Section-reveal wrapper. Fades + slides up when `visible` becomes true.
 */
export function RevealSection({
  visible,
  children,
  delay = 0,
  style,
  testID,
}: {
  visible: boolean;
  children: React.ReactNode;
  delay?: number;
  style?: any;
  testID?: string;
}) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translate = useRef(new Animated.Value(18)).current;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.timing(opacity, { toValue: 1, duration: 550, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        Animated.timing(translate, { toValue: 0, duration: 550, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      ]).start();
    }
  }, [visible, delay, opacity, translate]);

  if (!visible) return null;
  return (
    <Animated.View testID={testID} style={[style, { opacity, transform: [{ translateY: translate }] }]}>
      {children}
    </Animated.View>
  );
}
