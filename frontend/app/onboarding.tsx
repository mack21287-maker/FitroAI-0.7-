import { useState } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, spacing, radii, type, fonts, shadows, APP_NAME } from '@/src/theme';
import { api } from '@/src/api';
import { getUserId, setOnboarded } from '@/src/user';

const HERO = 'https://images.unsplash.com/photo-1560626833-1ef263dc356c?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjAzMjd8MHwxfHNlYXJjaHwyfHxtZWRpY2FsJTIwc3R1ZGVudCUyMHN0dWR5aW5nJTIwaXBhZCUyMGNvZmZlZSUyMGNhbG18ZW58MHx8fHwxNzg0NzUwNzk5fDA&ixlib=rb-4.1.0&q=85';

const EXAMS = ['MBBS Prof', 'NEET-PG', 'USMLE Step 1', 'USMLE Step 2', 'PLAB', 'General MBBS'];
const LEVELS: { id: 'student' | 'resident' | 'professional'; label: string; desc: string }[] = [
  { id: 'student', label: 'Medical student', desc: '1st–4th year MBBS' },
  { id: 'resident', label: 'Intern / Resident', desc: 'PG or internship' },
  { id: 'professional', label: 'Practicing professional', desc: 'Continuing education' },
];
const DAILY = [15, 30, 45, 60, 90];

export default function Onboarding() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState(0);
  const [exam, setExam] = useState('General MBBS');
  const [level, setLevel] = useState<'student' | 'resident' | 'professional'>('student');
  const [minutes, setMinutes] = useState(30);
  const [notify, setNotify] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const next = () => setStep((s) => Math.min(3, s + 1));
  const back = () => setStep((s) => Math.max(0, s - 1));

  const finish = async () => {
    setSubmitting(true);
    try {
      const uid = await getUserId();
      // Send the device's IANA timezone so the backend can respect the
      // user's local quiet-hours window (10pm–8am in their tz).
      let tz: string | undefined;
      try {
        tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      } catch {}
      await api.onboard({
        user_id: uid, level, target_exam: exam,
        daily_minutes: minutes, notifications_opt_in: notify,
        timezone: tz,
      });
      await setOnboarded(true);
      router.replace('/auth');
    } catch {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.bg }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.heroWrap}>
        <Image source={{ uri: HERO }} style={styles.hero} contentFit="cover" />
        <LinearGradient colors={['rgba(250,248,243,0)', colors.bg]} style={styles.heroFade} />
        <SafeAreaView edges={['top']} style={styles.progressBar}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Image
              source={require('../assets/images/fitro-logo-transparent.png')}
              style={{ width: 24, height: 24 }}
              contentFit="contain"
            />
            <Text style={styles.brand}>{APP_NAME}</Text>
          </View>
          <View style={styles.dots}>
            {[0, 1, 2, 3].map((i) => (
              <View
                key={i}
                style={[styles.dot, i <= step && styles.dotActive]}
                testID={`onboarding-dot-${i}`}
              />
            ))}
          </View>
        </SafeAreaView>
      </View>

      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        {step === 0 && (
          <View testID="onboarding-step-exam">
            <Text style={styles.eyebrow}>Step 1 of 4</Text>
            <Text style={styles.h1}>Which exam are you preparing for?</Text>
            <Text style={styles.sub}>Pick the one closest to your syllabus. You can change this later.</Text>
            <View style={styles.stackGap}>
              {EXAMS.map((e) => (
                <Pressable
                  key={e}
                  testID={`exam-option-${e}`}
                  onPress={() => setExam(e)}
                  style={[styles.selectRow, exam === e && styles.selectRowActive, shadows.soft]}
                >
                  <Text style={[styles.selectText, exam === e && styles.selectTextActive]}>{e}</Text>
                  {exam === e && <Feather name="check" size={18} color={colors.accent} />}
                </Pressable>
              ))}
            </View>
          </View>
        )}

        {step === 1 && (
          <View testID="onboarding-step-level">
            <Text style={styles.eyebrow}>Step 2 of 4</Text>
            <Text style={styles.h1}>Where are you in your journey?</Text>
            <View style={styles.stackGap}>
              {LEVELS.map((l) => (
                <Pressable
                  key={l.id}
                  testID={`level-option-${l.id}`}
                  onPress={() => setLevel(l.id)}
                  style={[styles.selectRow, level === l.id && styles.selectRowActive, shadows.soft]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.selectText, level === l.id && styles.selectTextActive]}>{l.label}</Text>
                    <Text style={styles.selectDesc}>{l.desc}</Text>
                  </View>
                  {level === l.id && <Feather name="check" size={18} color={colors.accent} />}
                </Pressable>
              ))}
            </View>
          </View>
        )}

        {step === 2 && (
          <View testID="onboarding-step-time">
            <Text style={styles.eyebrow}>Step 3 of 4</Text>
            <Text style={styles.h1}>How much time can you study daily?</Text>
            <Text style={styles.sub}>We'll pace your reviews to fit that window.</Text>
            <View style={styles.chipsWrap}>
              {DAILY.map((m) => (
                <Pressable
                  key={m}
                  testID={`minutes-option-${m}`}
                  onPress={() => setMinutes(m)}
                  style={[styles.chip, minutes === m && styles.chipActive]}
                >
                  <Text style={[styles.chipText, minutes === m && styles.chipTextActive]}>{m} min</Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}

        {step === 3 && (
          <View testID="onboarding-step-notify">
            <Text style={styles.eyebrow}>Step 4 of 4</Text>
            <Text style={styles.h1}>Gentle reminders?</Text>
            <Text style={styles.sub}>
              Visual-only. No red badges, no guilt trips. Just a quiet nudge at your chosen time.
            </Text>
            <View style={styles.stackGap}>
              <Pressable
                testID="notify-yes"
                onPress={() => setNotify(true)}
                style={[styles.selectRow, notify && styles.selectRowActive, shadows.soft]}
              >
                <Text style={[styles.selectText, notify && styles.selectTextActive]}>Yes, remind me</Text>
                {notify && <Feather name="check" size={18} color={colors.accent} />}
              </Pressable>
              <Pressable
                testID="notify-no"
                onPress={() => setNotify(false)}
                style={[styles.selectRow, !notify && styles.selectRowActive, shadows.soft]}
              >
                <Text style={[styles.selectText, !notify && styles.selectTextActive]}>Not right now</Text>
                {!notify && <Feather name="check" size={18} color={colors.accent} />}
              </Pressable>
            </View>
          </View>
        )}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]}>
        {step > 0 && (
          <Pressable testID="onboarding-back" onPress={back} style={styles.backBtn}>
            <Feather name="arrow-left" size={20} color={colors.text} />
          </Pressable>
        )}
        {step < 3 ? (
          <Pressable testID="onboarding-next" onPress={next} style={styles.primaryBtn}>
            <Text style={styles.primaryBtnText}>Continue</Text>
          </Pressable>
        ) : (
          <Pressable
            testID="onboarding-finish"
            onPress={finish}
            disabled={submitting}
            style={[styles.primaryBtn, submitting && { opacity: 0.6 }]}
          >
            <Text style={styles.primaryBtnText}>{submitting ? 'Setting up…' : 'Start learning'}</Text>
          </Pressable>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  heroWrap: { height: 240, position: 'relative' },
  hero: { width: '100%', height: '100%' },
  heroFade: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 120 },
  progressBar: {
    position: 'absolute', top: 0, left: 0, right: 0,
    paddingHorizontal: spacing.xl, paddingTop: spacing.md,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  brand: { fontFamily: fonts.serifSemi, fontSize: 20, color: colors.onInverse, letterSpacing: -0.3, textShadowColor: 'rgba(0,0,0,0.3)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 4 },
  dots: { flexDirection: 'row', gap: 6 },
  dot: { width: 22, height: 4, borderRadius: 2, backgroundColor: 'rgba(250,248,243,0.4)' },
  dotActive: { backgroundColor: colors.accent },
  body: { paddingHorizontal: spacing.xl, paddingTop: spacing.xxl, paddingBottom: spacing.xxxxl },
  eyebrow: { fontFamily: fonts.sansMedium, fontSize: type.caption, color: colors.accent, letterSpacing: 1, textTransform: 'uppercase', marginBottom: spacing.md },
  h1: { fontFamily: fonts.serifSemi, fontSize: type.h2, color: colors.text, lineHeight: 36, marginBottom: spacing.md, letterSpacing: -0.5 },
  sub: { fontFamily: fonts.sans, fontSize: type.body, color: colors.textSecondary, lineHeight: 26, marginBottom: spacing.xxl, maxWidth: 340 },
  stackGap: { gap: spacing.md },
  selectRow: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md,
    paddingVertical: spacing.xl, paddingHorizontal: spacing.xl,
    backgroundColor: colors.bgElevated, borderRadius: radii.card,
  },
  selectRowActive: { backgroundColor: colors.accentSoft },
  selectText: { fontFamily: fonts.sansMedium, fontSize: type.body, color: colors.text, flex: 1 },
  selectTextActive: { color: colors.accentDeep, fontFamily: fonts.sansSemi },
  selectDesc: { fontFamily: fonts.sans, fontSize: type.caption, color: colors.textSecondary, marginTop: 2 },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    paddingVertical: spacing.md, paddingHorizontal: spacing.lg,
    borderRadius: radii.pill, backgroundColor: colors.bgSecondary,
  },
  chipActive: { backgroundColor: colors.accent },
  chipText: { fontFamily: fonts.sansMedium, fontSize: type.bodySm, color: colors.textSecondary },
  chipTextActive: { color: colors.onInverse },
  footer: {
    flexDirection: 'row', gap: spacing.md, paddingHorizontal: spacing.xl, paddingTop: spacing.md,
    backgroundColor: colors.bg,
  },
  backBtn: {
    width: 56, height: 56, borderRadius: radii.button,
    backgroundColor: colors.bgElevated,
    alignItems: 'center', justifyContent: 'center',
    ...shadows.soft,
  },
  primaryBtn: {
    flex: 1, height: 56, borderRadius: radii.button, backgroundColor: colors.text,
    alignItems: 'center', justifyContent: 'center',
  },
  primaryBtnText: { fontFamily: fonts.sansSemi, color: colors.onInverse, fontSize: type.body },
});
