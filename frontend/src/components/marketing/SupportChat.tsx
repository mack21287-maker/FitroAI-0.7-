import { useEffect, useRef, useState } from 'react';
import {
  View, Text, StyleSheet, Pressable, TextInput, ScrollView,
  KeyboardAvoidingView, Platform, ActivityIndicator, useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, radii, type, fonts, shadows } from '@/src/theme';
import { api } from '@/src/api';
import { stripMd } from '@/src/components/rich-text';

type Msg = { id: string; role: 'user' | 'assistant'; text: string; ts: number };

const BOT_NAME = 'Fitra';
const GREETING = "Hi! I'm Fitra, your Fitro assistant. Ask me about the app, pricing, or how it fits into your study routine.";

export function SupportChat() {
  const { width } = useWindowDimensions();
  const isWide = width >= 640;
  const [open, setOpen] = useState(false);
  const [seenIntro, setSeenIntro] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([
    { id: 'w1', role: 'assistant', text: GREETING, ts: Date.now() },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [sessionId] = useState(() => 'ls_' + Math.random().toString(36).slice(2));
  const scrollRef = useRef<ScrollView>(null);

  const send = async (text?: string) => {
    const msg = (text ?? input).trim();
    if (!msg || sending) return;
    setInput('');
    const userMsg: Msg = { id: 'u' + Date.now(), role: 'user', text: msg, ts: Date.now() };
    setMessages((m) => [...m, userMsg]);
    setSending(true);
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 40);
    try {
      const res = await api.supportChat({ session_id: sessionId, message: msg });
      setMessages((m) => [...m, { id: 'a' + Date.now(), role: 'assistant', text: stripMd(res.reply), ts: Date.now() }]);
    } catch {
      setMessages((m) => [...m, {
        id: 'e' + Date.now(),
        role: 'assistant',
        text: "I couldn't reach our servers just now. Please email support@fitro.ai and our team will follow up.",
        ts: Date.now(),
      }]);
    } finally {
      setSending(false);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
    }
  };

  const openPanel = () => {
    setOpen(true);
    setSeenIntro(true);
  };

  return (
    <>
      {/* Floating launcher bubble */}
      {!open && (
        <Pressable
          testID="support-fab"
          onPress={openPanel}
          style={[styles.fab, shadows.cardLg]}
        >
          <View style={styles.fabIcon}>
            <Ionicons name="chatbubble-ellipses" size={26} color={colors.text} />
          </View>
          {!seenIntro && (
            <View style={styles.fabBadge} testID="support-fab-badge">
              <Text style={styles.fabBadgeText}>2</Text>
            </View>
          )}
        </Pressable>
      )}

      {/* Chat panel */}
      {open && (
        <View
          testID="support-panel"
          style={[
            styles.panel,
            isWide ? styles.panelDesktop : styles.panelMobile,
            shadows.cardLg,
          ]}
        >
          {/* Header */}
          <View style={styles.header}>
            <Pressable
              onPress={() => setOpen(false)}
              hitSlop={12}
              style={styles.headerBack}
              testID="support-back"
            >
              <Ionicons name="chevron-back" size={22} color={colors.text} />
            </Pressable>
            <View style={styles.avatarWrap}>
              <View style={styles.avatar}>
                <Text style={styles.avatarLetter}>F</Text>
              </View>
              <View style={styles.avatarDot} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.headerName}>{BOT_NAME}</Text>
              <Text style={styles.headerStatus}>Active</Text>
            </View>
            <Pressable hitSlop={12} style={styles.headerAction} testID="support-more">
              <Ionicons name="ellipsis-horizontal" size={20} color={colors.textSecondary} />
            </Pressable>
            <Pressable
              hitSlop={12}
              style={styles.headerAction}
              onPress={() => setOpen(false)}
              testID="support-close"
            >
              <Ionicons name="close" size={22} color={colors.textSecondary} />
            </Pressable>
          </View>

          {/* Body */}
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={{ flex: 1 }}
            keyboardVerticalOffset={12}
          >
            <ScrollView
              ref={scrollRef}
              style={styles.feed}
              contentContainerStyle={styles.feedContent}
              showsVerticalScrollIndicator={false}
            >
              {messages.map((m, i) => {
                const prev = messages[i - 1];
                const showMeta = m.role === 'assistant' && (!prev || prev.role !== 'assistant');
                if (m.role === 'assistant') {
                  return (
                    <View key={m.id} style={styles.botRow} testID="support-msg-assistant">
                      <View style={styles.botBubble}>
                        <Text style={styles.botText}>{m.text}</Text>
                      </View>
                      {showMeta && (
                        <Text style={styles.metaBot}>{BOT_NAME} · Just now</Text>
                      )}
                    </View>
                  );
                }
                return (
                  <View key={m.id} style={styles.userRow} testID="support-msg-user">
                    <View style={styles.userBubble}>
                      <Text style={styles.userText}>{m.text}</Text>
                    </View>
                  </View>
                );
              })}

              {sending && (
                <View style={styles.botRow}>
                  <View style={styles.botBubble}>
                    <View style={styles.typingDots}>
                      <View style={styles.dot} />
                      <View style={[styles.dot, { opacity: 0.6 }]} />
                      <View style={[styles.dot, { opacity: 0.3 }]} />
                    </View>
                  </View>
                </View>
              )}

              {/* Live chat indicator pill */}
              <View style={styles.livePillWrap}>
                <View style={styles.livePill}>
                  <Text style={styles.livePillText}>Fitro live chat</Text>
                </View>
              </View>
            </ScrollView>

            {/* Input bar */}
            <View style={styles.inputWrap}>
              <View style={styles.inputCard}>
                <TextInput
                  testID="support-input"
                  value={input}
                  onChangeText={setInput}
                  placeholder="Message..."
                  placeholderTextColor={colors.textTertiary}
                  style={styles.input}
                  multiline
                  onSubmitEditing={() => send()}
                  editable={!sending}
                />
                <View style={styles.inputBottom}>
                  <View style={styles.inputTools}>
                    <Pressable hitSlop={8} style={styles.tool} testID="support-attach">
                      <Ionicons name="attach" size={18} color={colors.textSecondary} />
                    </Pressable>
                    <Pressable hitSlop={8} style={styles.tool} testID="support-emoji">
                      <Ionicons name="happy-outline" size={18} color={colors.textSecondary} />
                    </Pressable>
                    <Pressable hitSlop={8} style={styles.tool} testID="support-gif">
                      <View style={styles.gifBox}><Text style={styles.gifText}>GIF</Text></View>
                    </Pressable>
                    <Pressable hitSlop={8} style={styles.tool} testID="support-mic">
                      <Ionicons name="mic-outline" size={18} color={colors.textSecondary} />
                    </Pressable>
                  </View>
                  <Pressable
                    testID="support-send"
                    disabled={!input.trim() || sending}
                    onPress={() => send()}
                    style={[
                      styles.sendBtn,
                      (!input.trim() || sending) && { backgroundColor: colors.bgTertiary },
                    ]}
                  >
                    {sending ? (
                      <ActivityIndicator size="small" color={colors.textSecondary} />
                    ) : (
                      <Ionicons
                        name="arrow-up"
                        size={16}
                        color={input.trim() ? colors.onInverse : colors.textTertiary}
                      />
                    )}
                  </Pressable>
                </View>
              </View>
            </View>
          </KeyboardAvoidingView>
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  // FAB
  fab: {
    position: (Platform.OS === 'web' ? 'fixed' : 'absolute') as any,
    right: 20,
    bottom: 20,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#111111',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 55,
  },
  fabIcon: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fabBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 22,
    height: 22,
    paddingHorizontal: 6,
    borderRadius: 11,
    backgroundColor: '#E5432A',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.bg,
  },
  fabBadgeText: {
    fontFamily: fonts.sansSemi,
    fontSize: 11,
    color: '#FFFFFF',
    lineHeight: 13,
  },

  // Panel
  panel: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    overflow: 'hidden',
    zIndex: 65,
    borderWidth: 1,
    borderColor: colors.border,
  },
  panelDesktop: {
    position: (Platform.OS === 'web' ? 'fixed' : 'absolute') as any,
    right: 20,
    bottom: 20,
    width: 400,
    height: 620,
    maxHeight: '90%',
  },
  panelMobile: {
    position: (Platform.OS === 'web' ? 'fixed' : 'absolute') as any,
    left: 8,
    right: 8,
    top: 8,
    bottom: 8,
    borderRadius: 22,
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: '#FFFFFF',
  },
  headerBack: { padding: 4 },
  avatarWrap: { width: 36, height: 36, position: 'relative' },
  avatar: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: '#111111',
    alignItems: 'center', justifyContent: 'center',
  },
  avatarLetter: {
    fontFamily: fonts.serifSemi, fontSize: 16, color: '#FFFFFF',
  },
  avatarDot: {
    position: 'absolute',
    bottom: 0, right: 0,
    width: 11, height: 11, borderRadius: 6,
    backgroundColor: '#37C34A',
    borderWidth: 2, borderColor: '#FFFFFF',
  },
  headerName: { fontFamily: fonts.sansSemi, fontSize: 16, color: colors.text, letterSpacing: -0.2 },
  headerStatus: { fontFamily: fonts.sans, fontSize: 12, color: colors.textSecondary, marginTop: 1 },
  headerAction: { padding: 4 },

  // Feed
  feed: { flex: 1, backgroundColor: '#FFFFFF' },
  feedContent: { padding: spacing.lg, gap: 6, flexGrow: 1 },
  botRow: { alignItems: 'flex-start', gap: 4, maxWidth: '85%' },
  botBubble: {
    backgroundColor: '#F1F1F2',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 18,
    borderBottomLeftRadius: 6,
  },
  botText: {
    fontFamily: fonts.sans,
    fontSize: 15,
    color: colors.text,
    lineHeight: 22,
  },
  metaBot: {
    fontFamily: fonts.sans,
    fontSize: 11,
    color: colors.textTertiary,
    marginLeft: 4,
    marginTop: 2,
  },
  userRow: { alignSelf: 'flex-end', maxWidth: '85%', marginTop: 8 },
  userBubble: {
    backgroundColor: colors.text,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 18,
    borderBottomRightRadius: 6,
  },
  userText: {
    fontFamily: fonts.sans,
    fontSize: 15,
    color: colors.onInverse,
    lineHeight: 22,
  },

  typingDots: { flexDirection: 'row', gap: 4, paddingHorizontal: 4 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.textSecondary },

  livePillWrap: {
    alignItems: 'center',
    marginVertical: spacing.lg,
    marginTop: 'auto',
  },
  livePill: {
    backgroundColor: '#F1F1F2',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  livePillText: { fontFamily: fonts.sans, fontSize: 12, color: colors.textSecondary },

  // Input
  inputWrap: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
    paddingTop: 0,
    backgroundColor: '#FFFFFF',
  },
  inputCard: {
    borderWidth: 1.5,
    borderColor: colors.text,
    borderRadius: 22,
    padding: spacing.md,
    gap: 4,
  },
  input: {
    fontFamily: fonts.sans,
    fontSize: 15,
    color: colors.text,
    minHeight: 28,
    maxHeight: 100,
    outlineStyle: 'none' as any,
    outlineWidth: 0 as any,
  },
  inputBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  inputTools: { flexDirection: 'row', gap: 14, alignItems: 'center' },
  tool: { padding: 2 },
  gifBox: {
    borderWidth: 1, borderColor: colors.textSecondary,
    paddingHorizontal: 4, paddingVertical: 1, borderRadius: 4,
  },
  gifText: { fontFamily: fonts.sansSemi, fontSize: 9, color: colors.textSecondary, letterSpacing: 0.4 },
  sendBtn: {
    width: 28, height: 28, borderRadius: 14,
    backgroundColor: colors.text,
    alignItems: 'center', justifyContent: 'center',
  },
});
