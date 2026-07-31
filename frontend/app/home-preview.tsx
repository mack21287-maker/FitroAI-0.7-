import { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, spacing, type, fonts } from '@/src/theme';
import { HomeContent, type HomeData } from '@/src/components/home/HomeContent';
import { api } from '@/src/api';

/**
 * Auth-free preview of the Home screen. Renders two side-by-side stacks:
 *   A) A brand-new user (empty recent-topics, 0-day streak, 0 study hours)
 *   B) A returning user with real backend history
 *
 * Both use the exact same HomeContent component that ships to the real
 * /(tabs) route — so what you see here is exactly what the signed-in user
 * will see for their own data shape.
 *
 * Query params override the demo user_ids:
 *   ?new=<uid>&returning=<uid>
 */
export default function HomePreview() {
  const { width } = useWindowDimensions();
  const isWide = width >= 900;
  const [newUserData, setNewUserData] = useState<HomeData | null>(null);
  const [returningData, setReturningData] = useState<HomeData | null>(null);

  useEffect(() => {
    (async () => {
      const params = new URLSearchParams(
        typeof window !== 'undefined' ? window.location.search : '',
      );
      const newUid = params.get('new') || 'preview-home-newuser';
      const returningUid = params.get('returning') || 'preview-home-returning';
      try {
        const n = await api.home(newUid);
        setNewUserData(n);
      } catch {
        setNewUserData({
          streak_days: 0,
          total_hours_this_week: 0,
          today_active: false,
          recent_topics: [],
        });
      }
      try {
        const r = await api.home(returningUid);
        setReturningData(r);
      } catch {
        setReturningData(null);
      }
    })();
  }, []);

  return (
    <SafeAreaView style={styles.safe} edges={['top']} testID="home-preview">
      <ScrollView contentContainerStyle={styles.body}>
        <Text style={styles.brand}>Fitro</Text>
        <Text style={styles.title}>Home preview</Text>
        <Text style={styles.subtitle}>
          Two states of the same Home component: a brand-new user (no history)
          and a returning user with real recent topics + streak + weekly hours.
        </Text>

        <View style={[styles.grid, isWide && styles.gridWide]}>
          <View style={styles.pane}>
            <View style={styles.paneHead}>
              <Text style={styles.paneTag}>SCENARIO A</Text>
              <Text style={styles.paneTitle}>Brand-new user</Text>
              <Text style={styles.paneMeta}>
                0-day streak · 0 study hours · empty history
              </Text>
            </View>
            <View style={styles.paneBody}>
              <HomeContent
                data={newUserData}
                displayName={null}
                testIDSuffix="new"
              />
            </View>
          </View>

          <View style={styles.pane}>
            <View style={styles.paneHead}>
              <Text style={styles.paneTag}>SCENARIO B</Text>
              <Text style={styles.paneTitle}>Returning user</Text>
              <Text style={styles.paneMeta}>
                real backend history, recent topics, weekly hours
              </Text>
            </View>
            <View style={styles.paneBody}>
              <HomeContent
                data={returningData}
                displayName="Alex Rivera"
                testIDSuffix="returning"
              />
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
    marginTop: 4, marginBottom: spacing.xl, maxWidth: 720,
  },

  grid: { flexDirection: 'column', gap: spacing.xxl },
  gridWide: { flexDirection: 'row', gap: spacing.xxl, alignItems: 'flex-start' },
  pane: { flex: 1, gap: spacing.md },
  paneHead: { paddingHorizontal: spacing.md },
  paneTag: {
    fontFamily: fonts.sansSemi, fontSize: 10, color: colors.accent,
    letterSpacing: 1.2, textTransform: 'uppercase',
  },
  paneTitle: {
    fontFamily: fonts.serifSemi, fontSize: type.h3, color: colors.text,
    letterSpacing: -0.3, marginTop: 2,
  },
  paneMeta: {
    fontFamily: fonts.sans, fontSize: type.caption, color: colors.textSecondary,
    marginTop: 2,
  },
  paneBody: {
    borderWidth: 1, borderColor: colors.border, borderRadius: 20,
    overflow: 'hidden', backgroundColor: colors.bg,
    minHeight: 700,
  },
});
