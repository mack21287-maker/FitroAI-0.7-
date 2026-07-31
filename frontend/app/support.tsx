import { useEffect, useRef, useState } from 'react';
import {
  View, Text, StyleSheet, Pressable, TextInput, ScrollView,
  KeyboardAvoidingView, Platform, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { colors, spacing, radii, type, fonts } from '@/src/theme';
import { api } from '@/src/api';
import { stripMd } from '@/src/components/rich-text';

type Msg = { id: string; role: 'user' | 'assistant'; text: string; ts: number };

const BOT_NAME = 'Fitra';
const GREETING =
  "Hi! I'm Fitra, your Fitro assistant. Ask me about the app, pricing, or how it fits into your study routine.";

export default function SupportScreen() {
  const router = useRouter();
  const [messages, setMessages] = useState<Msg[]>([
    { id: 'w1', role: 'assistant', text: GREETING, ts: Date.now() },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [sessionId] = useState(() => 'app_support_' + Math.random().toString(36).slice(2));
  const scrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: false }), 100);
  }, []);

  const send = async (text?: string) => {
    const msg = (text ?? input).trim();
    if (!msg || sending) return;
    setInput('');
    setMessages((m) => [...m, { id: 'u' + Date.now(), role: 'user', text: msg, ts: Date.now() }]);
    setSending(true);
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 40);
    try {
      const res = await api.supportChat({ session_id: sessionId, message: msg });
      setMessages((m) => [
        ...m,
        { id: 'a' + Date.now(), role: 'assistant', text: stripMd(res.reply), ts: Date.now() },
      ]);
    } catch {
      setMessages((m) => [
        ...m,
        {
          id: 'e' + Date.now(),
          role: 'assistant',
          text:
            "I couldn't reach our servers just now. Please email support@fitro.ai and our team will follow up.",
          ts: Date.now(),
        },
      ]);
    } finally {
      setSending(false);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']} testID="support-screen">
      {/* Header */}
      <View style={styles.header}>
        <Pressable
          onPress={() => {
            if (router.canGoBack()) router.back();
            else router.replace('/');
          }}
          hitSlop={12}
          style={styles.headerBack}
          testID="support-back"
        >
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </Pressable>
        <View style={styles.avatarWrap}>
          <View style={styles.avatar}>
            <Text style={styles.avatarLetter}>F</Text>
          </View>
          <View style={styles.avatarDot} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerName}>{BOT_NAME}</Text>
          <Text style={styles.headerStatus}>Fitro Support · Active</Text>
        </View>
      </View>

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
                  {showMeta && <Text style={styles.metaBot}>{BOT_NAME} · Just now</Text>}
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
        </ScrollView>

        {/* Input bar */}
        <View style={styles.inputWrap}>
          <View style={styles.inputCard}>
            <TextInput
              testID="support-input"
              value={input}
              onChangeText={setInput}
              placeholder="Message Fitra…"
              placeholderTextColor={colors.textTertiary}
              style={styles.input}
              multiline
              onSubmitEditing={() => send()}
              editable={!sending}
            />
            <View style={styles.inputBottom}>
              <Text style={styles.inputHint}>Powered by Fitro AI</Text>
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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.bgElevated,
  },
  headerBack: { padding: 4 },
  avatarWrap: { width: 40, height: 40, position: 'relative' },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.text,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLetter: { fontFamily: fonts.serifSemi, fontSize: 18, color: colors.onInverse },
  avatarDot: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#37C34A',
    borderWidth: 2,
    borderColor: colors.bgElevated,
  },
  headerName: {
    fontFamily: fonts.sansSemi,
    fontSize: 17,
    color: colors.text,
    letterSpacing: -0.2,
  },
  headerStatus: { fontFamily: fonts.sans, fontSize: 12, color: colors.textSecondary, marginTop: 1 },

  feed: { flex: 1, backgroundColor: colors.bg },
  feedContent: { padding: spacing.lg, gap: 8, flexGrow: 1 },
  botRow: { alignItems: 'flex-start', gap: 4, maxWidth: '85%' },
  botBubble: {
    backgroundColor: colors.bgElevated,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 18,
    borderBottomLeftRadius: 6,
  },
  botText: { fontFamily: fonts.sans, fontSize: 15, color: colors.text, lineHeight: 22 },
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
  userText: { fontFamily: fonts.sans, fontSize: 15, color: colors.onInverse, lineHeight: 22 },
  typingDots: { flexDirection: 'row', gap: 4, paddingHorizontal: 4 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.textSecondary },

  inputWrap: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
    paddingTop: 0,
    backgroundColor: colors.bg,
  },
  inputCard: {
    borderWidth: 1.5,
    borderColor: colors.text,
    borderRadius: 22,
    padding: spacing.md,
    gap: 4,
    backgroundColor: colors.bgElevated,
  },
  input: {
    fontFamily: fonts.sans,
    fontSize: 15,
    color: colors.text,
    minHeight: 28,
    maxHeight: 100,
    ...(Platform.OS === 'web' ? { outlineStyle: 'none' as any } : {}),
  },
  inputBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  inputHint: { fontFamily: fonts.sans, fontSize: 11, color: colors.textTertiary },
  sendBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.text,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
