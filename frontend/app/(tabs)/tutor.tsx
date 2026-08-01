import { useEffect, useMemo, useRef, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TextInput, Pressable,
  KeyboardAvoidingView, Platform, useWindowDimensions, Animated, Easing, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import { colors, spacing, radii, type, fonts, shadows } from '@/src/theme';
import { api, DailyLimitError } from '@/src/api';
import { getUserId, getSessionId, resetSession } from '@/src/user';
import { StreamingText, HighlightedText, ThinkingIndicator } from '@/src/components/ai/StreamingText';
import { ShareCard } from '@/src/components/share/ShareCard';
import { captureAndShareConceptCard } from '@/src/components/share/captureAndShare';

/** Stable synthetic topic id for tutor-derived topics so re-asking the same
 * concept dedupes into a single row in topic_interactions. Mirrors the
 * previous backend `_tutor_topic_id` helper. */
function tutorTopicId(name: string): string {
  const norm = (name || '').trim().toLowerCase().replace(/\s+/g, ' ');
  // Small non-crypto hash — good enough for deduping user's own topic keys.
  let h = 0;
  for (let i = 0; i < norm.length; i++) h = ((h << 5) - h + norm.charCodeAt(i)) | 0;
  return 'tutor:' + Math.abs(h).toString(16).slice(0, 12);
}

type Msg = { id: string; role: 'user' | 'assistant'; text: string; streamed?: boolean };

/**
 * Extract a short "analogy" body from a tutor response so it can be rendered
 * on the shareable concept card. The Fitro tutor system prompt (see
 * backend/server.py TUTOR_SYSTEM_PROMPT_SIMPLE / _MED) guarantees the reply
 * opens with either "**1. In plain words**" (simple mode) or
 * "**1. Concept in one paragraph**" (med mode). We grab that section's body,
 * stopping at the next numbered heading. Falls back to the first non-empty
 * paragraph.
 */
function extractAnalogyForShare(text: string): string {
  if (!text) return '';
  const m = text.match(
    /\*\*\s*1\.[^*]*\*\*\s*([\s\S]*?)(?=\n\s*\*\*\s*\d\.|\n\s*\*\*\s*Check-in|$)/i,
  );
  if (m && m[1] && m[1].trim().length > 20) return m[1].trim().replace(/\s+/g, ' ');
  const firstPara = (text.split(/\n\s*\n/)[0] || '').trim();
  return firstPara.replace(/\*\*[^*]+\*\*/g, '').replace(/\s+/g, ' ').trim();
}

/** Short, safe title for the card + filename derived from the user's
 * question that produced this assistant reply. */
function deriveTopicName(userQuestion: string | undefined): string {
  if (!userQuestion) return 'AI Tutor answer';
  const cleaned = userQuestion.replace(/[?!.]+$/g, '').trim();
  if (cleaned.length <= 48) return cleaned;
  return cleaned.slice(0, 45).trimEnd() + '…';
}

function slugify(s: string) {
  return (s || 'ai-tutor')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'ai-tutor';
}

const PROMPT_CARDS = [
  { icon: 'water-outline' as const, title: 'Acid-Base Balance, simply explained', query: 'Explain acid-base balance in the simplest way possible' },
  { icon: 'git-branch-outline' as const, title: 'Why two coagulation pathways, not one', query: 'Why are there two coagulation pathways instead of one?' },
  { icon: 'infinite-outline' as const, title: 'RAAS, the hormone chain reaction', query: 'Explain RAAS as a hormone chain reaction, step by step' },
];

export default function Tutor() {
  const { width } = useWindowDimensions();
  const params = useLocalSearchParams<{ prompt?: string }>();
  const isWide = width >= 900;
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [sessionId, setSessionId] = useState<string>('');
  const [uid, setUid] = useState<string>('');
  const [mode, setMode] = useState<'simple' | 'med'>('simple');
  const [paused, setPaused] = useState(false);
  const scrollRef = useRef<ScrollView>(null);

  // Share/Save state — one message can be captured at a time. shareTarget
  // holds the message being rendered into the off-screen 1080x1080 card
  // during the html-to-image capture.
  const [shareTargetId, setShareTargetId] = useState<string | null>(null);
  const [shareToastForId, setShareToastForId] = useState<{ id: string; text: string } | null>(null);
  const shareCardRef = useRef<View>(null);

  const shareTarget = useMemo(() => {
    if (!shareTargetId) return null;
    const idx = messages.findIndex((m) => m.id === shareTargetId);
    if (idx < 0) return null;
    const msg = messages[idx];
    // Walk backwards for the user question that prompted this reply.
    let prevUser: string | undefined;
    for (let i = idx - 1; i >= 0; i--) {
      if (messages[i].role === 'user') {
        prevUser = messages[i].text;
        break;
      }
    }
    return {
      msg,
      topicName: deriveTopicName(prevUser),
      analogy: extractAnalogyForShare(msg.text) || msg.text.slice(0, 220),
    };
  }, [shareTargetId, messages]);

  const shareAssistantMessage = async (msg: Msg) => {
    if (shareTargetId) return; // one at a time
    setShareTargetId(msg.id);
    setShareToastForId(null);
    // Give React one frame to mount the off-screen ShareCard so
    // shareCardRef points at a real DOM/View node.
    await new Promise((r) => setTimeout(r, 60));
    try {
      const prevUserText = (() => {
        const idx = messages.findIndex((m) => m.id === msg.id);
        for (let i = idx - 1; i >= 0; i--) if (messages[i].role === 'user') return messages[i].text;
        return '';
      })();
      const topicName = deriveTopicName(prevUserText);
      const webNode =
        Platform.OS === 'web' && shareCardRef.current
          ? ((shareCardRef.current as any) as HTMLElement)
          : null;
      const res = await captureAndShareConceptCard({
        viewRef: shareCardRef.current,
        webNode,
        fileName: `fitro-${slugify(topicName)}`,
        shareTitle: `${topicName} — Fitro`,
        shareText: `${topicName} explained by Fitro — fitro.co.in`,
      });
      // Log a topic_interactions row for this shared concept so it shows up
      // in "Continue where you left off" on Home. Kind stays 'tutor' so the
      // day's tutor_messages counter isn't double-counted against the
      // topic-open bucket. Silent-fail — sharing should not depend on it.
      if (topicName) {
        api.logActivity({
          user_id: uid,
          kind: 'tutor',
          seconds: 0,
          topic_id: tutorTopicId(topicName),
          topic_name: topicName,
          topic_specialty: 'General Medicine',
        }).catch(() => {});
      }
      setShareToastForId({
        id: msg.id,
        text: res.ok
          ? res.reason === 'downloaded'
            ? 'Image downloaded'
            : 'Shared'
          : "Couldn't share right now",
      });
    } catch {
      setShareToastForId({ id: msg.id, text: "Couldn't share right now" });
    } finally {
      setShareTargetId(null);
      setTimeout(() => setShareToastForId(null), 2600);
    }
  };

  const heroOpacity = useRef(new Animated.Value(0)).current;
  const heroTranslate = useRef(new Animated.Value(16)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(heroOpacity, { toValue: 1, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(heroTranslate, { toValue: 0, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]).start();
  }, [heroOpacity, heroTranslate]);

  useEffect(() => {
    (async () => {
      const u = await getUserId();
      const s = await getSessionId();
      setUid(u);
      setSessionId(s);
      try {
        const { messages: hist } = await api.chatHistory(s);
        setMessages(hist.map((m: any) => ({ id: m.id, role: m.role, text: m.text, streamed: true })));
      } catch {}
    })();
  }, []);

  // Auto-send prompt param from home
  useEffect(() => {
    if (params.prompt && uid && sessionId) {
      const p = String(params.prompt);
      setTimeout(() => send(p), 200);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.prompt, uid, sessionId]);

  const send = async (text?: string) => {
    const msg = (text ?? input).trim();
    if (!msg || loading) return;
    setInput('');
    setPaused(false);
    setMessages((m) => [...m, { id: 'l_' + Date.now(), role: 'user', text: msg, streamed: true }]);
    setLoading(true);
    try {
      const res = await api.chat({ user_id: uid, session_id: sessionId, message: msg, mode });
      setMessages((m) => [...m, { id: 'a_' + Date.now(), role: 'assistant', text: res.reply, streamed: false }]);
      // Mark the day active in Supabase.activity so the streak + weekly-hours
      // widgets pick this session up. No topic write here — that only happens
      // when the user hits Share on a specific assistant message.
      api.logActivity({ user_id: uid, kind: 'tutor', seconds: 45 }).catch(() => {});
    } catch (err) {
      // Distinguish the daily-cap 429 from a real transport/LLM error so we
      // render the plan-aware upgrade prompt as an assistant bubble instead
      // of the generic "Sorry — I could not reach the tutor" line.
      if (err instanceof DailyLimitError) {
        setMessages((m) => [
          ...m,
          { id: 'l_' + Date.now(), role: 'assistant', text: err.friendly, streamed: true },
        ]);
      } else {
        setMessages((m) => [
          ...m,
          { id: 'e_' + Date.now(), role: 'assistant', text: 'Sorry — I could not reach the tutor. Please try again.', streamed: true },
        ]);
      }
    } finally {
      setLoading(false);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
    }
  };

  const newChat = async () => {
    const s = await resetSession();
    setSessionId(s);
    setMessages([]);
    setPaused(false);
  };

  const stopStreaming = () => setPaused(true);
  const isStreaming = messages.some((m) => m.role === 'assistant' && !m.streamed);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <View style={styles.aiPill} testID="tutor-ai-pill">
          <View style={styles.aiPillDot} />
          <Text style={styles.aiPillText}>Fitro AI</Text>
        </View>
        <View style={{ flex: 1 }} />
        {(isStreaming || loading) && !paused && (
          <Pressable testID="tutor-stop" onPress={stopStreaming} style={styles.stopBtn} hitSlop={8}>
            <View style={styles.stopSquare} />
            <Text style={styles.stopText}>Stop</Text>
          </Pressable>
        )}
        <Pressable testID="tutor-new-chat" onPress={newChat} style={styles.iconBtn} hitSlop={8}>
          <Ionicons name="add" size={22} color={colors.text} />
        </Pressable>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      >
        <ScrollView
          ref={scrollRef}
          style={{ flex: 1 }}
          contentContainerStyle={[styles.feed, isWide && styles.feedWide]}
          onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
        >
          {messages.length === 0 && (
            <Animated.View
              testID="tutor-hero"
              style={[styles.hero, { opacity: heroOpacity, transform: [{ translateY: heroTranslate }] }]}
            >
              <Text style={styles.headline} testID="tutor-headline">
                Turn confusion into <Text style={styles.headlineItalic}>clarity.</Text>
              </Text>
              <Text style={styles.sublead}>
                Ask any concept from your syllabus. Get an analogy, a plain-language explanation, and
                exam-level depth — in one flow.
              </Text>

              {/* Depth toggle */}
              <View style={styles.toggleWrap}>
                <View style={styles.toggle}>
                  <Pressable testID="mode-simple" onPress={() => setMode('simple')} style={[styles.toggleBtn, mode === 'simple' && styles.toggleBtnActive]}>
                    <Text style={[styles.toggleText, mode === 'simple' && styles.toggleTextActive]}>Simple</Text>
                  </Pressable>
                  <Pressable testID="mode-med" onPress={() => setMode('med')} style={[styles.toggleBtn, mode === 'med' && styles.toggleBtnActive]}>
                    <Text style={[styles.toggleText, mode === 'med' && styles.toggleTextActive]}>Med-Student</Text>
                  </Pressable>
                </View>
              </View>

              <View style={styles.promptGrid} testID="tutor-prompt-grid">
                {PROMPT_CARDS.map((p) => (
                  <Pressable
                    key={p.title}
                    testID={`tutor-prompt-${p.title.slice(0, 10).toLowerCase().replace(/\s+/g, '-')}`}
                    onPress={() => send(p.query)}
                    style={[styles.promptCard, shadows.card]}
                  >
                    <View style={styles.promptIcon}>
                      <Ionicons name={p.icon} size={20} color={colors.accent} />
                    </View>
                    <Text style={styles.promptTitle}>{p.title}</Text>
                    <View style={styles.promptFoot}>
                      <Text style={styles.promptFootText}>Ask Fitro AI</Text>
                      <Ionicons name="arrow-forward" size={14} color={colors.accentDeep} />
                    </View>
                  </Pressable>
                ))}
              </View>
            </Animated.View>
          )}

          {messages.map((m) => {
            const isAssistant = m.role === 'assistant';
            const showShare = isAssistant && m.streamed === true;
            const toastForMe = shareToastForId?.id === m.id ? shareToastForId.text : null;
            const isCapturing = shareTargetId === m.id;
            return (
              <View key={m.id}>
                <View
                  testID={`msg-${m.role}`}
                  style={[styles.msgRow, m.role === 'user' ? styles.msgRowUser : styles.msgRowAssistant]}
                >
                  <View style={[styles.bubble, m.role === 'user' ? styles.bubbleUser : styles.bubbleAssistant]}>
                    {isAssistant && !m.streamed ? (
                      <StreamingText
                        text={m.text}
                        style={styles.bubbleTextAssistant}
                        wordsPerSecond={55}
                        paused={paused}
                        onDone={() => {
                          setMessages((prev) => prev.map((x) => x.id === m.id ? { ...x, streamed: true } : x));
                        }}
                        testID={`stream-${m.id}`}
                      />
                    ) : isAssistant ? (
                      <HighlightedText text={m.text} style={styles.bubbleTextAssistant} />
                    ) : (
                      <Text style={styles.bubbleTextUser}>{m.text}</Text>
                    )}
                  </View>
                </View>

                {showShare && (
                  <View style={styles.tutorShareRow} testID={`tutor-share-row-${m.id}`}>
                    <Pressable
                      testID={`tutor-share-btn-${m.id}`}
                      onPress={() => shareAssistantMessage(m)}
                      disabled={isCapturing}
                      style={({ pressed }) => [
                        styles.tutorShareBtn,
                        (pressed || isCapturing) && { opacity: 0.75 },
                      ]}
                    >
                      {isCapturing ? (
                        <ActivityIndicator size="small" color={colors.text} />
                      ) : (
                        <Ionicons name="share-outline" size={16} color={colors.text} />
                      )}
                      <Text style={styles.tutorShareBtnText}>
                        {isCapturing ? 'Preparing…' : 'Save / Share'}
                      </Text>
                    </Pressable>
                    {!!toastForMe && (
                      <Text style={styles.tutorShareToast} testID={`tutor-share-toast-${m.id}`}>
                        {toastForMe}
                      </Text>
                    )}
                  </View>
                )}
              </View>
            );
          })}

          {loading && (
            <View style={[styles.msgRow, styles.msgRowAssistant]}>
              <View style={[styles.bubble, styles.bubbleAssistant]}>
                <ThinkingIndicator testID="tutor-thinking" />
              </View>
            </View>
          )}
        </ScrollView>

        {/* Off-screen 1080x1080 concept card mounted only during a capture.
            Positioned far off-screen but rendered so html-to-image can
            rasterize it. */}
        {shareTarget && (
          <View
            pointerEvents="none"
            style={styles.shareCardOffscreen}
            testID="tutor-share-card-wrapper"
          >
            <ShareCard
              ref={shareCardRef}
              topicName={shareTarget.topicName}
              specialty="AI Tutor"
              analogy={shareTarget.analogy}
            />
          </View>
        )}

        <View style={[styles.inputCard, shadows.cardLg]}>
          <TextInput
            testID="tutor-input"
            style={styles.input}
            placeholder="What do you want to learn?"
            placeholderTextColor={colors.textTertiary}
            value={input}
            onChangeText={setInput}
            onSubmitEditing={() => send()}
            returnKeyType="send"
            multiline
            maxLength={500}
            editable={!loading}
          />
          <View style={styles.inputBottom}>
            <Pressable
              testID="tutor-attach"
              hitSlop={8}
              style={styles.tool}
              accessibilityLabel="Attach image or screenshot"
            >
              <Ionicons name="attach" size={20} color={colors.textSecondary} />
            </Pressable>
            <Pressable
              testID="tutor-send"
              onPress={() => send()}
              disabled={!input.trim() || loading}
              style={[styles.sendBtn, (!input.trim() || loading) && styles.sendBtnDisabled]}
            >
              <Ionicons
                name="arrow-up"
                size={16}
                color={input.trim() && !loading ? colors.onInverse : colors.textTertiary}
              />
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: spacing.xl, paddingVertical: spacing.md,
  },
  aiPill: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: colors.accentSoft,
    paddingHorizontal: 12, paddingVertical: 6,
    borderRadius: radii.pill,
  },
  aiPillDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.accentDeep },
  aiPillText: { fontFamily: fonts.sansSemi, fontSize: 12, color: colors.accentDeep, letterSpacing: 0.4 },
  iconBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.bgSecondary, alignItems: 'center', justifyContent: 'center' },
  stopBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    height: 36, paddingHorizontal: 14, borderRadius: 18,
    backgroundColor: colors.text,
  },
  stopSquare: { width: 8, height: 8, borderRadius: 2, backgroundColor: colors.onInverse },
  stopText: { fontFamily: fonts.sansSemi, fontSize: 13, color: colors.onInverse },

  feed: { padding: spacing.xl, paddingBottom: spacing.md, gap: spacing.md },
  feedWide: { maxWidth: 800, alignSelf: 'center', width: '100%' },

  // Hero
  hero: { gap: spacing.md, marginTop: spacing.md },
  headline: {
    fontFamily: fonts.serifSemi, fontSize: 38, color: colors.text,
    letterSpacing: -1.4, lineHeight: 44,
  },
  headlineItalic: { fontFamily: fonts.serif, fontStyle: 'italic', color: colors.accent },
  sublead: {
    fontFamily: fonts.sans, fontSize: 15, color: colors.textSecondary,
    lineHeight: 24, maxWidth: 520,
  },
  toggleWrap: { alignItems: 'flex-start', marginTop: spacing.md, marginBottom: spacing.sm },
  toggle: { flexDirection: 'row', backgroundColor: colors.bgSecondary, borderRadius: radii.pill, padding: 4, gap: 4 },
  toggleBtn: { paddingHorizontal: spacing.xl, paddingVertical: 10, borderRadius: radii.pill },
  toggleBtnActive: { backgroundColor: colors.accent },
  toggleText: { fontFamily: fonts.sansMedium, fontSize: type.bodySm, color: colors.textSecondary },
  toggleTextActive: { color: colors.onInverse, fontFamily: fonts.sansSemi },

  promptGrid: {
    flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, marginTop: spacing.lg,
  },
  promptCard: {
    backgroundColor: colors.bgElevated,
    borderRadius: 22,
    padding: 22,
    gap: 14,
    borderWidth: 1, borderColor: colors.border,
    minHeight: 180,
    flexBasis: '30%', flexGrow: 1, minWidth: 240,
    justifyContent: 'space-between',
  },
  promptIcon: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: colors.accentSoft,
    alignItems: 'center', justifyContent: 'center',
  },
  promptTitle: {
    fontFamily: fonts.serifSemi, fontSize: 18, color: colors.text,
    letterSpacing: -0.3, lineHeight: 26,
  },
  promptFoot: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 'auto' },
  promptFootText: { fontFamily: fonts.sansSemi, fontSize: 12, color: colors.accentDeep, letterSpacing: 0.4 },

  // Messages
  msgRow: { flexDirection: 'row' },
  msgRowUser: { justifyContent: 'flex-end' },
  msgRowAssistant: { justifyContent: 'flex-start' },
  bubble: { maxWidth: '85%', paddingHorizontal: 16, paddingVertical: 12, borderRadius: 18 },
  bubbleUser: { backgroundColor: colors.text, borderBottomRightRadius: 6 },
  bubbleAssistant: { backgroundColor: colors.bgElevated, borderBottomLeftRadius: 6, borderWidth: 1, borderColor: colors.border },
  bubbleTextUser: { fontFamily: fonts.sans, fontSize: 15, color: colors.onInverse, lineHeight: 24 },
  bubbleTextAssistant: { fontFamily: fonts.sans, fontSize: 15, color: colors.text, lineHeight: 24 },

  // Input
  inputCard: {
    marginHorizontal: spacing.xl,
    marginBottom: spacing.lg,
    backgroundColor: colors.bgElevated,
    borderRadius: 24,
    padding: spacing.lg,
    borderWidth: 1, borderColor: colors.border,
    gap: 6,
  },
  input: {
    fontFamily: fonts.sans, fontSize: 16, color: colors.text,
    minHeight: 44, maxHeight: 120, padding: 0,
    ...(Platform.OS === 'web' ? { outlineStyle: 'none' as any } : {}),
  },
  inputBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  tool: {
    width: 34, height: 34, borderRadius: 17,
    backgroundColor: colors.bgSecondary,
    alignItems: 'center', justifyContent: 'center',
  },
  sendBtn: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: colors.text,
    alignItems: 'center', justifyContent: 'center',
  },
  sendBtnDisabled: { backgroundColor: colors.bgTertiary },

  // Save / Share button under each fully-streamed assistant message.
  tutorShareRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 8,
    marginLeft: 4,
    flexWrap: 'wrap',
  },
  tutorShareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: radii.pill,
    backgroundColor: colors.bgSecondary,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tutorShareBtnText: {
    fontFamily: fonts.sansSemi,
    fontSize: 13,
    color: colors.text,
    letterSpacing: 0.2,
  },
  tutorShareToast: {
    fontFamily: fonts.sansMedium,
    fontSize: 12,
    color: colors.accentDeep,
  },

  // Off-screen wrapper for the 1080x1080 share card during capture.
  // Positioned far outside the viewport so it can render at full size
  // without affecting layout.
  shareCardOffscreen: {
    position: 'absolute',
    left: -10000,
    top: -10000,
    width: 1080,
    height: 1080,
    ...(Platform.OS === 'web' ? { pointerEvents: 'none' as any } : {}),
  },
});
