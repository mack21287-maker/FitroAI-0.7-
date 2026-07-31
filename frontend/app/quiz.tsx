import { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Pressable, ActivityIndicator, ScrollView } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { colors, spacing, radii, type, fonts, shadows } from '@/src/theme';
import { api } from '@/src/api';
import { getUserId } from '@/src/user';

export default function Quiz() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { topic_id } = useLocalSearchParams<{ topic_id?: string }>();
  const [uid, setUid] = useState('');
  const [item, setItem] = useState<any>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{ correct: boolean; correct_option: number; explanation: string; new_mastery: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [count, setCount] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const startedRef = useRef<number>(Date.now());

  const loadNext = async () => {
    setLoading(true);
    setSelected(null);
    setFeedback(null);
    try {
      const u = uid || (await getUserId());
      if (!uid) setUid(u);
      const q = await api.quizNext(u, topic_id);
      setItem(q);
      startedRef.current = Date.now();
    } catch {
      setItem(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadNext(); }, []);

  const choose = async (i: number) => {
    if (selected !== null || !item) return;
    setSelected(i);
    const timeMs = Date.now() - startedRef.current;
    try {
      const res = await api.quizAttempt({
        user_id: uid, quiz_item_id: item.id,
        selected_option: i, time_taken_ms: timeMs,
      });
      setFeedback(res);
      setCount((c) => c + 1);
      if (res.correct) setCorrectCount((c) => c + 1);
    } catch {}
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.center}><ActivityIndicator color={colors.accent} /></View>
      </SafeAreaView>
    );
  }

  if (!item) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} testID="quiz-close" hitSlop={12}>
            <Feather name="x" size={22} color={colors.text} />
          </Pressable>
        </View>
        <View style={styles.center}>
          <Text style={styles.h1}>You've caught up!</Text>
          <Text style={styles.sub}>No more items right now. Try a topic or come back later.</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} testID="quiz-close" hitSlop={12} style={styles.closeBtn}>
          <Feather name="x" size={20} color={colors.text} />
        </Pressable>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Adaptive quiz</Text>
          <Text style={styles.headerSub} testID="quiz-progress">
            {correctCount}/{count} correct · tier {item.difficulty}
          </Text>
        </View>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        <View style={[styles.questionCard, shadows.card]}>
          <Text style={styles.questionEyebrow}>Question</Text>
          <Text style={styles.question} testID="quiz-question">{item.question}</Text>
        </View>
        <View style={{ gap: spacing.md, marginTop: spacing.xl }}>
          {item.options.map((opt: string, i: number) => {
            const isSel = selected === i;
            const isRight = feedback && i === feedback.correct_option;
            const isWrongPick = feedback && isSel && !feedback.correct;
            return (
              <Pressable
                key={i}
                testID={`quiz-option-${i}`}
                onPress={() => choose(i)}
                disabled={selected !== null}
                style={[
                  styles.option,
                  shadows.soft,
                  isSel && !feedback && styles.optionSel,
                  isRight && styles.optionRight,
                  isWrongPick && styles.optionWrong,
                ]}
              >
                <View style={[
                  styles.optionMark,
                  isRight && { backgroundColor: colors.sage },
                  isWrongPick && { backgroundColor: colors.error },
                ]}>
                  {isRight && <Feather name="check" size={14} color={colors.onInverse} />}
                  {isWrongPick && <Feather name="x" size={14} color={colors.onInverse} />}
                  {!feedback && isSel && <View style={styles.optionDot} />}
                </View>
                <Text style={styles.optionText}>{opt}</Text>
              </Pressable>
            );
          })}
        </View>

        {feedback && (
          <View style={[styles.explainBox, shadows.card]} testID="quiz-explanation">
            <View style={styles.explainHeader}>
              <Feather
                name={feedback.correct ? 'check-circle' : 'info'}
                size={16}
                color={feedback.correct ? colors.sage : colors.error}
              />
              <Text style={[styles.explainLabel, { color: feedback.correct ? colors.sage : colors.error }]}>
                {feedback.correct ? 'Correct' : 'Not quite'}
              </Text>
            </View>
            <Text style={styles.explainText}>{feedback.explanation}</Text>
            <Text style={styles.masteryLine}>Mastery updated to {feedback.new_mastery}%</Text>
          </View>
        )}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]}>
        <Pressable
          testID="quiz-next"
          onPress={loadNext}
          disabled={!feedback}
          style={[styles.primaryBtn, !feedback && { opacity: 0.35 }]}
        >
          <Text style={styles.primaryBtnText}>Next question</Text>
          <Feather name="arrow-right" size={18} color={colors.onInverse} />
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  h1: { fontFamily: fonts.serifSemi, fontSize: type.h2, color: colors.text, textAlign: 'center', letterSpacing: -0.5 },
  sub: { fontFamily: fonts.sans, fontSize: type.bodySm, color: colors.textSecondary, marginTop: spacing.sm, textAlign: 'center' },
  header: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
  },
  closeBtn: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: colors.bgElevated,
    alignItems: 'center', justifyContent: 'center', ...shadows.soft,
  },
  headerCenter: { flex: 1, alignItems: 'center' },
  headerTitle: { fontFamily: fonts.sansSemi, fontSize: type.bodySm, color: colors.text },
  headerSub: { fontFamily: fonts.sans, fontSize: 11, color: colors.textSecondary, marginTop: 2 },
  body: { padding: spacing.xl, paddingBottom: spacing.xxxl },

  questionCard: { backgroundColor: colors.bgElevated, borderRadius: radii.cardLg, padding: spacing.xxl },
  questionEyebrow: { fontFamily: fonts.sansMedium, fontSize: 11, color: colors.accent, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: spacing.md },
  question: { fontFamily: fonts.serifSemi, fontSize: 24, color: colors.text, lineHeight: 32, letterSpacing: -0.3 },

  option: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md,
    padding: spacing.xl, borderRadius: radii.card, backgroundColor: colors.bgElevated,
  },
  optionSel: { backgroundColor: colors.accentSoft },
  optionRight: { backgroundColor: colors.sageSoft },
  optionWrong: { backgroundColor: '#F9E4E1' },
  optionMark: {
    width: 24, height: 24, borderRadius: 12, backgroundColor: colors.bgSecondary,
    alignItems: 'center', justifyContent: 'center',
  },
  optionDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.accent },
  optionText: { flex: 1, fontFamily: fonts.sans, fontSize: type.body, color: colors.text, lineHeight: 24 },
  explainBox: {
    marginTop: spacing.xl, backgroundColor: colors.bgElevated, borderRadius: radii.card,
    padding: spacing.xl,
  },
  explainHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: spacing.sm },
  explainLabel: { fontFamily: fonts.sansSemi, fontSize: type.bodySm },
  explainText: { fontFamily: fonts.sans, fontSize: type.bodySm, color: colors.text, lineHeight: 24 },
  masteryLine: { fontFamily: fonts.sansMedium, fontSize: type.caption, color: colors.textSecondary, marginTop: spacing.md },
  footer: {
    paddingHorizontal: spacing.xl, paddingTop: spacing.md, backgroundColor: colors.bg,
  },
  primaryBtn: {
    flexDirection: 'row', gap: spacing.sm, height: 56, borderRadius: radii.button,
    backgroundColor: colors.text, alignItems: 'center', justifyContent: 'center',
  },
  primaryBtnText: { fontFamily: fonts.sansSemi, color: colors.onInverse, fontSize: type.body },
});
