import { View, Text, StyleSheet, Pressable, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, usePathname } from 'expo-router';
import { colors, spacing, radii, type, fonts } from '@/src/theme';
import { BrandLogo } from './BrandLogo';

const LINKS: { label: string; href: string }[] = [
  { label: 'Pricing', href: '/pricing' },
  { label: 'About', href: '/about' },
];

export function MarketingNav() {
  const router = useRouter();
  const pathname = usePathname();
  const { width } = useWindowDimensions();
  const isWide = width >= 900;

  return (
    <SafeAreaView edges={['top']} style={styles.wrap}>
      <View style={[styles.nav, isWide && styles.navWide]}>
        <BrandLogo size={30} testID="marketing-nav-brand" />

        {isWide && (
          <View style={styles.links}>
            {LINKS.map((l) => {
              const active = pathname === l.href;
              return (
                <Pressable key={l.href} onPress={() => router.push(l.href as any)} testID={`nav-link-${l.label.toLowerCase().replace(' ', '-')}`}>
                  <Text style={[styles.link, active && styles.linkActive]}>{l.label}</Text>
                </Pressable>
              );
            })}
          </View>
        )}

        <View style={styles.right}>
          {isWide && (
            <Pressable onPress={() => router.push('/get-started')} testID="nav-signin">
              <Text style={styles.signIn}>Sign in</Text>
            </Pressable>
          )}
          <Pressable
            testID="nav-cta"
            onPress={() => router.push('/get-started')}
            style={styles.cta}
          >
            <Text style={styles.ctaText}>{isWide ? 'Start free trial' : 'Get started'}</Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: 'rgba(250,248,243,0.85)',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  nav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    gap: spacing.md,
  },
  navWide: { maxWidth: 1200, alignSelf: 'center', width: '100%', paddingHorizontal: spacing.xxxl },
  brand: { fontFamily: fonts.serifSemi, fontSize: 24, color: colors.text, letterSpacing: -0.6 },
  links: { flexDirection: 'row', gap: spacing.xxl },
  link: { fontFamily: fonts.sansMedium, fontSize: type.bodySm, color: colors.textSecondary },
  linkActive: { color: colors.text },
  right: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  signIn: { fontFamily: fonts.sansMedium, fontSize: type.bodySm, color: colors.text },
  cta: {
    backgroundColor: colors.text,
    paddingHorizontal: spacing.lg,
    height: 40,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaText: { fontFamily: fonts.sansSemi, color: colors.onInverse, fontSize: type.bodySm },
});
