import { useState } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, spacing, radii, type, fonts, shadows, APP_NAME } from '@/src/theme';
import { api } from '@/src/api';
import { getUserId, setSubscribed } from '@/src/user';

const BG = 'https://images.unsplash.com/photo-1690068867787-333bb850f36e?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NTYxODd8MHwxfHNlYXJjaHwxfHxhYnN0cmFjdCUyMGNsZWFuJTIwdGVycmFjb3R0YSUyMHNhbmQlMjBnZW9tZXRyaWMlMjBiYWNrZ3JvdW5kfGVufDB8fHx8MTc4NDc1MDc5OXww&ixlib=rb-4.1.0&q=85';

const BENEFITS = [
  'Unlimited AI tutor with Simple ↔ Med-Student depth',
  'Full adaptive quiz bank',
  'Personalised weak-area analytics',
  'Spaced-repetition revision queue',
  'Priority updates on new content',
];

const PLANS = [
  { id: 'monthly', label: 'Monthly', price: '$9', per: '/mo', save: null },
  { id: 'annual', label: 'Annual', price: '$59', per: '/yr', save: 'Save 45%' },
];

export default function Paywall() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [plan, setPlan] = useState('annual');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const subscribe = async () => {
    setBusy(true);
    try {
      const uid = await getUserId();
      await api.subscribeMock(uid, plan);
      await setSubscribed(true);
      setDone(true);
      setTimeout(() => router.back(), 1200);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.safe}>
      <View style={styles.headerImg}>
        <Image source={{ uri: BG }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
        <LinearGradient colors={['rgba(250,248,243,0)', colors.bg]} style={styles.imgFade} />
        <SafeAreaView edges={['top']} style={styles.closeWrap}>
          <Pressable onPress={() => router.back()} testID="paywall-close" style={styles.closeBtn} hitSlop={12}>
            <Feather name="x" size={20} color={colors.text} />
          </Pressable>
        </SafeAreaView>
      </View>

      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <Text style={styles.eyebrow}>{APP_NAME} Premium</Text>
        <Text style={styles.h1}>Study smarter, not louder.</Text>
        <Text style={styles.sub}>Every feature. No streaks-based guilt. Just the tools.</Text>

        <View style={styles.benefits}>
          {BENEFITS.map((b) => (
            <View key={b} style={styles.benefitRow}>
              <View style={styles.checkIcon}>
                <Feather name="check" size={14} color={colors.accent} />
              </View>
              <Text style={styles.benefitText}>{b}</Text>
            </View>
          ))}
        </View>

        <Text style={styles.planLabel}>Choose a plan</Text>
        <View style={{ gap: spacing.md }}>
          {PLANS.map((p) => (
            <Pressable
              key={p.id}
              testID={`plan-${p.id}`}
              onPress={() => setPlan(p.id)}
              style={[styles.planCard, shadows.soft, plan === p.id && styles.planCardActive]}
            >
              <View style={styles.radioOuter}>
                {plan === p.id && <View style={styles.radioInner} />}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.planName}>{p.label}</Text>
                {p.save && <Text style={styles.planSave}>{p.save}</Text>}
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={styles.planPrice}>{p.price}</Text>
                <Text style={styles.planPer}>{p.per}</Text>
              </View>
            </Pressable>
          ))}
        </View>

        <Text style={styles.fineprint}>
          Cancel anytime. Prices in USD. Billing coming in v2 — this is a preview.
        </Text>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]}>
        <Pressable
          testID="paywall-cta"
          onPress={subscribe}
          disabled={busy || done}
          style={[styles.primaryBtn, (busy || done) && { opacity: 0.7 }]}
        >
          <Text style={styles.primaryBtnText}>
            {done ? "You're in ✓" : busy ? 'Activating…' : 'Start premium'}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  headerImg: { height: 220, position: 'relative' },
  imgFade: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 120 },
  closeWrap: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: spacing.lg, paddingTop: spacing.sm, alignItems: 'flex-end' },
  closeBtn: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: colors.bgElevated,
    alignItems: 'center', justifyContent: 'center', ...shadows.soft,
  },
  body: { paddingHorizontal: spacing.xl, paddingTop: spacing.md, paddingBottom: spacing.xxl },
  eyebrow: { fontFamily: fonts.sansMedium, fontSize: type.caption, color: colors.accent, letterSpacing: 1, textTransform: 'uppercase', marginBottom: spacing.md },
  h1: { fontFamily: fonts.serifSemi, fontSize: type.h2, color: colors.text, lineHeight: 36, marginBottom: spacing.sm, letterSpacing: -0.5 },
  sub: { fontFamily: fonts.sans, fontSize: type.body, color: colors.textSecondary, lineHeight: 26, marginBottom: spacing.xxl, maxWidth: 340 },
  benefits: { gap: spacing.md, marginBottom: spacing.xxl },
  benefitRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  checkIcon: {
    width: 28, height: 28, borderRadius: 14, backgroundColor: colors.accentSoft,
    alignItems: 'center', justifyContent: 'center',
  },
  benefitText: { fontFamily: fonts.sans, fontSize: type.body, color: colors.text, flex: 1, lineHeight: 24 },
  planLabel: { fontFamily: fonts.serifSemi, fontSize: type.body, color: colors.text, marginBottom: spacing.md, letterSpacing: -0.3 },
  planCard: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md,
    padding: spacing.xl, borderRadius: radii.card, backgroundColor: colors.bgElevated,
  },
  planCardActive: { backgroundColor: colors.accentSoft },
  radioOuter: {
    width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: colors.borderStrong,
    alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg,
  },
  radioInner: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.accent },
  planName: { fontFamily: fonts.sansSemi, fontSize: type.body, color: colors.text },
  planSave: { fontFamily: fonts.sansMedium, fontSize: type.caption, color: colors.sage, marginTop: 2 },
  planPrice: { fontFamily: fonts.serifSemi, fontSize: 26, color: colors.text, letterSpacing: -0.5 },
  planPer: { fontFamily: fonts.sans, fontSize: type.caption, color: colors.textSecondary },
  fineprint: { fontFamily: fonts.sans, fontSize: 11, color: colors.textTertiary, textAlign: 'center', marginTop: spacing.xl, lineHeight: 16 },
  footer: {
    paddingHorizontal: spacing.xl, paddingTop: spacing.md, backgroundColor: colors.bg,
  },
  primaryBtn: {
    height: 56, borderRadius: radii.button, backgroundColor: colors.accent,
    alignItems: 'center', justifyContent: 'center',
  },
  primaryBtnText: { fontFamily: fonts.sansSemi, color: colors.onInverse, fontSize: type.body },
});
