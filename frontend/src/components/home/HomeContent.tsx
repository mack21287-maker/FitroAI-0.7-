import { useRef, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Pressable, TextInput,
  RefreshControl, useWindowDimensions, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, radii, type, fonts, shadows } from '@/src/theme';
import { formatDuration } from '@/src/components/progress/WeeklyChart';
import { BrandLogo } from '@/src/components/marketing/BrandLogo';

export type HomeRecentTopic = {
  id: string;
  name: string;
  specialty: string;
  opened_at?: string;
  open_count?: number;
  source?: 'library' | 'tutor';
};

export type HomeReviewTopic = {
  id: string;
  name: string;
  specialty: string;
  days_since: number;
  source?: 'library' | 'tutor';
};

export type HomeData = {
  streak_days: number;
  total_hours_this_week: number;
  today_active: boolean;
  recent_topics: HomeRecentTopic[];
  due_for_review?: HomeReviewTopic[];
};

// Static rotation pool. Deliberately NOT LLM-generated per earlier scope —
// this is a fixed list of short taglines that changes deterministically by
// day-of-week so the home page feels fresh without any generation feature.
const MOTIVATION_POOL = [
  'One concept a day compounds into mastery.',
  'Small wins today, confident diagnoses tomorrow.',
  'Learn with intention. Practise with depth.',
  'Slow is smooth. Smooth is understanding.',
  'Show up for one question — that is enough.',
  'Understand the why. The what will follow.',
  'Progress is a daily habit, not a heroic sprint.',
];

function pickMotivationForToday(): string {
  const today = new Date();
  // Stable per calendar day (UTC) so the line doesn't change on every render.
  const key =
    today.getUTCFullYear() * 10000 +
    (today.getUTCMonth() + 1) * 100 +
    today.getUTCDate();
  return MOTIVATION_POOL[key % MOTIVATION_POOL.length];
}

// Map a specialty name to a lucide-esque Ionicon that hints at the subject.
// Keys are matched case-insensitively; fallback is 'book-outline'.
const SPECIALTY_ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  cardiology: 'heart-outline',
  endocrinology: 'water-outline',
  biochemistry: 'flask-outline',
  neurology: 'pulse-outline',
  neuroanatomy: 'pulse-outline',
  psychiatry: 'happy-outline',
  pulmonology: 'cloud-outline',
  respiratory: 'cloud-outline',
  nephrology: 'water-outline',
  urology: 'water-outline',
  gastroenterology: 'restaurant-outline',
  hepatology: 'restaurant-outline',
  hematology: 'ellipse-outline',
  oncology: 'ellipse-outline',
  pharmacology: 'medkit-outline',
  physiology: 'body-outline',
  anatomy: 'body-outline',
  pathology: 'search-outline',
  microbiology: 'bug-outline',
  immunology: 'shield-checkmark-outline',
  pediatrics: 'happy-outline',
  obstetrics: 'female-outline',
  gynecology: 'female-outline',
  radiology: 'scan-outline',
  surgery: 'cut-outline',
  ophthalmology: 'eye-outline',
  dermatology: 'hand-left-outline',
  orthopedics: 'walk-outline',
  'emergency medicine': 'alert-circle-outline',
  emergency: 'alert-circle-outline',
  'general medicine': 'medical-outline',
  general: 'medical-outline',
};

function iconForSpecialty(specialty?: string): keyof typeof Ionicons.glyphMap {
  const key = (specialty || '').trim().toLowerCase();
  if (!key) return 'book-outline';
  return SPECIALTY_ICONS[key] ?? 'book-outline';
}

export function HomeContent({
  data,
  displayName,
  onRefresh,
  refreshing = false,
  testIDSuffix = '',
}: {
  data: HomeData | null;
  displayName?: string | null;
  onRefresh?: () => Promise<void> | void;
  refreshing?: boolean;
  testIDSuffix?: string;
}) {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isWide = width >= 900;
  const [ask, setAsk] = useState('');
  const inputRef = useRef<TextInput>(null);

  const streak = data?.streak_days ?? 0;
  const hoursThisWeek = data?.total_hours_this_week ?? 0;
  const recent = data?.recent_topics ?? [];
  const dueReview = (data?.due_for_review ?? []).slice(0, 3);

  const firstName = (displayName ?? '').trim().split(/\s+/)[0] || '';
  const greeting = firstName
    ? `Hi, ${firstName[0].toUpperCase()}${firstName.slice(1)}`
    : 'Welcome back';

  const streakLine =
    streak <= 0
      ? 'Start today to begin your streak'
      : streak === 1
      ? '1-day streak — keep it going tomorrow'
      : `${streak}-day streak`;

  const motivation = pickMotivationForToday();

  const submitAsk = () => {
    const q = ask.trim();
    if (!q) return;
    setAsk('');
    router.push({ pathname: '/(tabs)/tutor', params: { prompt: q } });
  };

  const openRecent = (t: HomeRecentTopic) => {
    if (t.source === 'tutor' || String(t.id).startsWith('tutor:')) {
      // Tutor-derived rows re-ask the same concept in a fresh session.
      router.push({ pathname: '/(tabs)/tutor', params: { prompt: t.name } });
    } else {
      router.push({ pathname: '/topic/[id]', params: { id: t.id } });
    }
  };

  const tid = (base: string) => (testIDSuffix ? `${base}-${testIDSuffix}` : base);

  return (
    <SafeAreaView style={styles.safe} edges={['top']} testID={tid('home')}>
      <ScrollView
        contentContainerStyle={[styles.scroll, isWide && styles.scrollWide]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          onRefresh ? (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.accent}
            />
          ) : undefined
        }
      >
        {/* Brand — logo mark + wordmark side by side (fix #3) */}
        <View style={styles.brandRow} testID={tid('home-brand')}>
          <BrandLogo size={28} testID={tid('home-brand-logo')} />
        </View>

        {/* --- SECTION 1 — Greeting + motivational line + streak --- */}
        <View style={styles.greetingBlock} testID={tid('home-greeting')}>
          <Text style={styles.greeting}>{greeting}</Text>

          {/* Fix #4 — short motivational tagline, separate from streak line */}
          <Text style={styles.motivationLine} testID={tid('home-motivation')}>
            {motivation}
          </Text>

          <View style={styles.streakLineRow}>
            <Ionicons
              name="flame"
              size={16}
              color={streak > 0 ? colors.accent : colors.textTertiary}
            />
            <Text
              style={[styles.streakLine, streak <= 0 && styles.streakLineMuted]}
              testID={tid('home-streak-line')}
            >
              {streakLine}
            </Text>
          </View>
        </View>

        {/* --- SECTION 2 — Ask about any topic --- */}
        <View style={[styles.askCard, shadows.cardLg]} testID={tid('home-ask-card')}>
          <Text style={styles.askEyebrow}>ASK FITRO</Text>
          <Text style={styles.askTitle}>Ask about any topic</Text>
          <Text style={styles.askSub}>
            Type a concept or a doubt. Fitro will explain it with an analogy
            first, then rebuild it at full clinical depth.
          </Text>
          {/* Fix #6 — extra short marketing tagline directly after the sub */}
          <Text style={styles.askTagline} testID={tid('home-ask-tagline')}>
            Built the way medical students actually think.
          </Text>

          <View style={styles.askInputWrap}>
            <TextInput
              ref={inputRef}
              testID={tid('home-ask-input')}
              style={styles.askInput}
              // Fix #5 — short placeholder that never gets truncated.
              placeholder="Ask a topic or a doubt…"
              placeholderTextColor={colors.textTertiary}
              value={ask}
              onChangeText={setAsk}
              onSubmitEditing={submitAsk}
              returnKeyType="send"
              multiline={false}
              maxLength={500}
              numberOfLines={1}
            />
            <Pressable
              testID={tid('home-ask-submit')}
              onPress={submitAsk}
              disabled={!ask.trim()}
              style={[styles.askSend, !ask.trim() && styles.askSendDisabled]}
              accessibilityLabel="Ask Fitro AI"
            >
              <Ionicons
                name="arrow-up"
                size={18}
                color={ask.trim() ? colors.onInverse : colors.textTertiary}
              />
            </Pressable>
          </View>
        </View>

        {/* --- SECTION 3 — Continue where you left off (redesigned) --- */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionH}>Continue where you left off</Text>
        </View>

        {recent.length === 0 ? (
          <Pressable
            testID={tid('home-empty-cta')}
            style={[styles.emptyCard, shadows.card]}
            onPress={() => router.push('/(tabs)/tutor')}
          >
            <View style={styles.emptyIcon}>
              <Ionicons name="sparkles-outline" size={22} color={colors.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.emptyTitle}>Start your first topic</Text>
              <Text style={styles.emptySub}>
                Ask the AI Tutor a concept — it&apos;ll show up here next time.
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
          </Pressable>
        ) : (
          <View
            style={styles.recentList}
            testID={tid('home-recent-list')}
          >
            {recent.slice(0, 3).map((t) => {
              const iconName = iconForSpecialty(t.specialty);
              const specialtyLabel = (t.specialty || 'General').trim();
              return (
                <Pressable
                  key={t.id}
                  testID={tid(`home-recent-${t.id}`)}
                  style={[styles.recentCard, shadows.card]}
                  onPress={() => openRecent(t)}
                >
                  {/* Fix #2a — subject-area icon/diagram */}
                  <View style={styles.recentIcon}>
                    <Ionicons name={iconName} size={26} color={colors.accent} />
                  </View>

                  <View style={styles.recentBody}>
                    {/* Fix #2b — topic name */}
                    <Text style={styles.recentTitle} numberOfLines={2}>
                      {t.name}
                    </Text>

                    {/* Fix #2c — subject tag/chip */}
                    <View style={styles.recentChipRow}>
                      <View style={styles.chip} testID={tid(`home-recent-chip-${t.id}`)}>
                        <Text style={styles.chipText}>{specialtyLabel}</Text>
                      </View>
                      {t.source === 'tutor' && (
                        <View style={[styles.chip, styles.chipMuted]}>
                          <Ionicons
                            name="chatbubble-ellipses-outline"
                            size={11}
                            color={colors.textSecondary}
                          />
                          <Text style={[styles.chipText, styles.chipMutedText]}>
                            Asked
                          </Text>
                        </View>
                      )}
                    </View>
                  </View>

                  <Ionicons
                    name="chevron-forward"
                    size={20}
                    color={colors.textSecondary}
                  />
                </Pressable>
              );
            })}
          </View>
        )}

        {/* --- SECTION 3b — "Due for review" (spaced repetition) --- */}
        {dueReview.length > 0 && (
          <View testID={tid('home-due-block')}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionH}>Due for review</Text>
              <Text style={styles.sectionHHint}>Refresh what you learned</Text>
            </View>
            <View style={styles.recentList} testID={tid('home-due-list')}>
              {dueReview.map((t) => {
                const iconName = iconForSpecialty(t.specialty);
                const specialtyLabel = (t.specialty || 'General').trim();
                return (
                  <Pressable
                    key={`due-${t.id}`}
                    testID={tid(`home-due-${t.id}`)}
                    style={[styles.recentCard, shadows.card]}
                    onPress={() => openRecent(t as any)}
                  >
                    <View style={styles.recentIcon}>
                      <Ionicons name={iconName} size={26} color={colors.accent} />
                    </View>
                    <View style={styles.recentBody}>
                      <Text style={styles.recentTitle} numberOfLines={2}>
                        {t.name}
                      </Text>
                      <View style={styles.recentChipRow}>
                        <View style={styles.chip}>
                          <Text style={styles.chipText}>{specialtyLabel}</Text>
                        </View>
                        <View style={[styles.chip, styles.chipDue]}>
                          <Ionicons
                            name="refresh"
                            size={11}
                            color={colors.accentDeep}
                          />
                          <Text style={[styles.chipText, styles.chipDueText]}>
                            {t.days_since >= 1
                              ? `${t.days_since}d ago`
                              : 'Due today'}
                          </Text>
                        </View>
                      </View>
                    </View>
                    <Ionicons
                      name="chevron-forward"
                      size={20}
                      color={colors.textSecondary}
                    />
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}

        {/* --- SECTION 4 — "This week" snapshot --- */}
        <Pressable
          testID={tid('home-week-snapshot')}
          style={[styles.weekCard, shadows.card]}
          onPress={() => router.push('/(tabs)/progress')}
        >
          <View style={styles.weekIcon}>
            <Ionicons name="timer-outline" size={18} color={colors.accent} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.weekEyebrow}>THIS WEEK</Text>
            <Text style={styles.weekValue} testID={tid('home-week-value')}>
              {formatDuration(hoursThisWeek)} studied
            </Text>
          </View>
          <View style={styles.weekLinkPill}>
            <Text style={styles.weekLinkText}>View Progress</Text>
            <Ionicons name="chevron-forward" size={14} color={colors.accentDeep} />
          </View>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xxxxl,
    gap: spacing.xl,
  },
  scrollWide: {
    maxWidth: 780,
    alignSelf: 'center',
    width: '100%',
    paddingHorizontal: spacing.xxxl,
  },

  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: spacing.sm,
    marginBottom: 0,
  },

  // --- Section 1
  greetingBlock: { marginTop: spacing.md, gap: 8 },
  greeting: {
    fontFamily: fonts.serifSemi,
    fontSize: 30,
    color: colors.text,
    letterSpacing: -0.7,
    lineHeight: 36,
  },
  motivationLine: {
    fontFamily: fonts.sans,
    fontSize: type.body,
    color: colors.textSecondary,
    lineHeight: 22,
    maxWidth: 480,
    marginTop: 2,
    marginBottom: 2,
  },
  streakLineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  streakLine: {
    fontFamily: fonts.sansMedium,
    fontSize: type.bodySm,
    color: colors.textSecondary,
  },
  streakLineMuted: { color: colors.textTertiary },

  // --- Section 2
  askCard: {
    backgroundColor: colors.bgElevated,
    borderRadius: radii.card,
    padding: spacing.xxl,
    gap: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  askEyebrow: {
    fontFamily: fonts.sansSemi,
    fontSize: 10,
    color: colors.accent,
    letterSpacing: 1.4,
  },
  askTitle: {
    fontFamily: fonts.serifSemi,
    fontSize: 32,
    color: colors.text,
    letterSpacing: -0.9,
    lineHeight: 38,
  },
  askSub: {
    fontFamily: fonts.sans,
    fontSize: type.bodySm,
    color: colors.textSecondary,
    lineHeight: 22,
    maxWidth: 520,
  },
  askTagline: {
    fontFamily: fonts.sansSemi,
    fontSize: type.bodySm,
    color: colors.accentDeep,
    letterSpacing: 0.1,
    lineHeight: 22,
    maxWidth: 520,
  },
  askInputWrap: {
    marginTop: spacing.md,
    backgroundColor: colors.bg,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    paddingLeft: spacing.lg,
    paddingRight: 6,
    height: 62,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  askInput: {
    flex: 1,
    minWidth: 0,
    fontFamily: fonts.sans,
    fontSize: 16,
    color: colors.text,
    paddingVertical: 0,
    ...(Platform.OS === 'web' ? { outlineStyle: 'none' as any } : {}),
  },
  askSend: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.text,
    alignItems: 'center',
    justifyContent: 'center',
  },
  askSendDisabled: { backgroundColor: colors.bgTertiary },

  // --- Section 3
  sectionHeaderRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  sectionH: {
    fontFamily: fonts.serifSemi,
    fontSize: type.h3,
    color: colors.text,
    letterSpacing: -0.3,
  },
  sectionHHint: {
    fontFamily: fonts.sans,
    fontSize: 12,
    color: colors.textSecondary,
    marginLeft: spacing.md,
  },
  recentList: { gap: spacing.md },
  recentCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.bgElevated,
    borderRadius: radii.card,
    padding: spacing.lg,
  },
  recentIcon: {
    width: 52,
    height: 52,
    borderRadius: radii.md,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recentBody: { flex: 1, gap: 6 },
  recentTitle: {
    fontFamily: fonts.sansSemi,
    fontSize: type.body,
    color: colors.text,
    lineHeight: 22,
  },
  recentChipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: colors.accentSoft,
  },
  chipMuted: { backgroundColor: colors.bgTertiary },
  chipDue: { backgroundColor: colors.accentSoft },
  chipDueText: { color: colors.accentDeep, fontFamily: fonts.sansSemi },
  chipText: {
    fontFamily: fonts.sansSemi,
    fontSize: 11,
    color: colors.accentDeep,
    letterSpacing: 0.2,
  },
  chipMutedText: { color: colors.textSecondary },

  emptyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.bgElevated,
    borderRadius: radii.card,
    padding: spacing.xl,
  },
  emptyIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontFamily: fonts.sansSemi,
    fontSize: type.body,
    color: colors.text,
  },
  emptySub: {
    fontFamily: fonts.sans,
    fontSize: type.caption,
    color: colors.textSecondary,
    marginTop: 2,
    lineHeight: 18,
  },

  // --- Section 4
  weekCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.bgElevated,
    borderRadius: radii.card,
    padding: spacing.xl,
  },
  weekIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekEyebrow: {
    fontFamily: fonts.sansSemi,
    fontSize: 10,
    color: colors.textTertiary,
    letterSpacing: 1.2,
  },
  weekValue: {
    fontFamily: fonts.serifSemi,
    fontSize: 20,
    color: colors.text,
    letterSpacing: -0.4,
    marginTop: 2,
  },
  weekLinkPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: colors.accentSoft,
    paddingLeft: 12,
    paddingRight: 8,
    paddingVertical: 6,
    borderRadius: radii.pill,
  },
  weekLinkText: {
    fontFamily: fonts.sansSemi,
    fontSize: 11,
    color: colors.accentDeep,
    letterSpacing: 0.4,
  },
});
