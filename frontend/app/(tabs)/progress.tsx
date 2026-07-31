import { useCallback, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, RefreshControl, useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, radii, type, fonts, shadows, APP_NAME } from '@/src/theme';
import { api } from '@/src/api';
import { getUserId } from '@/src/user';
import { WeeklyChart, formatDuration } from '@/src/components/progress/WeeklyChart';

type Summary = {
  streak_days: number;
  weekly_hours: number[];         // Mon..Sun (index 0 = Monday), hours (float)
  total_hours_this_week: number;
  today_active: boolean;
};

export default function Progress() {
  const { width } = useWindowDimensions();
  const isWide = width >= 900;
  const [summary, setSummary] = useState<Summary | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    const u = await getUserId();
    const s = await api.progressSummary(u);
    setSummary(s);
  };
  useFocusEffect(useCallback(() => { load(); }, []));

  const streak = summary?.streak_days ?? 0;
  const totalHours = summary?.total_hours_this_week ?? 0;
  const weeklyHours = summary?.weekly_hours ?? [0, 0, 0, 0, 0, 0, 0];
  // JS getDay() returns 0=Sun..6=Sat. Convert to Mon=0..Sun=6 to match backend.
  const jsDay = new Date().getDay();
  const todayIndex = (jsDay + 6) % 7;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={[styles.body, isWide && styles.bodyWide]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }}
            tintColor={colors.accent}
          />
        }
      >
        <Text style={styles.brand}>{APP_NAME}</Text>
        <Text style={styles.title}>Your Progress</Text>

        {/* Row 1 — Streak (plain) + Study Hours (filled accent) */}
        <View style={[styles.duoRow, isWide && { gap: spacing.xxl }]}>
          <View style={[styles.duoCard, shadows.card]} testID="progress-streak">
            <View style={styles.duoHead}>
              <Ionicons name="flame" size={16} color={colors.accent} />
              <Text style={styles.duoLabel}>Streak</Text>
            </View>
            <Text style={styles.duoValue}>{streak}</Text>
            <Text style={styles.duoHint}>
              {streak === 0
                ? 'Start today to begin your streak'
                : streak === 1
                ? 'day — keep it going tomorrow'
                : 'days in a row'}
            </Text>
          </View>

          <View style={[styles.duoCard, styles.duoCardFilled, shadows.card]} testID="progress-study-hours">
            <View style={styles.duoHead}>
              <Ionicons name="timer-outline" size={16} color={colors.onInverse} />
              <Text style={[styles.duoLabel, { color: colors.onInverse }]}>Study Hours</Text>
            </View>
            <Text style={[styles.duoValue, { color: colors.onInverse }]}>
              {formatDuration(totalHours)}
            </Text>
            <Text style={[styles.duoHint, { color: '#F1DFD3' }]}>this week</Text>
          </View>
        </View>

        {/* Row 2 — Weekly Performance bar chart driven by real study seconds */}
        <View style={[styles.wideCard, shadows.card]} testID="progress-weekly">
          <View style={styles.weeklyHeader}>
            <View>
              <Text style={styles.weeklyTitle}>Weekly Performance</Text>
              <Text style={styles.weeklySub}>Time per day</Text>
            </View>
            <Text style={styles.weeklyTotal}>
              +{formatDuration(totalHours)} this week
            </Text>
          </View>
          <WeeklyChart hours={weeklyHours} todayIndex={todayIndex} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  body: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xxxxl },
  bodyWide: { maxWidth: 1100, alignSelf: 'center', width: '100%', paddingHorizontal: spacing.xxxl },
  brand: {
    fontFamily: fonts.serifSemi, fontSize: 22, color: colors.text,
    letterSpacing: -0.5, paddingTop: spacing.sm,
  },
  title: {
    fontFamily: fonts.serifSemi, fontSize: 34, color: colors.text,
    letterSpacing: -0.8, marginTop: spacing.xl, marginBottom: spacing.xl,
  },

  duoRow: { flexDirection: 'row', gap: spacing.md, marginBottom: spacing.md },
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
    padding: spacing.xl, marginBottom: spacing.md,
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
