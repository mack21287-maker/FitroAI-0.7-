import { View, Text, StyleSheet, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { MarketingLayout } from '@/src/components/marketing/MarketingLayout';
import { colors, spacing, radii, fonts } from '@/src/theme';

type Section = { h: string; body: string };

export function LegalPage({
  eyebrow,
  title,
  updated,
  sections,
}: {
  eyebrow: string;
  title: string;
  updated: string;
  sections: Section[];
}) {
  const { width } = useWindowDimensions();
  const isWide = width >= 900;

  return (
    <MarketingLayout>
      <View style={[styles.wrap, isWide && styles.wide]}>
        <View style={styles.demoBanner}>
          <Ionicons name="warning-outline" size={16} color={colors.warning} />
          <Text style={styles.demoBannerText}>
            This is placeholder content for demo purposes only. Real legal text will replace it before launch.
          </Text>
        </View>

        <Text style={styles.eyebrow}>{eyebrow}</Text>
        <Text style={[styles.h1, isWide && { fontSize: 52, lineHeight: 58 }]}>{title}</Text>
        <Text style={styles.updated}>Last updated: {updated}</Text>

        {sections.map((s, i) => (
          <View key={s.h} style={{ marginTop: spacing.xxxl }}>
            <Text style={styles.sh}>{i + 1}. {s.h}</Text>
            <Text style={styles.body}>{s.body}</Text>
          </View>
        ))}

        <View style={styles.footNote}>
          <Ionicons name="information-circle-outline" size={16} color={colors.textSecondary} />
          <Text style={styles.footNoteText}>
            Questions about this document? Email support@fitro.ai.
          </Text>
        </View>
      </View>
    </MarketingLayout>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: spacing.xl, paddingTop: 64, paddingBottom: 96, gap: spacing.md },
  wide: { maxWidth: 780, alignSelf: 'center', width: '100%' },
  demoBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#FDF3E0',
    borderWidth: 1, borderColor: '#F3D89A',
    padding: 12, borderRadius: radii.card,
  },
  demoBannerText: {
    flex: 1, fontFamily: fonts.sansMedium, fontSize: 13,
    color: '#7A5A1E', lineHeight: 19,
  },
  eyebrow: { fontFamily: fonts.sansSemi, fontSize: 11, color: colors.accent, letterSpacing: 1.2, marginTop: spacing.xl },
  h1: { fontFamily: fonts.serifSemi, fontSize: 40, color: colors.text, letterSpacing: -1.2, lineHeight: 46, marginTop: spacing.sm },
  updated: { fontFamily: fonts.sans, fontSize: 13, color: colors.textSecondary, marginTop: spacing.sm },
  sh: { fontFamily: fonts.serifSemi, fontSize: 22, color: colors.text, letterSpacing: -0.3, marginBottom: 10 },
  body: { fontFamily: fonts.sans, fontSize: 15, color: colors.text, lineHeight: 26 },
  footNote: {
    marginTop: spacing.xxxl,
    flexDirection: 'row', gap: 8, alignItems: 'flex-start',
    backgroundColor: colors.bgSecondary, padding: spacing.lg, borderRadius: radii.card,
  },
  footNoteText: { flex: 1, fontFamily: fonts.sans, fontSize: 13, color: colors.textSecondary, lineHeight: 20 },
});
