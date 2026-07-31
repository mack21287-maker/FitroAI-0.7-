import { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, spacing, radii, type, fonts, shadows, APP_NAME } from '@/src/theme';
import { Ionicons } from '@expo/vector-icons';
import {
  WeeklyChart,
  formatDuration,
} from '@/src/components/progress/WeeklyChart';
import { api } from '@/src/api';

/**
 * Auth-free preview of the Progress screen for QA. Shows the Weekly
 * Performance chart + Study Hours card for two scenarios side by side:
 *   - a low-activity user (a couple of minutes today)
 *   - a zero-activity user (no interaction at all)
 *
 * Pulls live data from the backend if the preview_low / preview_zero user_ids
 * are provided via query, otherwise falls back to deterministic mock data
 * matching the intended visual states.
 */
export default function ProgressPreview() {
  const { width } = useWindowDimensions();
  const isWide = width >= 900;
  const [low, setLow] = useState<any>(null);
  const [zero, setZero] = useState<any>(null);

  // Try to fetch live data for the two known demo users. If they don't exist,
  // fall back to hardcoded shapes so this preview is always renderable.
  useEffect(() => {
    (async () => {
      try {
        const params = new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '');
        const lowUid = params.get('low') || 'preview-low-static';
        const zeroUid = params.get('zero') || 'preview-zero-static';
        try {
          const l = await api.progressSummary(lowUid);
          if (l && l.total_hours_this_week > 0) setLow(l);
        } catch {}
        try {
          const z = await api.progressSummary(zeroUid);
          if (z) setZero(z);
        } catch {}
      } catch {}
    })();
  }, []);

  // Today's index (Mon=0..Sun=6) for realistic highlighting.
  const jsDay = new Date().getDay();
  const todayIndex = (jsDay + 6) % 7;

  // Deterministic mock fallbacks. Values chosen to demonstrate:
  //   low  = 2m today (0.033h) + 15m on Wednesday (0.25h)
  //   zero = every day empty
  const lowHours: number[] = low?.weekly_hours ?? (() => {
    const arr = [0, 0, 0, 0, 0, 0, 0];
    arr[todayIndex] = 0.033;                 // ~2 minutes today
    arr[(todayIndex + 5) % 7] = 0.25;        // 15 minutes on another day
    return arr;
  })();
  const lowTotal = low?.total_hours_this_week ?? lowHours.reduce((a, b) => a + b, 0);
  const lowStreak = low?.streak_days ?? 1;

  const zeroHours: number[] = zero?.weekly_hours ?? [0, 0, 0, 0, 0, 0, 0];
  const zeroTotal = zero?.total_hours_this_week ?? 0;
  const zeroStreak = zero?.streak_days ?? 0;

  return (
    <SafeAreaView style={styles.safe} edges={['top']} testID="progress-preview">
      <ScrollView contentContainerStyle={[styles.body, isWide && styles.bodyWide]}>
        <Text style={styles.brand}>{APP_NAME}</Text>
        <Text style={styles.title}>Progress preview</Text>
        <Text style={styles.subtitle}>
          Side-by-side comparison of the two low-signal states the chart must
          handle correctly.
        </Text>

        <View style={[styles.grid, isWide && styles.gridWide]}>
          {/* Scenario 1 — Low activity (couple of minutes today) */}
          <View style={styles.scenario} testID="preview-low">
            <View style={styles.scenarioHead}>
              <Text style={styles.scenarioTag}>SCENARIO A</Text>
              <Text style={styles.scenarioTitle}>Low activity — a couple minutes today</Text>
            </View>

            <View style={[styles.duoRow]}>
              <View style={[styles.duoCard, shadows.card]}>
                <View style={styles.duoHead}>
                  <Ionicons name="flame" size={16} color={colors.accent} />
                  <Text style={styles.duoLabel}>Streak</Text>
                </View>
                <Text style={styles.duoValue}>{lowStreak}</Text>
                <Text style={styles.duoHint}>
                  {lowStreak === 1 ? 'day — keep it going tomorrow' : 'days in a row'}
                </Text>
              </View>
              <View style={[styles.duoCard, styles.duoCardFilled, shadows.card]} testID="preview-low-study-hours">
                <View style={styles.duoHead}>
                  <Ionicons name="timer-outline" size={16} color={colors.onInverse} />
                  <Text style={[styles.duoLabel, { color: colors.onInverse }]}>Study Hours</Text>
                </View>
                <Text style={[styles.duoValue, { color: colors.onInverse }]}>
                  {formatDuration(lowTotal)}
                </Text>
                <Text style={[styles.duoHint, { color: '#F1DFD3' }]}>this week</Text>
              </View>
            </View>

            <View style={[styles.wideCard, shadows.card]} testID="preview-low-weekly">
              <View style={styles.weeklyHeader}>
                <View>
                  <Text style={styles.weeklyTitle}>Weekly Performance</Text>
                  <Text style={styles.weeklySub}>Time per day</Text>
                </View>
                <Text style={styles.weeklyTotal} testID="preview-low-total">
                  +{formatDuration(lowTotal)} this week
                </Text>
              </View>
              <WeeklyChart hours={lowHours} todayIndex={todayIndex} />
            </View>
          </View>

          {/* Scenario 2 — Zero activity (nothing at all) */}
          <View style={styles.scenario} testID="preview-zero">
            <View style={styles.scenarioHead}>
              <Text style={styles.scenarioTag}>SCENARIO B</Text>
              <Text style={styles.scenarioTitle}>Zero activity — no interaction yet</Text>
            </View>

            <View style={[styles.duoRow]}>
              <View style={[styles.duoCard, shadows.card]}>
                <View style={styles.duoHead}>
                  <Ionicons name="flame" size={16} color={colors.accent} />
                  <Text style={styles.duoLabel}>Streak</Text>
                </View>
                <Text style={styles.duoValue}>{zeroStreak}</Text>
                <Text style={styles.duoHint}>Start today to begin your streak</Text>
              </View>
              <View style={[styles.duoCard, styles.duoCardFilled, shadows.card]} testID="preview-zero-study-hours">
                <View style={styles.duoHead}>
                  <Ionicons name="timer-outline" size={16} color={colors.onInverse} />
                  <Text style={[styles.duoLabel, { color: colors.onInverse }]}>Study Hours</Text>
                </View>
                <Text style={[styles.duoValue, { color: colors.onInverse }]}>
                  {formatDuration(zeroTotal)}
                </Text>
                <Text style={[styles.duoHint, { color: '#F1DFD3' }]}>this week</Text>
              </View>
            </View>

            <View style={[styles.wideCard, shadows.card]} testID="preview-zero-weekly">
              <View style={styles.weeklyHeader}>
                <View>
                  <Text style={styles.weeklyTitle}>Weekly Performance</Text>
                  <Text style={styles.weeklySub}>Time per day</Text>
                </View>
                <Text style={styles.weeklyTotal} testID="preview-zero-total">
                  +{formatDuration(zeroTotal)} this week
                </Text>
              </View>
              <WeeklyChart hours={zeroHours} todayIndex={todayIndex} />
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  body: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xxxxl },
  bodyWide: { maxWidth: 1200, alignSelf: 'center', width: '100%', paddingHorizontal: spacing.xxxl },
  brand: {
    fontFamily: fonts.serifSemi, fontSize: 22, color: colors.text,
    letterSpacing: -0.5, paddingTop: spacing.sm,
  },
  title: {
    fontFamily: fonts.serifSemi, fontSize: 30, color: colors.text,
    letterSpacing: -0.6, marginTop: spacing.xl,
  },
  subtitle: {
    fontFamily: fonts.sans, fontSize: type.bodySm, color: colors.textSecondary,
    marginTop: 4, marginBottom: spacing.xl, maxWidth: 640,
  },

  grid: { flexDirection: 'column', gap: spacing.xl },
  gridWide: { flexDirection: 'row', gap: spacing.xl, alignItems: 'flex-start' },
  scenario: { flex: 1, gap: spacing.md },
  scenarioHead: { marginBottom: 4 },
  scenarioTag: {
    fontFamily: fonts.sansSemi, fontSize: 10, color: colors.accent,
    letterSpacing: 1.2, textTransform: 'uppercase',
  },
  scenarioTitle: {
    fontFamily: fonts.serifSemi, fontSize: type.h3, color: colors.text,
    letterSpacing: -0.3, marginTop: 2,
  },

  duoRow: { flexDirection: 'row', gap: spacing.md },
  duoCard: {
    flex: 1, backgroundColor: colors.bgElevated, borderRadius: radii.card,
    padding: spacing.xl, gap: 6,
  },
  duoCardFilled: { backgroundColor: colors.accent },
  duoHead: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: spacing.sm },
  duoLabel: { fontFamily: fonts.sansMedium, fontSize: type.bodySm, color: colors.textSecondary },
  duoValue: { fontFamily: fonts.serifSemi, fontSize: 40, color: colors.text, letterSpacing: -0.8 },
  duoHint: { fontFamily: fonts.sans, fontSize: type.caption, color: colors.textSecondary, marginTop: 2 },

  wideCard: {
    backgroundColor: colors.bgElevated, borderRadius: radii.card,
    padding: spacing.xl,
  },
  weeklyHeader: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'flex-start', marginBottom: spacing.lg,
  },
  weeklyTitle: {
    fontFamily: fonts.serifSemi, fontSize: type.h3, color: colors.text, letterSpacing: -0.3,
  },
  weeklySub: {
    fontFamily: fonts.sans, fontSize: type.caption, color: colors.textSecondary, marginTop: 2,
  },
  weeklyTotal: {
    fontFamily: fonts.sansSemi, fontSize: type.bodySm, color: colors.accent,
  },
});
