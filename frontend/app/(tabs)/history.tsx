import { useCallback, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Pressable, RefreshControl,
  useWindowDimensions, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, radii, type, fonts, shadows, APP_NAME } from '@/src/theme';
import { getFullHistory, getUserPlan, type HomeRecentTopic, type EffectivePlan } from '@/src/lib/progressStore';

/** Same specialty->icon map used on the Home "Continue where you left off"
 * cards so the History rows feel like they belong to the same design system. */
type IconName = React.ComponentProps<typeof Ionicons>['name'];
function iconForSpecialty(s: string): IconName {
  const k = (s || '').toLowerCase();
  if (k.includes('cardio')) return 'heart-outline';
  if (k.includes('endo')) return 'flask-outline';
  if (k.includes('neuro')) return 'sparkles-outline';
  if (k.includes('nephr') || k.includes('renal')) return 'water-outline';
  if (k.includes('pharma')) return 'medkit-outline';
  if (k.includes('patho')) return 'bug-outline';
  if (k.includes('micro')) return 'flask-outline';
  if (k.includes('anatomy')) return 'body-outline';
  if (k.includes('bio')) return 'leaf-outline';
  return 'book-outline';
}

/** Human-friendly "N units ago" without pulling in an extra date library. */
function timeAgo(iso?: string | null): string {
  if (!iso) return 'Just now';
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return 'Just now';
  const seconds = Math.max(0, Math.floor((Date.now() - then) / 1000));
  if (seconds < 45) return 'Just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} day${days === 1 ? '' : 's'} ago`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${weeks} week${weeks === 1 ? '' : 's'} ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months} month${months === 1 ? '' : 's'} ago`;
  const years = Math.floor(days / 365);
  return `${years} year${years === 1 ? '' : 's'} ago`;
}

const PRO_HISTORY_LIMIT = 5;

export default function History() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isWide = width >= 900;
  const [items, setItems] = useState<HomeRecentTopic[]>([]);
  const [plan, setPlan] = useState<EffectivePlan>('pro');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    try {
      const [rows, p] = await Promise.all([getFullHistory(200), getUserPlan()]);
      setItems(rows);
      setPlan(p);
    } catch {
      setItems([]);
      setPlan('pro');
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      load();
    }, []),
  );

  /** Re-ask the same concept in the AI Tutor. Full-conversation restore
   * isn't possible right now because we intentionally never stored the
   * per-session transcript alongside topic_interactions — re-asking is
   * the acceptable fallback per product spec. */
  const openEntry = (t: HomeRecentTopic) => {
    router.push({ pathname: '/(tabs)/tutor', params: { prompt: t.name } });
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']} testID="history-screen">
      <ScrollView
        contentContainerStyle={[styles.body, isWide && styles.bodyWide]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await load();
              setRefreshing(false);
            }}
            tintColor={colors.accent}
          />
        }
      >
        <View style={styles.topBar}>
          <Text style={styles.brand}>{APP_NAME}</Text>
        </View>
        <Text style={styles.title} testID="history-title">History</Text>
        <Text style={styles.subtitle}>
          Every concept you&apos;ve asked the AI Tutor, most recent first.
        </Text>

        {loading ? (
          <View style={styles.loading} testID="history-loading">
            <ActivityIndicator color={colors.accent} />
          </View>
        ) : items.length === 0 ? (
          <View style={[styles.emptyCard, shadows.card]} testID="history-empty">
            <View style={styles.emptyIcon}>
              <Ionicons name="sparkles-outline" size={26} color={colors.accent} />
            </View>
            <Text style={styles.emptyTitle}>Nothing here yet</Text>
            <Text style={styles.emptySub}>
              Ask the AI Tutor about any concept — your questions will show up here
              so you can revisit them anytime.
            </Text>
            <Pressable
              testID="history-empty-cta"
              style={styles.emptyCta}
              onPress={() => router.push('/(tabs)/tutor')}
            >
              <Text style={styles.emptyCtaText}>Ask the AI Tutor</Text>
              <Ionicons name="arrow-forward" size={16} color={colors.onInverse} />
            </Pressable>
          </View>
        ) : (
          <View style={styles.list} testID="history-list">
            {(plan === 'pro_max' ? items : items.slice(0, PRO_HISTORY_LIMIT)).map((t) => {
              const iconName = iconForSpecialty(t.specialty);
              const specialtyLabel = (t.specialty || 'General').trim();
              return (
                <Pressable
                  key={`${t.id}-${t.opened_at}`}
                  testID={`history-item-${t.id}`}
                  onPress={() => openEntry(t)}
                  style={[styles.card, shadows.card]}
                >
                  <View style={styles.cardIcon}>
                    <Ionicons name={iconName} size={22} color={colors.accent} />
                  </View>
                  <View style={styles.cardBody}>
                    <Text style={styles.cardTitle} numberOfLines={2}>
                      {t.name}
                    </Text>
                    <View style={styles.cardMetaRow}>
                      <View style={styles.chip}>
                        <Text style={styles.chipText}>{specialtyLabel}</Text>
                      </View>
                      <Text style={styles.metaDot}>·</Text>
                      <Text style={styles.metaText}>{timeAgo(t.opened_at)}</Text>
                    </View>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
                </Pressable>
              );
            })}

            {plan !== 'pro_max' && items.length > PRO_HISTORY_LIMIT && (
              <Pressable
                testID="history-upgrade-prompt"
                onPress={() => router.push('/pricing')}
                style={[styles.upgradeCard, shadows.card]}
              >
                <View style={styles.upgradeIcon}>
                  <Ionicons name="lock-closed" size={20} color={colors.accentDeep} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.upgradeTitle}>
                    {items.length - PRO_HISTORY_LIMIT} more{' '}
                    {items.length - PRO_HISTORY_LIMIT === 1 ? 'entry' : 'entries'} hidden
                  </Text>
                  <Text style={styles.upgradeSub}>
                    Pro shows your 5 most recent asks. Upgrade to Pro Max to see your full history.
                  </Text>
                </View>
                <Ionicons name="arrow-forward" size={18} color={colors.accentDeep} />
              </Pressable>
            )}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  body: { padding: spacing.lg, paddingBottom: spacing.xxxl },
  bodyWide: { paddingHorizontal: 48, maxWidth: 900, alignSelf: 'center', width: '100%' },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  brand: {
    fontFamily: fonts.serifSemi,
    fontSize: type.h3,
    color: colors.text,
  },
  title: {
    fontFamily: fonts.serifSemi,
    fontSize: type.h1,
    color: colors.text,
    marginTop: spacing.sm,
    marginBottom: 4,
  },
  subtitle: {
    fontFamily: fonts.sans,
    fontSize: type.bodySm,
    color: colors.textSecondary,
    marginBottom: spacing.lg,
  },
  loading: { alignItems: 'center', justifyContent: 'center', paddingVertical: 48 },
  list: { gap: 12 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: radii.card,
    backgroundColor: colors.bgElevated,
    gap: spacing.md,
  },
  cardIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardBody: { flex: 1 },
  cardTitle: {
    fontFamily: fonts.sansSemi,
    fontSize: type.body,
    color: colors.text,
    marginBottom: 6,
  },
  cardMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: colors.accentSoft,
  },
  chipText: {
    fontSize: 11,
    color: colors.accentDeep,
    fontFamily: fonts.sansMedium,
  },
  metaDot: { color: colors.textTertiary, fontSize: 12 },
  metaText: { color: colors.textSecondary, fontSize: 12, fontFamily: fonts.sansMedium },
  emptyCard: {
    padding: spacing.xxl,
    borderRadius: radii.card,
    backgroundColor: colors.bgElevated,
    alignItems: 'center',
    gap: 12,
  },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontFamily: fonts.serifSemi,
    fontSize: type.h2,
    color: colors.text,
    textAlign: 'center',
  },
  emptySub: {
    fontFamily: fonts.sans,
    fontSize: type.bodySm,
    color: colors.textSecondary,
    textAlign: 'center',
    maxWidth: 320,
    marginBottom: 8,
  },
  emptyCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.bgInverse,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: radii.pill,
  },
  emptyCtaText: {
    color: colors.onInverse,
    fontFamily: fonts.sansSemi,
    fontSize: 14,
  },
  upgradeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: spacing.md,
    borderRadius: radii.card,
    backgroundColor: colors.accentSoft,
    marginTop: 4,
  },
  upgradeIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.bgElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  upgradeTitle: {
    fontFamily: fonts.sansSemi,
    fontSize: type.bodySm,
    color: colors.accentDeep,
    marginBottom: 2,
  },
  upgradeSub: {
    fontFamily: fonts.sans,
    fontSize: 13,
    color: colors.accentDeep,
    opacity: 0.85,
  },
});
