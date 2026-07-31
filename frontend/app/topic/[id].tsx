import { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator, useWindowDimensions, Platform } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, radii, type, fonts, shadows } from '@/src/theme';
import { api } from '@/src/api';
import { getUserId } from '@/src/user';
import {
  StreamingText, HighlightedText, ThinkingIndicator, RevealSection,
} from '@/src/components/ai/StreamingText';
import { ShareCard } from '@/src/components/share/ShareCard';
import { captureAndShareConceptCard } from '@/src/components/share/captureAndShare';

type Stage = 'thinking' | 'streaming' | 'done';

export default function TopicDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isWide = width >= 900;
  const [topic, setTopic] = useState<any>(null);
  const [explain, setExplain] = useState<any>(null);
  const [mode, setMode] = useState<'simple' | 'med'>('simple');
  const [bookmarked, setBookmarked] = useState(false);
  const [stage, setStage] = useState<Stage>('thinking');
  const [paused, setPaused] = useState(false);
  const [analogyDone, setAnalogyDone] = useState(false);
  const [simpleDone, setSimpleDone] = useState(false);
  const [medDone, setMedDone] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [shareToast, setShareToast] = useState<string | null>(null);
  const shareCardRef = useRef<View>(null);

  const shareAnalogy = async () => {
    if (!explain?.analogy || !topic || sharing) return;
    setSharing(true);
    setShareToast(null);
    try {
      const webNode =
        Platform.OS === 'web' && shareCardRef.current
          ? ((shareCardRef.current as any) as HTMLElement)
          : null;
      const res = await captureAndShareConceptCard({
        viewRef: shareCardRef.current,
        webNode,
        fileName: `fitro-${(topic.name || 'concept').toLowerCase().replace(/\s+/g, '-')}`,
        shareTitle: `${topic.name} — Fitro`,
        shareText: `${topic.name} explained by Fitro — fitro.co.in`,
      });
      if (res.ok) {
        setShareToast(res.reason === 'downloaded' ? 'Image downloaded' : 'Shared');
      } else {
        setShareToast("Couldn't share right now");
      }
    } catch {
      setShareToast("Couldn't share right now");
    } finally {
      setSharing(false);
      setTimeout(() => setShareToast(null), 2400);
    }
  };

  useEffect(() => {
    (async () => {
      let fetched: any = null;
      try {
        fetched = await api.topic(id as string);
        setTopic(fetched);
      } catch {}
      // Log this topic-open as an activity event (drives streak + study time
      // AND the "Continue where you left off" list on Home).
      try {
        const uid = await getUserId();
        api.logActivity({
          user_id: uid,
          kind: 'topic',
          seconds: 60,
          topic_id: id as string,
          topic_name: fetched?.name,
          topic_specialty: fetched?.specialty,
        }).catch(() => {});
      } catch {}
      setStage('thinking');
      try {
        const e = await api.topicExplain(id as string);
        setExplain(e);
        setStage('streaming');
      } catch {
        setStage('done');
      }
    })();
  }, [id]);

  // When user switches mode after both were already streamed once, don't re-stream
  const [modeStreamed, setModeStreamed] = useState<{ simple: boolean; med: boolean }>({ simple: false, med: false });
  useEffect(() => {
    if (simpleDone) setModeStreamed((s) => ({ ...s, simple: true }));
  }, [simpleDone]);
  useEffect(() => {
    if (medDone) setModeStreamed((s) => ({ ...s, med: true }));
  }, [medDone]);

  const bookmark = async () => {
    if (!topic) return;
    const uid = await getUserId();
    await api.addBookmark({
      user_id: uid, item_id: topic.id, item_type: 'topic',
      title: topic.name, subtitle: topic.summary,
    });
    setBookmarked(true);
  };

  const stopStreaming = () => {
    setPaused(true);
    setStage('done');
  };

  const allSectionsDone = simpleDone && medDone;
  useEffect(() => {
    if (allSectionsDone && stage === 'streaming') setStage('done');
  }, [allSectionsDone, stage]);

  if (!topic) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
        <View style={styles.center}><ActivityIndicator color={colors.accent} /></View>
      </SafeAreaView>
    );
  }

  const bodyText = mode === 'simple' ? explain?.simple : explain?.med_student;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} testID="topic-back" style={styles.iconBtn} hitSlop={12}>
          <Ionicons name="chevron-back" size={22} color={colors.text} />
        </Pressable>
        <View style={{ flex: 1 }} />
        {stage === 'streaming' && (
          <Pressable onPress={stopStreaming} testID="topic-stop" style={styles.stopBtn} hitSlop={8}>
            <View style={styles.stopSquare} />
            <Text style={styles.stopText}>Stop</Text>
          </Pressable>
        )}
        <Pressable onPress={bookmark} testID="topic-bookmark" style={[styles.iconBtn, { marginLeft: 8 }]} hitSlop={12}>
          <Ionicons name={bookmarked ? 'bookmark' : 'bookmark-outline'} size={20} color={bookmarked ? colors.accent : colors.text} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={[styles.body, isWide && styles.bodyWide]}>
        <Text style={styles.eyebrow}>{topic.specialty}</Text>
        <Text style={styles.h1}>{topic.name}</Text>
        <Text style={styles.summary}>{topic.summary}</Text>

        {/* Depth toggle */}
        <View style={styles.toggleWrap} testID="topic-mode-toggle">
          <View style={styles.toggle}>
            <Pressable
              testID="topic-mode-simple"
              onPress={() => setMode('simple')}
              style={[styles.toggleBtn, mode === 'simple' && styles.toggleBtnActive]}
            >
              <Text style={[styles.toggleText, mode === 'simple' && styles.toggleTextActive]}>Simple</Text>
            </Pressable>
            <Pressable
              testID="topic-mode-med"
              onPress={() => setMode('med')}
              style={[styles.toggleBtn, mode === 'med' && styles.toggleBtnActive]}
            >
              <Text style={[styles.toggleText, mode === 'med' && styles.toggleTextActive]}>Med-Student</Text>
            </Pressable>
          </View>
        </View>

        {/* Thinking */}
        {stage === 'thinking' && (
          <View style={[styles.thinkingCard, shadows.card]} testID="topic-thinking">
            <ThinkingIndicator />
          </View>
        )}

        {/* Explanation content */}
        {explain && (
          <>
            {/* Analogy + Simple explanation (revealed together) */}
            <RevealSection visible={true} testID="topic-analogy-block">
              <View style={[styles.analogyCard, shadows.card]}>
                <View style={styles.analogyPill}>
                  <Ionicons name="bulb" size={12} color={colors.accentDeep} />
                  <Text style={styles.analogyPillText}>THE ANALOGY</Text>
                </View>
                <StreamingText
                  text={explain.analogy}
                  style={styles.analogyText}
                  wordsPerSecond={60}
                  paused={paused}
                  onDone={() => setAnalogyDone(true)}
                  testID="analogy-stream"
                />

                {(analogyDone || paused) && (
                  <View style={styles.shareRow}>
                    <Pressable
                      testID="analogy-share-btn"
                      onPress={shareAnalogy}
                      disabled={sharing}
                      style={({ pressed }) => [
                        styles.shareBtn,
                        (pressed || sharing) && { opacity: 0.75 },
                      ]}
                    >
                      {sharing ? (
                        <ActivityIndicator size="small" color={colors.text} />
                      ) : (
                        <Ionicons name="share-outline" size={16} color={colors.text} />
                      )}
                      <Text style={styles.shareBtnText}>
                        {sharing ? 'Preparing…' : 'Save / Share'}
                      </Text>
                    </Pressable>
                    {!!shareToast && (
                      <Text style={styles.shareToast} testID="analogy-share-toast">
                        {shareToast}
                      </Text>
                    )}
                  </View>
                )}
              </View>
            </RevealSection>

            {/* Simple / Med body */}
            <RevealSection visible={analogyDone || modeStreamed[mode]} delay={120} testID={`topic-body-${mode}`}>
              <View style={[styles.explainCard, shadows.card]}>
                <Text style={styles.bodyEyebrow}>
                  {mode === 'simple' ? 'IN PLAIN WORDS' : 'MED-STUDENT DEPTH'}
                </Text>
                {mode === 'simple' ? (
                  modeStreamed.simple ? (
                    <HighlightedText text={explain.simple} style={styles.bodyText} />
                  ) : (
                    <StreamingText
                      text={explain.simple}
                      style={styles.bodyText}
                      wordsPerSecond={55}
                      paused={paused}
                      onDone={() => setSimpleDone(true)}
                      testID="simple-stream"
                    />
                  )
                ) : (
                  modeStreamed.med ? (
                    <HighlightedText text={explain.med_student} style={styles.bodyText} />
                  ) : (
                    <StreamingText
                      text={explain.med_student}
                      style={styles.bodyText}
                      wordsPerSecond={55}
                      paused={paused}
                      onDone={() => setMedDone(true)}
                      testID="med-stream"
                    />
                  )
                )}
              </View>
            </RevealSection>

            {/* Pre-warm the other mode invisibly so switching feels instant, but only after current mode is done */}
            {mode === 'simple' && simpleDone && !medDone && (
              <View style={{ opacity: 0, height: 0 }} pointerEvents="none">
                <StreamingText
                  text={explain.med_student}
                  wordsPerSecond={55}
                  paused={paused}
                  onDone={() => setMedDone(true)}
                />
              </View>
            )}
            {mode === 'med' && medDone && !simpleDone && (
              <View style={{ opacity: 0, height: 0 }} pointerEvents="none">
                <StreamingText
                  text={explain.simple}
                  wordsPerSecond={55}
                  paused={paused}
                  onDone={() => setSimpleDone(true)}
                />
              </View>
            )}

            {/* High-yield */}
            <RevealSection visible={allSectionsDone || paused} delay={200} testID="topic-highyield-block">
              <View style={[styles.hyCard, shadows.card]}>
                <View style={styles.hyHeader}>
                  <View style={styles.hyIcon}>
                    <Ionicons name="flash" size={16} color={colors.onInverse} />
                  </View>
                  <Text style={styles.hyTitle}>High-Yield</Text>
                </View>
                {explain.high_yield?.map((p: string, i: number) => (
                  <View key={i} style={styles.hyItem}>
                    <View style={styles.hyBullet}><Text style={styles.hyBulletText}>{i + 1}</Text></View>
                    <HighlightedText text={p} style={styles.hyItemText} />
                  </View>
                ))}
                {!!explain.trap && (
                  <View style={styles.trapBox}>
                    <View style={styles.trapHeader}>
                      <Ionicons name="warning" size={14} color={colors.error} />
                      <Text style={styles.trapLabel}>Common trap</Text>
                    </View>
                    <HighlightedText text={explain.trap} style={styles.trapText} />
                  </View>
                )}
              </View>
            </RevealSection>

            {!!explain.check_in && (
              <RevealSection visible={allSectionsDone || paused} delay={340} testID="topic-checkin">
                <View style={[styles.checkInCard, shadows.card]}>
                  <View style={styles.checkInHeader}>
                    <Ionicons name="help-circle" size={18} color={colors.accent} />
                    <Text style={styles.checkInLabel}>Quick check</Text>
                  </View>
                  <Text style={styles.checkInText}>{explain.check_in}</Text>
                </View>
              </RevealSection>
            )}
          </>
        )}

        <View style={styles.disclaimer}>
          <Ionicons name="information-circle-outline" size={12} color={colors.textSecondary} />
          <Text style={styles.disclaimerText}>
            Exam-prep content only — verify against current guidelines before clinical use.
          </Text>
        </View>
      </ScrollView>

      {/* Off-screen ShareCard host — used by react-native-view-shot / html-to-image */}
      {explain?.analogy && (
        <View pointerEvents="none" style={styles.shareCardHost} testID="share-card-host">
          <ShareCard
            ref={shareCardRef}
            topicName={topic.name}
            specialty={topic.specialty || ''}
            analogy={explain.analogy}
          />
        </View>
      )}

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]}>
        <Pressable
          testID="topic-open-tutor"
          onPress={() => router.push('/(tabs)/tutor')}
          style={styles.ghostBtn}
        >
          <Ionicons name="chatbubbles-outline" size={18} color={colors.text} />
          <Text style={styles.ghostBtnText}>Ask</Text>
        </Pressable>
        <Pressable
          testID="topic-take-quiz"
          onPress={() => router.replace({ pathname: '/quiz', params: { topic_id: topic.id } })}
          style={styles.primaryBtn}
        >
          <Text style={styles.primaryBtnText}>Take quiz</Text>
          <Ionicons name="arrow-forward" size={18} color={colors.onInverse} />
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.xl, paddingVertical: spacing.md, gap: 8 },
  iconBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.bgSecondary, alignItems: 'center', justifyContent: 'center' },
  stopBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    height: 36, paddingHorizontal: 14, borderRadius: 18,
    backgroundColor: colors.text,
  },
  stopSquare: { width: 8, height: 8, borderRadius: 2, backgroundColor: colors.onInverse },
  stopText: { fontFamily: fonts.sansSemi, fontSize: 13, color: colors.onInverse },

  body: { padding: spacing.xl, paddingBottom: spacing.xxxxl },
  bodyWide: { maxWidth: 720, alignSelf: 'center', width: '100%' },
  eyebrow: { fontFamily: fonts.sansMedium, fontSize: type.caption, color: colors.accent, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: spacing.sm },
  h1: { fontFamily: fonts.serifSemi, fontSize: 34, color: colors.text, letterSpacing: -0.8, lineHeight: 40, marginBottom: spacing.md },
  summary: { fontFamily: fonts.sans, fontSize: type.body, color: colors.textSecondary, lineHeight: 27, marginBottom: spacing.xl },

  toggleWrap: { alignItems: 'center', marginBottom: spacing.lg, marginTop: spacing.sm },
  toggle: { flexDirection: 'row', backgroundColor: colors.bgSecondary, borderRadius: radii.pill, padding: 4, gap: 4 },
  toggleBtn: { paddingHorizontal: spacing.xl, paddingVertical: 10, borderRadius: radii.pill },
  toggleBtnActive: { backgroundColor: colors.accent },
  toggleText: { fontFamily: fonts.sansMedium, fontSize: type.bodySm, color: colors.textSecondary },
  toggleTextActive: { color: colors.onInverse, fontFamily: fonts.sansSemi },

  thinkingCard: {
    backgroundColor: colors.bgElevated, borderRadius: radii.card,
    padding: spacing.xl, marginBottom: spacing.md,
  },

  analogyCard: { backgroundColor: colors.accentSoft, borderRadius: radii.card, padding: spacing.xl, marginBottom: spacing.md, gap: spacing.md },
  analogyPill: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', backgroundColor: 'rgba(255,255,255,0.5)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: radii.pill },
  analogyPillText: { fontFamily: fonts.sansSemi, fontSize: 10, color: colors.accentDeep, letterSpacing: 0.8 },
  analogyText: { fontFamily: fonts.serif, fontSize: 20, color: colors.text, lineHeight: 28, letterSpacing: -0.2 },
  shareRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.sm },
  shareBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    alignSelf: 'flex-start',
    paddingHorizontal: 16, paddingVertical: 10,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255,255,255,0.75)',
    borderWidth: 1, borderColor: 'rgba(28,27,24,0.08)',
  },
  shareBtnText: { fontFamily: fonts.sansSemi, fontSize: 13, color: colors.text },
  shareToast: { fontFamily: fonts.sansMedium, fontSize: 12, color: colors.accentDeep },
  shareCardHost: {
    position: 'absolute',
    left: -10000, top: 0,
    width: 1080, height: 1080,
    opacity: 1,
  },

  explainCard: { backgroundColor: colors.bgElevated, borderRadius: radii.card, padding: spacing.xl, marginBottom: spacing.md },
  bodyEyebrow: { fontFamily: fonts.sansSemi, fontSize: 11, color: colors.accent, letterSpacing: 0.8, marginBottom: spacing.md },
  bodyText: { fontFamily: fonts.sans, fontSize: type.body, color: colors.text, lineHeight: 28 },

  hyCard: { backgroundColor: colors.bgElevated, borderRadius: radii.card, padding: spacing.xl, marginBottom: spacing.md, gap: spacing.md },
  hyHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: spacing.sm },
  hyIcon: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  hyTitle: { fontFamily: fonts.serifSemi, fontSize: 20, color: colors.text, letterSpacing: -0.3 },
  hyItem: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  hyBullet: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
  hyBulletText: { fontFamily: fonts.sansSemi, fontSize: 11, color: colors.accentDeep },
  hyItemText: { flex: 1, fontFamily: fonts.sans, fontSize: type.bodySm, color: colors.text, lineHeight: 22 },
  trapBox: { marginTop: spacing.sm, backgroundColor: '#F9E4E1', borderRadius: radii.button, padding: spacing.md, gap: 4 },
  trapHeader: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  trapLabel: { fontFamily: fonts.sansSemi, fontSize: 11, color: colors.error, textTransform: 'uppercase', letterSpacing: 0.4 },
  trapText: { fontFamily: fonts.sans, fontSize: type.caption, color: colors.text, lineHeight: 20 },

  checkInCard: { backgroundColor: colors.accentSoft, borderRadius: radii.card, padding: spacing.xl, marginBottom: spacing.md, gap: spacing.sm },
  checkInHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  checkInLabel: { fontFamily: fonts.sansSemi, fontSize: 11, color: colors.accentDeep, letterSpacing: 0.8, textTransform: 'uppercase' },
  checkInText: { fontFamily: fonts.serif, fontSize: 18, color: colors.text, lineHeight: 26, letterSpacing: -0.2 },

  disclaimer: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: spacing.lg, padding: spacing.md, backgroundColor: colors.bgSecondary, borderRadius: radii.button },
  disclaimerText: { fontFamily: fonts.sans, fontSize: 11, color: colors.textSecondary, flex: 1, lineHeight: 16 },

  footer: { flexDirection: 'row', gap: spacing.md, paddingHorizontal: spacing.xl, paddingTop: spacing.md, backgroundColor: colors.bg },
  ghostBtn: { flexDirection: 'row', gap: 6, height: 56, paddingHorizontal: spacing.xl, borderRadius: radii.button, backgroundColor: colors.bgSecondary, alignItems: 'center', justifyContent: 'center' },
  ghostBtnText: { fontFamily: fonts.sansSemi, fontSize: type.body, color: colors.text },
  primaryBtn: { flex: 1, flexDirection: 'row', gap: 6, height: 56, borderRadius: radii.button, backgroundColor: colors.text, alignItems: 'center', justifyContent: 'center' },
  primaryBtnText: { fontFamily: fonts.sansSemi, color: colors.onInverse, fontSize: type.body },
});
