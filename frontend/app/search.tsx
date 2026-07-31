import { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TextInput, Pressable, ScrollView, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { colors, spacing, radii, type, fonts, shadows } from '@/src/theme';
import { api } from '@/src/api';

export default function Search() {
  const router = useRouter();
  const [q, setQ] = useState('');
  const [topics, setTopics] = useState<any[]>([]);
  const [items, setItems] = useState<any[]>([]);

  useEffect(() => {
    const t = setTimeout(async () => {
      if (q.trim().length < 2) { setTopics([]); setItems([]); return; }
      try {
        const r = await api.search(q.trim());
        setTopics(r.topics || []);
        setItems(r.quiz_items || []);
      } catch {}
    }, 200);
    return () => clearTimeout(t);
  }, [q]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} testID="search-back" hitSlop={12} style={styles.iconBtn}>
            <Feather name="arrow-left" size={20} color={colors.text} />
          </Pressable>
          <View style={[styles.inputWrap, shadows.soft]}>
            <Feather name="search" size={18} color={colors.textSecondary} />
            <TextInput
              testID="search-input"
              autoFocus
              style={styles.input}
              placeholder="Search topics, questions…"
              placeholderTextColor={colors.textSecondary}
              value={q}
              onChangeText={setQ}
              returnKeyType="search"
            />
            {!!q && (
              <Pressable onPress={() => setQ('')} testID="search-clear" hitSlop={12}>
                <Feather name="x-circle" size={18} color={colors.textSecondary} />
              </Pressable>
            )}
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          {q.trim().length < 2 && (
            <Text style={styles.hint}>Type at least 2 characters to search.</Text>
          )}
          {q.trim().length >= 2 && topics.length === 0 && items.length === 0 && (
            <Text style={styles.hint} testID="search-empty">No results for "{q}".</Text>
          )}

          {topics.length > 0 && (
            <>
              <Text style={styles.sectionH}>Topics</Text>
              {topics.map((t) => (
                <Pressable
                  key={t.id}
                  testID={`search-topic-${t.id}`}
                  style={[styles.row, shadows.soft]}
                  onPress={() => router.replace({ pathname: '/topic/[id]', params: { id: t.id } })}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowSpec}>{t.specialty}</Text>
                    <Text style={styles.rowName}>{t.name}</Text>
                  </View>
                  <Feather name="chevron-right" size={20} color={colors.textSecondary} />
                </Pressable>
              ))}
            </>
          )}
          {items.length > 0 && (
            <>
              <Text style={styles.sectionH}>Questions</Text>
              {items.map((it) => (
                <View key={it.id} style={[styles.row, shadows.soft]}>
                  <Text style={styles.rowQuestion} numberOfLines={2}>{it.question}</Text>
                </View>
              ))}
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md,
    paddingHorizontal: spacing.xl, paddingVertical: spacing.md,
  },
  iconBtn: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: colors.bgElevated,
    alignItems: 'center', justifyContent: 'center', ...shadows.soft,
  },
  inputWrap: {
    flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    backgroundColor: colors.bgElevated, borderRadius: radii.pill,
    paddingHorizontal: spacing.lg, height: 44,
  },
  input: { flex: 1, fontFamily: fonts.sans, fontSize: type.body, color: colors.text },
  body: { padding: spacing.xl, paddingBottom: spacing.xxxxl, gap: spacing.md },
  hint: { fontFamily: fonts.sans, fontSize: type.bodySm, color: colors.textSecondary, textAlign: 'center', marginTop: spacing.xxxl },
  sectionH: { fontFamily: fonts.sansMedium, fontSize: type.caption, color: colors.textTertiary, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 4, marginTop: spacing.sm },
  row: {
    flexDirection: 'row', alignItems: 'center', padding: spacing.xl,
    backgroundColor: colors.bgElevated, borderRadius: radii.card, gap: spacing.md,
  },
  rowSpec: { fontFamily: fonts.sansMedium, fontSize: 11, color: colors.textTertiary, textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 2 },
  rowName: { fontFamily: fonts.sansSemi, fontSize: type.body, color: colors.text },
  rowQuestion: { fontFamily: fonts.sans, fontSize: type.bodySm, color: colors.text, flex: 1, lineHeight: 22 },
});
