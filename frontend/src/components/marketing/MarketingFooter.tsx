import { View, Text, StyleSheet, Pressable, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, type, fonts } from '@/src/theme';
import { BrandLogo } from './BrandLogo';

const COLS: { title: string; items: { label: string; href: string }[] }[] = [
  {
    title: 'Product',
    items: [
      { label: 'Pricing', href: '/pricing' },
      { label: 'About', href: '/about' },
      { label: 'Get started', href: '/get-started' },
    ],
  },
  {
    title: 'Legal',
    items: [
      { label: 'Terms of Service', href: '/terms' },
      { label: 'Privacy Policy', href: '/privacy' },
      { label: 'Cookie Policy', href: '/cookies' },
    ],
  },
  {
    title: 'Contact',
    items: [
      { label: 'support@fitro.in', href: '/about' },
    ],
  },
];

export function MarketingFooter() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isWide = width >= 900;

  return (
    <View style={styles.wrap}>
      <View style={[styles.inner, isWide && styles.innerWide]}>
        <View style={styles.brandCol}>
          <BrandLogo size={32} testID="footer-brand" />
          <Text style={styles.tag}>
            Understanding first. Memorization second. Built for medical and MD students who want
            hard concepts to actually make sense.
          </Text>
          <View style={styles.disclaim}>
            <Ionicons name="information-circle-outline" size={14} color={colors.textSecondary} />
            <Text style={styles.disclaimText}>
              Educational tool only. Not medical advice or a clinical decision aid.
            </Text>
          </View>
        </View>

        <View style={[styles.links, isWide && styles.linksWide]}>
          {COLS.map((col) => (
            <View key={col.title} style={styles.col}>
              <Text style={styles.colTitle}>{col.title}</Text>
              {col.items.map((it) => (
                <Pressable
                  key={it.label}
                  onPress={() => router.push(it.href as any)}
                  testID={`footer-${it.label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                >
                  <Text style={styles.colLink}>{it.label}</Text>
                </Pressable>
              ))}
            </View>
          ))}
        </View>
      </View>

      <View style={[styles.bottom, isWide && styles.innerWide]}>
        <Text style={styles.copy}>© 2026 Fitro. All rights reserved.</Text>
        <Text style={styles.copy}>fitro.in</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: colors.bgSecondary,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xxxxl,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  inner: { gap: spacing.xxxl },
  innerWide: { maxWidth: 1200, alignSelf: 'center', width: '100%', flexDirection: 'row', gap: spacing.xxxxl },
  brandCol: { flex: 1.2, gap: spacing.md, maxWidth: 380 },
  tag: { fontFamily: fonts.sans, fontSize: type.bodySm, color: colors.textSecondary, lineHeight: 22 },
  disclaim: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, marginTop: spacing.sm },
  disclaimText: { flex: 1, fontFamily: fonts.sans, fontSize: type.caption, color: colors.textSecondary, lineHeight: 18 },

  links: { gap: spacing.xxl },
  linksWide: { flex: 2, flexDirection: 'row', justifyContent: 'space-between' },
  col: { gap: spacing.sm, minWidth: 140 },
  colTitle: { fontFamily: fonts.sansSemi, fontSize: type.caption, color: colors.text, letterSpacing: 0.6, textTransform: 'uppercase', marginBottom: spacing.xs },
  colLink: { fontFamily: fonts.sans, fontSize: type.bodySm, color: colors.textSecondary, paddingVertical: 4 },

  bottom: {
    marginTop: spacing.xxxl,
    paddingTop: spacing.xl,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md,
    flexWrap: 'wrap',
  },
  copy: { fontFamily: fonts.sans, fontSize: type.caption, color: colors.textTertiary },
});
