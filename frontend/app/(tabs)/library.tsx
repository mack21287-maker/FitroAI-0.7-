import { useCallback, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, TextInput, RefreshControl, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, radii, type, fonts, shadows, APP_NAME } from '@/src/theme';
import { api } from '@/src/api';

export default function Library() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isWide = width >= 900;
  const [topics, setTopics] = useState<any[]>([]);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState<string>('All Courses');
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    try {
      const t = await api.topics();
      setTopics(t);
    } catch {}
  };
  useFocusEffect(useCallback(() => { load(); }, []));

  const categories = useMemo(() => {
    const set = new Set<string>();
    topics.forEach((t) => set.add(t.specialty));
    return ['All Courses', ...Array.from(set)];
  }, [topics]);

  const filtered = useMemo(() => {
    const ql = q.trim().toLowerCase();
    return topics.filter((t) => {
      if (category !== 'All Courses' && t.specialty !== category) return false;
      if (!ql) return true;
      return (
        t.name.toLowerCase().includes(ql) ||
        t.specialty.toLowerCase().includes(ql) ||
        t.summary.toLowerCase().includes(ql)
      );
    });
  }, [topics, q, category]);

  const featured = topics[0];

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={[styles.body, isWide && styles.bodyWide]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }}
            tintColor={colors.accent}
          />
        }
      >
        <View style={styles.topBar}>
          <Text style={styles.brand}>{APP_NAME}</Text>
          <Pressable onPress={() => router.push('/search')} style={styles.iconBtn} testID="lib-search-btn">
            <Ionicons name="search" size={20} color={colors.text} />
          </Pressable>
        </View>
        <Text style={styles.title}>Library</Text>

        <View style={[styles.searchBar, shadows.soft]}>
          <Ionicons name="search" size={18} color={colors.textSecondary} />
          <TextInput
            testID="lib-search"
            placeholder="Search courses…"
            placeholderTextColor={colors.textSecondary}
            style={styles.searchInput}
            value={q}
            onChangeText={setQ}
          />
        </View>

        {featured && (
          <>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionH}>Continue Learning</Text>
              <Text style={styles.seeAll}>See All ›</Text>
            </View>
            <Pressable
              style={[styles.featured, shadows.card]}
              testID={`lib-featured-${featured.id}`}
              onPress={() => router.push({ pathname: '/topic/[id]', params: { id: featured.id } })}
            >
              <View style={styles.featuredPill}>
                <Text style={styles.featuredPillText}>{featured.specialty}</Text>
              </View>
              <Text style={styles.featuredTitle}>{featured.name}</Text>
              <View style={styles.featuredProgress}>
                <View style={[styles.featuredProgressFill, { width: '65%' }]} />
              </View>
              <Text style={styles.featuredMeta}>65% Complete · Module 4</Text>
            </Pressable>
          </>
        )}

        <Text style={[styles.sectionH, { marginTop: spacing.xxl }]}>Categories</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsRow}
        >
          {categories.map((c) => (
            <Pressable
              key={c}
              testID={`lib-cat-${c}`}
              onPress={() => setCategory(c)}
              style={[styles.chip, category === c && styles.chipActive]}
            >
              <Text style={[styles.chipText, category === c && styles.chipTextActive]}>{c}</Text>
            </Pressable>
          ))}
        </ScrollView>

        <View style={[styles.grid, isWide && styles.gridWide]}>
          {filtered.map((t) => (
            <Pressable
              key={t.id}
              testID={`lib-topic-${t.id}`}
              style={[styles.card, shadows.soft]}
              onPress={() => router.push({ pathname: '/topic/[id]', params: { id: t.id } })}
            >
              <View style={styles.cardImg}>
                <Ionicons name="body-outline" size={40} color={colors.textTertiary} />
              </View>
              <View style={styles.cardBody}>
                <Text style={styles.cardSpec}>{t.specialty}</Text>
                <Text style={styles.cardName} numberOfLines={2}>{t.name}</Text>
              </View>
            </Pressable>
          ))}
        </View>
        {filtered.length === 0 && (
          <Text style={styles.emptyLine} testID="lib-empty">No courses match. Try another search.</Text>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  body: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xxxxl },
  bodyWide: { maxWidth: 1100, alignSelf: 'center', width: '100%', paddingHorizontal: spacing.xxxl },

  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: spacing.sm, marginBottom: spacing.lg },
  brand: { fontFamily: fonts.serifSemi, fontSize: 22, color: colors.text, letterSpacing: -0.5 },
  iconBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.bgSecondary, alignItems: 'center', justifyContent: 'center' },

  title: { fontFamily: fonts.serifSemi, fontSize: 34, color: colors.text, letterSpacing: -0.8, marginBottom: spacing.lg },

  searchBar: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    backgroundColor: colors.bgSecondary, borderRadius: radii.pill,
    paddingHorizontal: spacing.lg, height: 48, marginBottom: spacing.xl,
  },
  searchInput: { flex: 1, fontFamily: fonts.sans, fontSize: type.body, color: colors.text },

  sectionHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: spacing.md, marginBottom: spacing.md },
  sectionH: { fontFamily: fonts.serifSemi, fontSize: type.h3, color: colors.text, letterSpacing: -0.3 },
  seeAll: { fontFamily: fonts.sansMedium, fontSize: type.bodySm, color: colors.accent },

  featured: { backgroundColor: colors.bgElevated, borderRadius: radii.card, padding: spacing.xxl },
  featuredPill: { alignSelf: 'flex-start', backgroundColor: colors.accentSoft, paddingHorizontal: 10, paddingVertical: 4, borderRadius: radii.pill, marginBottom: spacing.md },
  featuredPillText: { fontFamily: fonts.sansSemi, fontSize: 11, color: colors.accentDeep, letterSpacing: 0.4 },
  featuredTitle: { fontFamily: fonts.serifSemi, fontSize: 22, color: colors.text, marginBottom: spacing.lg, letterSpacing: -0.4, lineHeight: 28 },
  featuredProgress: { height: 5, backgroundColor: colors.bgSecondary, borderRadius: 3, overflow: 'hidden', marginBottom: spacing.sm },
  featuredProgressFill: { height: '100%', backgroundColor: colors.accent, borderRadius: 3 },
  featuredMeta: { fontFamily: fonts.sans, fontSize: type.caption, color: colors.textSecondary },

  chipsRow: { gap: spacing.sm, paddingVertical: spacing.md, paddingRight: spacing.xl },
  chip: { paddingHorizontal: spacing.lg, paddingVertical: 10, borderRadius: radii.pill, backgroundColor: colors.bgSecondary, flexShrink: 0 },
  chipActive: { backgroundColor: colors.accent },
  chipText: { fontFamily: fonts.sansMedium, fontSize: type.bodySm, color: colors.textSecondary },
  chipTextActive: { color: colors.onInverse },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, marginTop: spacing.md },
  gridWide: {},
  card: { backgroundColor: colors.bgElevated, borderRadius: radii.card, padding: spacing.md, flexBasis: '48%', flexGrow: 1, minWidth: 160 },
  cardImg: { height: 120, borderRadius: radii.sm, backgroundColor: colors.bgSecondary, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.md },
  cardBody: {},
  cardSpec: { fontFamily: fonts.sansMedium, fontSize: 11, color: colors.textTertiary, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 4 },
  cardName: { fontFamily: fonts.sansSemi, fontSize: type.bodySm, color: colors.text, lineHeight: 20 },
  emptyLine: { fontFamily: fonts.sans, fontSize: type.bodySm, color: colors.textSecondary, textAlign: 'center', marginTop: spacing.xxl },
});
