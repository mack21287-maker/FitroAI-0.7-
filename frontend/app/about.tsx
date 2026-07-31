import { View, Text, StyleSheet, Pressable, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { MarketingLayout } from '@/src/components/marketing/MarketingLayout';
import { SeoHead } from '@/src/components/marketing/SeoHead';
import { colors, spacing, radii, fonts, shadows } from '@/src/theme';

export default function About() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isWide = width >= 900;

  return (
    <MarketingLayout>
      <SeoHead
        title="About Fitro — Understanding first. Memorization second."
        description="Fitro is an AI-powered study companion for medical and MD students, built to fix the gap between dense curricula and genuine understanding. Analogy first. Plain language second. Exam depth third."
        path="/about"
      />

      <View style={[styles.header, isWide && styles.wide]}>
        <Text style={styles.eyebrow}>ABOUT FITRO</Text>
        <Text style={[styles.h1, isWide && { fontSize: 60, lineHeight: 66 }]}>About Fitro</Text>
        <Text style={styles.tagline}>Understanding first. Memorization second.</Text>
      </View>

      {/* Intro copy */}
      <View style={[styles.section, isWide && styles.wide]}>
        <Text style={styles.body}>
          Medical education has a quiet problem: students are often asked to master a concept
          before anyone has actually explained it to them clearly. Dense textbooks and rapid-fire
          lectures assume fluency you haven&apos;t built yet, so you end up memorizing shapes of
          information you don&apos;t yet understand — and it shows on exam day, and later, at the
          bedside.
        </Text>
        <Text style={styles.body}>Fitro was built to fix that specific problem.</Text>
      </View>

      {/* Our approach */}
      <View style={[styles.section, styles.sectionAlt]}>
        <View style={[isWide && styles.wide]}>
          <Text style={styles.h2}>Our approach</Text>
          <Text style={styles.body}>
            We start every concept the way a great mentor would: with an analogy that actually
            mirrors how the mechanism works, not a decorative comparison bolted on for style. From
            there, we build — deliberately and traceably — from a plain-language foundation into
            full clinical depth, so the simple version and the advanced version are the same
            idea, seen at two resolutions, rather than two disconnected explanations to memorize
            separately.
          </Text>
          <Text style={styles.body}>
            This isn&apos;t a shortcut around rigor. It&apos;s the opposite: once a concept is
            genuinely understood, the terminology, the exam-style questions, and the clinical
            reasoning that sit on top of it become far easier to retain — because they&apos;re
            anchored to something that makes sense.
          </Text>
        </View>
      </View>

      {/* Who we build for */}
      <View style={[styles.section, isWide && styles.wide]}>
        <Text style={styles.h2}>Who we build for</Text>
        <Text style={styles.body}>
          Fitro is built for medical and MD students pursuing their degree in the United States,
          Canada, the United Kingdom, Ireland, Germany, and Australia. We built Fitro specifically
          for the moment before question banks and board-prep tools become useful — the moment
          where a topic first needs to make sense.
        </Text>

        <View style={[styles.regionsRow, isWide && { flexDirection: 'row', flexWrap: 'wrap' }]}>
          {['United States', 'Canada', 'United Kingdom', 'Ireland', 'Germany', 'Australia'].map((r) => (
            <View key={r} style={styles.regionChip}>
              <View style={styles.regionDot} />
              <Text style={styles.regionText}>{r}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* Our standards */}
      <View style={[styles.section, styles.sectionAlt]}>
        <View style={[isWide && styles.wide]}>
          <Text style={styles.h2}>Our standards</Text>
          <Text style={styles.body}>
            We hold Educational Content to a standard of internal consistency, factual accuracy,
            and pedagogical integrity. Explanations are structured, reviewed, and refined against
            real student feedback, and every plan is transparent about what it includes, with no
            hidden tiers or bait-and-switch pricing.
          </Text>
          <Text style={styles.body}>
            Fitro is, and will always be, a study companion — never a replacement for accredited
            coursework, licensed instructors, or clinical judgment.
          </Text>
        </View>
      </View>

      {/* Get in touch */}
      <View style={[styles.section, isWide && styles.wide, { paddingBottom: 96 }]}>
        <Text style={styles.h2}>Get in touch</Text>
        <Text style={styles.body}>
          We read everything that comes to{' '}
          <Text style={styles.emailInline}>[support@fitro.in]</Text> — questions, corrections, and
          ideas alike.
        </Text>

        <View style={[styles.contactCard, shadows.cardLg]}>
          <View style={styles.contactIcon}>
            <Ionicons name="mail-outline" size={22} color={colors.text} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.contactLabel}>Email us</Text>
            <Text style={styles.contactValue}>support@fitro.in</Text>
          </View>
          <Pressable
            testID="about-cta"
            onPress={() => router.push('/get-started')}
            style={styles.contactBtn}
          >
            <Text style={styles.contactBtnText}>Try Fitro</Text>
            <Ionicons name="arrow-forward" size={16} color={colors.onInverse} />
          </Pressable>
        </View>
      </View>
    </MarketingLayout>
  );
}

const styles = StyleSheet.create({
  wide: { maxWidth: 900, alignSelf: 'center', width: '100%' },

  header: { paddingHorizontal: spacing.xl, paddingTop: 72, paddingBottom: 32, gap: 10, alignItems: 'center' },
  eyebrow: { fontFamily: fonts.sansSemi, fontSize: 11, color: colors.accent, letterSpacing: 1.2 },
  h1: {
    fontFamily: fonts.serifSemi, fontSize: 44, color: colors.text,
    letterSpacing: -1.5, lineHeight: 50, textAlign: 'center', marginTop: spacing.sm,
  },
  tagline: {
    fontFamily: fonts.serif, fontStyle: 'italic', fontSize: 22,
    color: colors.textSecondary, textAlign: 'center', marginTop: 4,
  },

  section: { paddingHorizontal: spacing.xl, paddingVertical: 48 },
  sectionAlt: { backgroundColor: colors.bgSecondary },

  h2: {
    fontFamily: fonts.serifSemi, fontSize: 28, color: colors.text,
    letterSpacing: -0.6, marginBottom: spacing.md,
  },
  body: {
    fontFamily: fonts.sans, fontSize: 16, color: colors.text, lineHeight: 28,
    maxWidth: 720, marginBottom: spacing.md,
  },

  regionsRow: { gap: spacing.sm, marginTop: spacing.lg },
  regionChip: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: 14, paddingVertical: 8,
    backgroundColor: colors.bgElevated,
    borderRadius: radii.pill,
    borderWidth: 1, borderColor: colors.border,
  },
  regionDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.accent },
  regionText: { fontFamily: fonts.sansMedium, fontSize: 13, color: colors.text },

  emailInline: { fontFamily: fonts.sansSemi, color: colors.accentDeep },

  contactCard: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.lg,
    backgroundColor: colors.bgElevated, borderRadius: radii.cardLg,
    padding: 28, borderWidth: 1, borderColor: colors.border, flexWrap: 'wrap',
    marginTop: spacing.xl,
  },
  contactIcon: {
    width: 48, height: 48, borderRadius: 24,
    backgroundColor: colors.accentSoft,
    alignItems: 'center', justifyContent: 'center',
  },
  contactLabel: { fontFamily: fonts.sansSemi, fontSize: 11, color: colors.textTertiary, letterSpacing: 1 },
  contactValue: { fontFamily: fonts.serifSemi, fontSize: 22, color: colors.text, letterSpacing: -0.4, marginTop: 2 },
  contactBtn: {
    flexDirection: 'row', gap: 6, alignItems: 'center',
    backgroundColor: colors.text,
    paddingHorizontal: spacing.xl, height: 44, borderRadius: radii.pill,
  },
  contactBtnText: { fontFamily: fonts.sansSemi, fontSize: 14, color: colors.onInverse },
});
