import { View, Text, StyleSheet, Pressable, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { MarketingLayout } from '@/src/components/marketing/MarketingLayout';
import { SeoHead } from '@/src/components/marketing/SeoHead';
import { ScrollReveal } from '@/src/components/marketing/ScrollReveal';
import { colors, spacing, radii, type, fonts, shadows } from '@/src/theme';

const HERO_IMG = 'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjAzMjd8MHwxfHNlYXJjaHwxfHxtZWRpY2FsJTIwc3R1ZGVudCUyMHN0dWR5aW5nfGVufDB8fHx8MTc4NDc1MDc5OXww&ixlib=rb-4.1.0&q=85';

const STEPS = [
  { n: '01', title: 'One real analogy first', desc: 'Every topic opens with a physical, everyday analogy that genuinely matches the mechanism — never forced.' },
  { n: '02', title: 'Simple explanation', desc: 'Plain, jargon-free language. A smart 15-year-old could follow it. You truly understand before you memorise.' },
  { n: '03', title: 'Med-Student depth', desc: 'Same analogy, now mapped to real clinical terminology, mechanisms, and values — point by point.' },
  { n: '04', title: 'High-yield + check-in', desc: 'Two-to-three exam points, one common trap, and a check-in question that tests understanding — not recall.' },
];

const SUBJECTS = ['Cardiology', 'Endocrinology', 'Neurology', 'Nephrology', 'Pharmacology', 'Pathology', 'Micro', 'Anatomy'];

const TESTIMONIALS = [
  { name: 'Aditi R.', role: 'MBBS Year 3', quote: 'The Simple → Med-Student flow finally made ventilation-perfusion click for me. I stopped memorising and started actually seeing it.' },
  { name: 'Faisal N.', role: 'USMLE Step 1', quote: 'Every explanation ends with a check-in that catches whether I really got it. Way better than passively re-reading.' },
  { name: 'Priya S.', role: 'NEET-PG prep', quote: 'The analogies are so precise. It feels like a senior sitting next to me, not a textbook talking at me.' },
];

export default function Landing() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isWide = width >= 900;

  return (
    <MarketingLayout>
      <SeoHead
        title="Fitro — Understanding first. Memorization second."
        description="Fitro is an AI-powered study companion for medical and MD students. Every concept explained with a real analogy first, plain language second, and exam-level depth third."
        path="/"
      />

      {/* HERO */}
      <View style={[styles.hero, isWide && styles.heroWide]}>
        <View style={styles.heroLeft}>
          <View style={styles.eyebrowRow}>
            <View style={styles.eyebrowPill}>
              <View style={styles.eyebrowDot} />
              <Text style={styles.eyebrowText}>AI TUTOR FOR MEDICAL STUDENTS</Text>
            </View>
          </View>
          <Text style={[styles.heroH1, isWide && styles.heroH1Wide]}>
            <Text style={{ color: colors.text }}>Fitro.</Text>
            <Text style={{ color: colors.text }}>{'\n'}Explain any medical{'\n'}concept in </Text>
            <Text style={{ fontFamily: fonts.serif, fontStyle: 'italic' }}>easy language.</Text>
          </Text>
          <Text style={styles.heroSub}>
            An AI tutor for medical and MD students that turns hard syllabus concepts into a
            real-world analogy first, then rebuilds them at full clinical depth. So you actually
            understand — not just memorise.
          </Text>
          <View style={styles.heroCtas}>
            <Pressable
              testID="hero-cta-start"
              onPress={() => router.push('/get-started')}
              style={styles.primaryBtn}
            >
              <Text style={styles.primaryBtnText}>Start free trial</Text>
              <Ionicons name="arrow-forward" size={18} color={colors.onInverse} />
            </Pressable>
            <Pressable
              testID="hero-cta-pricing"
              onPress={() => router.push('/pricing')}
              style={styles.secondaryBtn}
            >
              <Text style={styles.secondaryBtnText}>See pricing</Text>
            </Pressable>
          </View>
          <View style={styles.trustRow}>
            <View style={styles.avatarStack}>
              {['A', 'F', 'P', 'R'].map((l, i) => (
                <View key={l} style={[styles.miniAvatar, { marginLeft: i === 0 ? 0 : -8, backgroundColor: ['#C87A5C', '#7A8B6F', '#4A5A6B', '#B48A5A'][i] }]}>
                  <Text style={styles.miniAvatarText}>{l}</Text>
                </View>
              ))}
            </View>
            <Text style={styles.trustText}>
              Trusted by med students preparing for MBBS · USMLE · PLAB · NEET-PG
            </Text>
          </View>
        </View>

        {isWide && (
          <View style={styles.heroRight}>
            <View style={styles.heroCardStack}>
              <View style={[styles.heroCardBack, shadows.cardLg]}>
                <Image source={{ uri: HERO_IMG }} style={styles.heroImg} contentFit="cover" />
                <View style={styles.heroCardOverlay}>
                  <Text style={styles.heroCardBadge}>LIVE EXPLANATION</Text>
                  <Text style={styles.heroCardTitle}>Frank-Starling mechanism</Text>
                </View>
              </View>
              <View style={[styles.floatCard, shadows.cardLg]}>
                <View style={styles.floatCardTop}>
                  <View style={styles.floatCardDot} />
                  <Text style={styles.floatCardEyebrow}>SIMPLE</Text>
                </View>
                <Text style={styles.floatCardBody}>
                  Think of the heart like a rubber band. Stretch it more before it snaps back, and it snaps back harder…
                </Text>
              </View>
              <View style={[styles.floatCardSmall, shadows.cardLg]}>
                <Ionicons name="checkmark-circle" size={16} color={colors.sage} />
                <Text style={styles.floatCardSmallText}>Analogy checked</Text>
              </View>
            </View>
          </View>
        )}
      </View>

      {/* Subject strip */}
      <ScrollReveal offset={80}>
        <View style={styles.subjectStrip}>
          <View style={[styles.subjectRow, isWide && { justifyContent: 'center' }]}>
            <Text style={styles.subjectLabel}>COVERS</Text>
            {SUBJECTS.map((s) => (
              <View key={s} style={styles.subjectChip}>
                <Text style={styles.subjectChipText}>{s}</Text>
              </View>
            ))}
          </View>
        </View>
      </ScrollReveal>

      {/* How it works */}
      <ScrollReveal offset={100}>
        <View style={[styles.section, isWide && styles.sectionWide]}>
          <Text style={styles.sectionEyebrow}>HOW WE EXPLAIN EVERY TOPIC</Text>
          <Text style={styles.sectionH2}>
            One structure. <Text style={{ fontStyle: 'italic', color: colors.textSecondary }}>Every time.</Text>
          </Text>
          <Text style={styles.sectionSub}>
            Every concept follows the same four-part flow. Simplicity first, then depth, then the
            exam points that actually get tested — plus a check-in that catches whether you actually got it.
          </Text>

          <View style={[styles.stepsGrid, isWide && styles.stepsGridWide]}>
            {STEPS.map((s, i) => (
              <View key={s.n} style={[styles.stepCard, shadows.card, i === 0 && styles.stepCardHi]}>
                <Text style={[styles.stepN, i === 0 && { color: colors.onInverse, opacity: 0.4 }]}>{s.n}</Text>
                <Text style={[styles.stepTitle, i === 0 && { color: colors.onInverse }]}>{s.title}</Text>
                <Text style={[styles.stepDesc, i === 0 && { color: '#DDD1BF' }]}>{s.desc}</Text>
              </View>
            ))}
          </View>
        </View>
      </ScrollReveal>

      {/* Sample explanation card */}
      <ScrollReveal offset={120}>
        <View style={[styles.section, isWide && styles.sectionWide, { paddingTop: 0 }]}>
          <View style={[styles.sampleCard, shadows.cardLg, isWide && { flexDirection: 'row' }]}>
            <View style={[styles.sampleLeft, isWide && { flex: 1.1, borderRightWidth: 1, borderBottomWidth: 0 }]}>
              <View style={styles.sampleTag}><View style={styles.sampleTagDot} /><Text style={styles.sampleTagText}>SIMPLE</Text></View>
              <Text style={styles.sampleTitle}>Frank-Starling mechanism</Text>
              <Text style={styles.sampleBody}>
                Think of the heart like a rubber band. If you stretch a rubber band a bit more before
                you let it go, it snaps back harder. Same with the heart — the more it fills, the
                stronger the squeeze on the next beat. That&apos;s how the heart automatically matches how
                much blood it pumps to how much blood is coming in.
              </Text>
            </View>
            <View style={[styles.sampleRight, isWide && { flex: 1 }]}>
              <View style={[styles.sampleTag, { backgroundColor: colors.text }]}>
                <View style={[styles.sampleTagDot, { backgroundColor: colors.onInverse }]} />
                <Text style={[styles.sampleTagText, { color: colors.onInverse }]}>MED-STUDENT</Text>
              </View>
              <Text style={styles.sampleTitle}>Same mechanism, deeper.</Text>
              <Text style={styles.sampleBody}>
                Back to the rubber band. Increased venous return raises left-ventricular
                end-diastolic volume — that&apos;s the pre-stretch. Sarcomeres near the optimal length
                generate more force per contraction, raising stroke volume. This intrinsic length-tension
                relationship is Frank-Starling: preload up → stroke volume up, independent of neural input.
              </Text>
            </View>
          </View>
        </View>
      </ScrollReveal>

      {/* Social proof */}
      <ScrollReveal offset={100}>
        <View style={[styles.section, styles.sectionAlt, isWide && styles.sectionWide]}>
          <Text style={styles.sectionEyebrow}>WHY STUDENTS STAY</Text>
          <Text style={styles.sectionH2}>Understanding, not just recall.</Text>

          <View style={[styles.testGrid, isWide && styles.testGridWide]}>
            {TESTIMONIALS.map((t) => (
              <View key={t.name} style={[styles.testCard, shadows.card]}>
                <View style={styles.testStars}>
                  {[0, 1, 2, 3, 4].map((i) => (
                    <Ionicons key={i} name="star" size={14} color={colors.accent} />
                  ))}
                </View>
                <Text style={styles.testQuote}>&ldquo;{t.quote}&rdquo;</Text>
                <View style={styles.testFoot}>
                  <View style={styles.testAvatar}><Text style={styles.testAvatarText}>{t.name[0]}</Text></View>
                  <View>
                    <Text style={styles.testName}>{t.name}</Text>
                    <Text style={styles.testRole}>{t.role}</Text>
                  </View>
                </View>
              </View>
            ))}
          </View>
        </View>
      </ScrollReveal>

      {/* CTA band */}
      <ScrollReveal offset={80}>
        <View style={[styles.section, isWide && styles.sectionWide]}>
          <View style={[styles.ctaBand, shadows.cardLg]}>
            <Text style={styles.ctaBandEyebrow}>READY TO ACTUALLY UNDERSTAND?</Text>
            <Text style={styles.ctaBandH2}>
              Start your free trial today.
            </Text>
            <Text style={styles.ctaBandSub}>
              Simple → Med-Student depth on every topic. Cancel anytime.
            </Text>
            <View style={styles.ctaBandActions}>
              <Pressable
                testID="cta-band-start"
                onPress={() => router.push('/get-started')}
                style={styles.ctaBandBtnPrimary}
              >
                <Text style={styles.ctaBandBtnPrimaryText}>Start free trial</Text>
                <Ionicons name="arrow-forward" size={18} color={colors.text} />
              </Pressable>
              <Pressable
                testID="cta-band-pricing"
                onPress={() => router.push('/pricing')}
                style={styles.ctaBandBtnGhost}
              >
                <Text style={styles.ctaBandBtnGhostText}>Compare plans</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </ScrollReveal>
    </MarketingLayout>
  );
}

const styles = StyleSheet.create({
  // HERO
  hero: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xxxxl,
    paddingBottom: spacing.xxxxl,
    gap: spacing.xxxl,
  },
  heroWide: {
    maxWidth: 1200,
    alignSelf: 'center',
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxxxl,
    paddingHorizontal: spacing.xxxl,
    paddingTop: 64,
    paddingBottom: 80,
  },
  heroLeft: { flex: 1.1, gap: spacing.lg },
  heroRight: { flex: 1 },
  eyebrowRow: { flexDirection: 'row' },
  eyebrowPill: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: colors.accentSoft,
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: radii.pill,
  },
  eyebrowDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.accentDeep },
  eyebrowText: { fontFamily: fonts.sansSemi, fontSize: 10, color: colors.accentDeep, letterSpacing: 1 },
  heroH1: {
    fontFamily: fonts.serifSemi, fontSize: 40, lineHeight: 46,
    color: colors.text, letterSpacing: -1.5,
  },
  heroH1Wide: { fontSize: 64, lineHeight: 70, letterSpacing: -2 },
  heroSub: {
    fontFamily: fonts.sans, fontSize: 17,
    color: colors.textSecondary, lineHeight: 28, maxWidth: 560,
  },
  heroCtas: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, marginTop: spacing.md },
  primaryBtn: {
    flexDirection: 'row', gap: 8, alignItems: 'center',
    backgroundColor: colors.text,
    paddingHorizontal: spacing.xxl, height: 54, borderRadius: radii.pill,
  },
  primaryBtnText: { fontFamily: fonts.sansSemi, fontSize: 16, color: colors.onInverse },
  secondaryBtn: {
    flexDirection: 'row', gap: 8, alignItems: 'center',
    backgroundColor: 'transparent',
    borderWidth: 1.5, borderColor: colors.borderStrong,
    paddingHorizontal: spacing.xxl, height: 54, borderRadius: radii.pill,
  },
  secondaryBtnText: { fontFamily: fonts.sansSemi, fontSize: 16, color: colors.text },

  trustRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.xl, flexWrap: 'wrap' },
  avatarStack: { flexDirection: 'row' },
  miniAvatar: {
    width: 28, height: 28, borderRadius: 14,
    borderWidth: 2, borderColor: colors.bg,
    alignItems: 'center', justifyContent: 'center',
  },
  miniAvatarText: { fontFamily: fonts.serifSemi, fontSize: 12, color: '#FFFFFF' },
  trustText: { flex: 1, fontFamily: fonts.sans, fontSize: type.caption, color: colors.textSecondary, minWidth: 200 },

  // Hero right card stack
  heroCardStack: { position: 'relative', aspectRatio: 4 / 5 },
  heroCardBack: {
    position: 'absolute', inset: 0 as any, top: 0, left: 0, right: 0, bottom: 0,
    borderRadius: radii.cardLg, overflow: 'hidden',
    backgroundColor: colors.bgElevated,
  },
  heroImg: { width: '100%', height: '100%' },
  heroCardOverlay: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    padding: spacing.xl,
    backgroundColor: 'rgba(28,27,24,0.6)',
    gap: 6,
  },
  heroCardBadge: { fontFamily: fonts.sansSemi, fontSize: 10, color: colors.accent, letterSpacing: 1.2 },
  heroCardTitle: { fontFamily: fonts.serifSemi, fontSize: 22, color: colors.onInverse, letterSpacing: -0.4 },

  floatCard: {
    position: 'absolute',
    bottom: -20, left: -20,
    width: 260,
    backgroundColor: colors.bgElevated,
    borderRadius: radii.card,
    padding: spacing.lg,
    gap: 6,
  },
  floatCardTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  floatCardDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.accent },
  floatCardEyebrow: { fontFamily: fonts.sansSemi, fontSize: 10, color: colors.accentDeep, letterSpacing: 1 },
  floatCardBody: { fontFamily: fonts.sans, fontSize: 13, color: colors.text, lineHeight: 20 },

  floatCardSmall: {
    position: 'absolute',
    top: 20, right: -14,
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: colors.bgElevated,
    paddingHorizontal: 12, paddingVertical: 8,
    borderRadius: radii.pill,
  },
  floatCardSmallText: { fontFamily: fonts.sansMedium, fontSize: 12, color: colors.text },

  // Subject strip
  subjectStrip: {
    borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.border,
    backgroundColor: colors.bgSecondary,
    paddingVertical: spacing.lg,
  },
  subjectRow: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    paddingHorizontal: spacing.xl, flexWrap: 'wrap',
  },
  subjectLabel: { fontFamily: fonts.sansSemi, fontSize: 10, color: colors.textTertiary, letterSpacing: 1.2, marginRight: 8 },
  subjectChip: {
    paddingHorizontal: 12, paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.bgElevated,
    borderWidth: 1, borderColor: colors.border,
  },
  subjectChipText: { fontFamily: fonts.sansMedium, fontSize: 12, color: colors.textSecondary },

  // Sections
  section: { paddingHorizontal: spacing.xl, paddingVertical: 72, gap: spacing.md },
  sectionAlt: { backgroundColor: colors.bgSecondary },
  sectionWide: { maxWidth: 1200, alignSelf: 'center', width: '100%', paddingHorizontal: spacing.xxxl },
  sectionEyebrow: { fontFamily: fonts.sansSemi, fontSize: 11, color: colors.accent, letterSpacing: 1.2 },
  sectionH2: {
    fontFamily: fonts.serifSemi, fontSize: 40, color: colors.text,
    letterSpacing: -1, lineHeight: 46, marginTop: spacing.sm,
  },
  sectionSub: {
    fontFamily: fonts.sans, fontSize: 17, color: colors.textSecondary,
    lineHeight: 28, maxWidth: 640, marginBottom: spacing.xxl,
  },

  stepsGrid: { gap: spacing.md, marginTop: spacing.xl },
  stepsGridWide: { flexDirection: 'row', flexWrap: 'wrap' },
  stepCard: {
    backgroundColor: colors.bgElevated,
    borderRadius: radii.cardLg,
    padding: 28,
    gap: spacing.md,
    flexBasis: '48%', flexGrow: 1, minWidth: 260,
    borderWidth: 1, borderColor: colors.border,
  },
  stepCardHi: { backgroundColor: colors.text, borderColor: colors.text },
  stepN: { fontFamily: fonts.serifSemi, fontSize: 14, color: colors.textTertiary, letterSpacing: 1 },
  stepTitle: { fontFamily: fonts.serifSemi, fontSize: 22, color: colors.text, letterSpacing: -0.4, lineHeight: 28 },
  stepDesc: { fontFamily: fonts.sans, fontSize: 14, color: colors.textSecondary, lineHeight: 22 },

  // Sample
  sampleCard: {
    backgroundColor: colors.bgElevated,
    borderRadius: radii.cardLg,
    overflow: 'hidden',
    borderWidth: 1, borderColor: colors.border,
    flexDirection: 'column',
  },
  sampleLeft: { padding: 32, gap: 12, borderBottomWidth: 1, borderColor: colors.border, borderRightColor: colors.border },
  sampleRight: { padding: 32, gap: 12, backgroundColor: '#F8F4EB' },
  sampleTag: {
    alignSelf: 'flex-start',
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: colors.accentSoft,
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: radii.pill,
  },
  sampleTagDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.accentDeep },
  sampleTagText: { fontFamily: fonts.sansSemi, fontSize: 10, color: colors.accentDeep, letterSpacing: 1 },
  sampleTitle: { fontFamily: fonts.serifSemi, fontSize: 22, color: colors.text, letterSpacing: -0.3 },
  sampleBody: { fontFamily: fonts.sans, fontSize: 15, color: colors.text, lineHeight: 25 },

  // Testimonials
  testGrid: { gap: spacing.md, marginTop: spacing.xl },
  testGridWide: { flexDirection: 'row' },
  testCard: {
    backgroundColor: colors.bgElevated,
    borderRadius: radii.cardLg,
    padding: spacing.xxl,
    gap: spacing.md,
    flex: 1,
    borderWidth: 1, borderColor: colors.border,
  },
  testStars: { flexDirection: 'row', gap: 2 },
  testQuote: { fontFamily: fonts.serif, fontSize: 17, color: colors.text, lineHeight: 26, letterSpacing: -0.2 },
  testFoot: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: spacing.sm },
  testAvatar: {
    width: 34, height: 34, borderRadius: 17,
    backgroundColor: colors.accent,
    alignItems: 'center', justifyContent: 'center',
  },
  testAvatarText: { fontFamily: fonts.serifSemi, fontSize: 15, color: colors.onInverse },
  testName: { fontFamily: fonts.sansSemi, fontSize: 14, color: colors.text },
  testRole: { fontFamily: fonts.sans, fontSize: 12, color: colors.textSecondary, marginTop: 1 },

  // CTA band
  ctaBand: {
    backgroundColor: colors.text,
    borderRadius: radii.cardLg,
    padding: 48,
    gap: spacing.md,
    alignItems: 'center',
  },
  ctaBandEyebrow: { fontFamily: fonts.sansSemi, fontSize: 11, color: colors.accent, letterSpacing: 1.2 },
  ctaBandH2: { fontFamily: fonts.serifSemi, fontSize: 40, color: colors.onInverse, textAlign: 'center', letterSpacing: -1, lineHeight: 46 },
  ctaBandSub: { fontFamily: fonts.sans, fontSize: 16, color: '#B8B0A2', textAlign: 'center' },
  ctaBandActions: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.md, flexWrap: 'wrap', justifyContent: 'center' },
  ctaBandBtnPrimary: {
    flexDirection: 'row', gap: 8, alignItems: 'center',
    backgroundColor: colors.onInverse,
    paddingHorizontal: spacing.xxl, height: 54, borderRadius: radii.pill,
  },
  ctaBandBtnPrimaryText: { fontFamily: fonts.sansSemi, fontSize: 16, color: colors.text },
  ctaBandBtnGhost: {
    paddingHorizontal: spacing.xxl, height: 54, borderRadius: radii.pill,
    borderWidth: 1.5, borderColor: '#3F3D38',
    alignItems: 'center', justifyContent: 'center',
  },
  ctaBandBtnGhostText: { fontFamily: fonts.sansSemi, fontSize: 16, color: colors.onInverse },
});
