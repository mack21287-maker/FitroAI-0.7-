import { useLocalSearchParams, useRouter } from 'expo-router';
import { View, Text, StyleSheet, Pressable, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, radii, type, fonts, shadows } from '@/src/theme';

/** Post-checkout landing screen. Dodo redirects here after a successful
 * hosted checkout (see backend _dodo_create_checkout return_url). We treat
 * this purely as a UX/confirmation surface — the actual entitlement to
 * Pro / Pro Max is granted by the verified webhook that lands on
 * /api/webhooks/dodo, NOT by the mere fact that the browser landed here.
 * That's why we show a soft "processing" note if the plan indicator says
 * pro_max but the caller's session hasn't reflected it yet.
 */
export default function CheckoutSuccess() {
  const router = useRouter();
  const params = useLocalSearchParams<{ plan?: string; cycle?: string }>();
  const { width } = useWindowDimensions();
  const isWide = width >= 900;

  const planLabel = params.plan === 'pro_max' ? 'Pro Max' : 'Pro';
  const cycleLabel = params.cycle === 'yearly' ? 'annual' : 'monthly';

  return (
    <SafeAreaView style={styles.safe} edges={['top']} testID="checkout-success-screen">
      <View style={[styles.wrap, isWide && styles.wrapWide]}>
        <View style={[styles.card, shadows.cardLg]}>
          <View style={styles.iconWrap}>
            <Ionicons name="checkmark-circle" size={56} color={colors.accent} />
          </View>

          <Text style={styles.title} testID="checkout-success-title">
            You&apos;re in! Welcome to {planLabel}.
          </Text>
          <Text style={styles.sub}>
            Your {cycleLabel} subscription is being activated. It usually shows up in the
            app within a few seconds — if it takes longer than a minute, pull to refresh
            on the Home tab.
          </Text>

          <Pressable
            testID="checkout-success-cta"
            onPress={() => router.replace('/(tabs)')}
            style={[styles.cta]}
          >
            <Text style={styles.ctaText}>Go to Home</Text>
            <Ionicons name="arrow-forward" size={17} color={colors.onInverse} />
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  wrap: { flex: 1, padding: spacing.lg, justifyContent: 'center' },
  wrapWide: { maxWidth: 720, alignSelf: 'center', width: '100%', paddingHorizontal: 48 },
  card: {
    padding: spacing.xxxl,
    borderRadius: radii.cardLg,
    backgroundColor: colors.bgElevated,
    alignItems: 'center',
    gap: 14,
  },
  iconWrap: { marginBottom: 4 },
  title: {
    fontFamily: fonts.serifSemi,
    fontSize: type.h2,
    color: colors.text,
    textAlign: 'center',
  },
  sub: {
    fontFamily: fonts.sans,
    fontSize: type.bodySm,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    maxWidth: 440,
    marginBottom: 10,
  },
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.bgInverse,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: radii.pill,
  },
  ctaText: {
    color: colors.onInverse,
    fontFamily: fonts.sansSemi,
    fontSize: 15,
  },
});
