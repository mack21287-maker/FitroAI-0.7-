import { useState } from 'react';
import { View, Text, StyleSheet, Pressable, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { MarketingLayout } from '@/src/components/marketing/MarketingLayout';
import { colors, spacing, radii, type, fonts, shadows } from '@/src/theme';
import { SeoHead } from '@/src/components/marketing/SeoHead';

type Cycle = 'monthly' | 'yearly';

const FAQ: { q: string; a: React.ReactNode }[] = [
  {
    q: "What's the actual difference between Pro and Pro Max?",
    a: 'Pro gives you the full library and unlimited explanations in both depths — everything you need to learn. Pro Max adds the tools for tracking that learning: mastery levels, progress history, and exportable notes, built for students actively counting down to an exam.',
  },
  {
    q: 'Can I switch between plans?',
    a: "Yes, at any time. Changes take effect at your next billing cycle, and we'll prorate where applicable.",
  },
  {
    q: 'Do you offer annual billing?',
    a: 'Yes — annual billing is available on both plans at a meaningful discount over paying monthly.',
  },
  {
    q: 'Is there a free trial?',
    a: '[Insert trial policy here, or remove this question if none is offered.]',
  },
  {
    q: 'How do I cancel?',
    a: (
      <>
        From your account settings, anytime — no phone calls, no retention screens. You&apos;ll keep
        full access through the end of your current billing period. Full details are in our{' '}
        <TermsLink />.
      </>
    ),
  },
  {
    q: 'Is my payment information safe?',
    a: (
      <>
        Yes. Payments are handled by a secure, industry-standard payment processor. Fitro never
        stores your full card details on its own systems. See our <PrivacyLink /> for details.
      </>
    ),
  },
];

function TermsLink() {
  const router = useRouter();
  return (
    <Text
      onPress={() => router.push('/terms')}
      style={{ color: colors.accentDeep, fontFamily: fonts.sansSemi }}
      testID="pricing-terms-link"
    >
      Terms of Service
    </Text>
  );
}
function PrivacyLink() {
  const router = useRouter();
  return (
    <Text
      onPress={() => router.push('/privacy')}
      style={{ color: colors.accentDeep, fontFamily: fonts.sansSemi }}
      testID="pricing-privacy-link"
    >
      Privacy Policy
    </Text>
  );
}

export default function Pricing() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isWide = width >= 900;

  return (
    <MarketingLayout>
      <SeoHead
        title="Pricing — Fitro"
        description="Built for how medical students actually study. Two plans — Pro and Pro Max — with monthly and annual billing. No hidden tiers, no surprise charges. Cancel anytime."
        path="/pricing"
      />

      <View style={[styles.header, isWide && styles.wide]}>
        <Text style={styles.eyebrow}>PRICING</Text>
        <Text style={[styles.h1, isWide && { fontSize: 60, lineHeight: 66 }]}>Pricing</Text>
        <Text style={styles.tagline}>Built for how medical students actually study.</Text>
        <Text style={styles.sub}>
          Two plans. No hidden tiers, no feature bait-and-switch, no surprise charges. Upgrade,
          downgrade, or cancel whenever your study needs change.
        </Text>
      </View>

      {/* Plans */}
      <View style={[styles.plansWrap, isWide && styles.wide]}>
        <View style={[styles.plans, isWide && { flexDirection: 'row' }]}>
          {/* PRO */}
          <View testID="plan-card-pro" style={[styles.planCard, shadows.cardLg]}>
            <Text style={styles.planName}>Pro</Text>
            <Text style={styles.planTag}>For building real understanding, one topic at a time.</Text>

            <View style={styles.priceBlock}>
              <View style={styles.priceRow}>
                <Text style={styles.priceDollar}>$</Text>
                <Text style={styles.priceNum}>19</Text>
                <Text style={styles.pricePer}>/ month</Text>
              </View>
              <Text style={styles.priceAlt}>or $120 / year (equivalent to $10/month)</Text>
            </View>

            <View style={styles.divider} />

            <FeatureRow>Access to the complete topic library</FeatureRow>
            <FeatureRow>Both explanation depths — plain-language and exam-level — for every topic</FeatureRow>
            <FeatureRow>Unlimited AI doubt-resolution chat</FeatureRow>
            <FeatureRow>High-yield facts and common-pitfall notes with every explanation</FeatureRow>
            <FeatureRow>Understanding check-ins, not just recall quizzes</FeatureRow>

            <Pressable
              testID="plan-cta-pro"
              onPress={() => router.push('/get-started?plan=pro' as any)}
              style={[styles.planCta, styles.planCtaDark]}
            >
              <Text style={styles.planCtaDarkText}>Choose Pro</Text>
              <Ionicons name="arrow-forward" size={17} color={colors.onInverse} />
            </Pressable>
          </View>

          {/* PRO MAX */}
          <View testID="plan-card-pro-max" style={[styles.planCard, styles.planCardHi, shadows.cardLg]}>
            <View style={styles.popularPill}>
              <Ionicons name="sparkles" size={11} color={colors.text} />
              <Text style={styles.popularPillText}>MOST POPULAR</Text>
            </View>
            <Text style={[styles.planName, { color: colors.onInverse }]}>Pro Max</Text>
            <Text style={[styles.planTag, { color: '#B8B0A2' }]}>
              For students actively tracking mastery toward exam day.
            </Text>

            <View style={styles.priceBlock}>
              <View style={styles.priceRow}>
                <Text style={[styles.priceDollar, { color: colors.onInverse }]}>$</Text>
                <Text style={[styles.priceNum, { color: colors.onInverse }]}>39</Text>
                <Text style={[styles.pricePer, { color: '#B8B0A2' }]}>/ month</Text>
              </View>
              <Text style={[styles.priceAlt, { color: '#DDD1BF' }]}>
                or $229 / year (equivalent to ~$19/month)
              </Text>
            </View>

            <View style={[styles.divider, { backgroundColor: '#3F3D38' }]} />

            <Text style={styles.everythingPlus}>Everything in Pro, plus:</Text>

            <FeatureRow inverse>Full progress tracking across your entire topic history</FeatureRow>
            <FeatureRow inverse>Per-topic mastery levels, so you know exactly what&apos;s exam-ready and what isn&apos;t</FeatureRow>
            <FeatureRow inverse>Priority response speed on every AI interaction</FeatureRow>
            <FeatureRow inverse>Exportable notes for offline review</FeatureRow>
            <FeatureRow inverse>Early access to newly published topics, before general release</FeatureRow>

            <Pressable
              testID="plan-cta-pro-max"
              onPress={() => router.push('/get-started?plan=pro_max' as any)}
              style={[styles.planCta, styles.planCtaLight]}
            >
              <Text style={styles.planCtaLightText}>Choose Pro Max</Text>
              <Ionicons name="arrow-forward" size={17} color={colors.text} />
            </Pressable>
          </View>
        </View>
      </View>

      {/* Every plan includes */}
      <View style={[styles.includes, isWide && styles.wide]}>
        <Text style={styles.h2}>Every plan includes</Text>
        <View style={[styles.includesGrid, isWide && { flexDirection: 'row', flexWrap: 'wrap' }]}>
          {[
            'No long-term contract — cancel anytime, effective at the end of your current billing period',
            'Secure payment processing',
            'Regular expansion of the topic library at no extra charge',
            'The same core teaching methodology across every plan: analogy first, plain language second, exam depth third',
          ].map((f) => (
            <View key={f} style={[styles.incRow, isWide && { flexBasis: '48%' }]}>
              <View style={styles.incDot} />
              <Text style={styles.incText}>{f}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* FAQ */}
      <View style={[styles.faqSection, isWide && styles.wide]}>
        <Text style={styles.h2}>Frequently asked questions</Text>
        <View style={styles.faqList}>
          {FAQ.map((f) => (
            <View key={f.q} style={[styles.faqCard, shadows.soft]}>
              <Text style={styles.faqQ}>{f.q}</Text>
              <Text style={styles.faqA}>{f.a}</Text>
            </View>
          ))}
        </View>
      </View>
    </MarketingLayout>
  );
}

function FeatureRow({ children, inverse = false }: { children: React.ReactNode; inverse?: boolean }) {
  return (
    <View style={styles.featRow}>
      <Ionicons
        name="checkmark-circle"
        size={18}
        color={inverse ? colors.accent : colors.accentDeep}
      />
      <Text style={[styles.featText, inverse && { color: colors.onInverse }]}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wide: { maxWidth: 1160, alignSelf: 'center', width: '100%' },

  header: { paddingHorizontal: spacing.xl, paddingTop: 72, paddingBottom: spacing.xxxl, gap: spacing.md, alignItems: 'center' },
  eyebrow: { fontFamily: fonts.sansSemi, fontSize: 11, color: colors.accent, letterSpacing: 1.2 },
  h1: {
    fontFamily: fonts.serifSemi, fontSize: 44, lineHeight: 50,
    color: colors.text, letterSpacing: -1.5, textAlign: 'center', marginTop: spacing.sm,
  },
  tagline: {
    fontFamily: fonts.serif, fontStyle: 'italic', fontSize: 22,
    color: colors.textSecondary, textAlign: 'center', marginTop: 4,
  },
  sub: {
    fontFamily: fonts.sans, fontSize: 17, color: colors.textSecondary,
    textAlign: 'center', lineHeight: 27, maxWidth: 640, marginTop: spacing.sm,
  },

  plansWrap: { paddingHorizontal: spacing.xl, paddingBottom: 48, paddingTop: spacing.xl },
  plans: { gap: spacing.md, marginTop: spacing.md, alignItems: 'stretch' },
  planCard: {
    flex: 1,
    backgroundColor: colors.bgElevated,
    borderRadius: 24,
    padding: 32,
    borderWidth: 1, borderColor: colors.border,
    gap: 6,
    position: 'relative',
  },
  planCardHi: { backgroundColor: colors.text, borderColor: colors.text },

  popularPill: {
    position: 'absolute', top: -14, right: 24,
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: colors.accent,
    paddingHorizontal: 12, paddingVertical: 6,
    borderRadius: radii.pill,
  },
  popularPillText: { fontFamily: fonts.sansSemi, fontSize: 10, color: colors.text, letterSpacing: 0.6 },

  planName: { fontFamily: fonts.serifSemi, fontSize: 30, color: colors.text, letterSpacing: -0.6 },
  planTag: { fontFamily: fonts.sans, fontSize: 15, color: colors.textSecondary, lineHeight: 24, marginTop: 2 },

  priceBlock: { marginTop: spacing.xl, gap: 4 },
  priceRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 4 },
  priceDollar: { fontFamily: fonts.serifSemi, fontSize: 26, color: colors.text, marginBottom: 14 },
  priceNum: { fontFamily: fonts.serifSemi, fontSize: 60, color: colors.text, letterSpacing: -2, lineHeight: 62 },
  pricePer: { fontFamily: fonts.sans, fontSize: 17, color: colors.textSecondary, marginBottom: 12, marginLeft: 4 },
  priceAlt: { fontFamily: fonts.sans, fontSize: 14, color: colors.textSecondary, marginTop: 4 },

  divider: { height: 1, backgroundColor: colors.border, marginVertical: spacing.lg },

  everythingPlus: {
    fontFamily: fonts.sansSemi,
    fontSize: 13,
    color: colors.accent,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginBottom: 4,
  },

  featRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 10 },
  featText: { flex: 1, fontFamily: fonts.sans, fontSize: 15, color: colors.text, lineHeight: 24 },

  planCta: {
    flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center',
    height: 54, borderRadius: radii.pill, marginTop: spacing.lg,
  },
  planCtaDark: { backgroundColor: colors.text },
  planCtaDarkText: { fontFamily: fonts.sansSemi, fontSize: 16, color: colors.onInverse },
  planCtaLight: { backgroundColor: colors.onInverse },
  planCtaLightText: { fontFamily: fonts.sansSemi, fontSize: 16, color: colors.text },

  // Every plan includes
  includes: { paddingHorizontal: spacing.xl, paddingVertical: 64, gap: spacing.xl },
  h2: { fontFamily: fonts.serifSemi, fontSize: 32, color: colors.text, letterSpacing: -0.8 },
  includesGrid: { gap: spacing.md, marginTop: spacing.md },
  incRow: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', paddingVertical: 4 },
  incDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.accent, marginTop: 10 },
  incText: { flex: 1, fontFamily: fonts.sans, fontSize: 15, color: colors.text, lineHeight: 26 },

  // FAQ
  faqSection: { paddingHorizontal: spacing.xl, paddingVertical: 48, paddingBottom: 96, gap: spacing.xl },
  faqList: { gap: spacing.md },
  faqCard: {
    backgroundColor: colors.bgElevated,
    borderRadius: radii.card,
    padding: spacing.xl,
    borderWidth: 1, borderColor: colors.border,
    gap: 6,
  },
  faqQ: { fontFamily: fonts.serifSemi, fontSize: 18, color: colors.text, letterSpacing: -0.3 },
  faqA: { fontFamily: fonts.sans, fontSize: 15, color: colors.textSecondary, lineHeight: 25 },
});
