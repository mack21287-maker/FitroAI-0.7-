import { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, Pressable, ActivityIndicator,
  ScrollView, useWindowDimensions, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, radii, fonts } from '@/src/theme';
import { useAuth } from '@/src/context/AuthContext';

const LOGO = require('../assets/images/fitro-logo-transparent.png');

export default function Auth() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isWide = width >= 720;
  const { signInWithGoogle, session, loading: authLoading } = useAuth();

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && session) {
      router.replace('/(tabs)');
    }
  }, [session, authLoading, router]);

  const onGoogle = async () => {
    setError(null);
    setBusy(true);
    const { error: e } = await signInWithGoogle();
    if (e) {
      setError(e);
      setBusy(false);
    }
    // On success, browser redirects to Google → keep spinner visible
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={[styles.scroll, isWide && styles.scrollWide]}>
        <View style={styles.brandRow}>
          <Image source={LOGO} style={{ width: 32, height: 32 }} contentFit="contain" />
          <Text style={styles.brand}>Fitro</Text>
        </View>

        <View style={styles.center}>
          <Text style={styles.headline}>Welcome to Fitro.</Text>
          <Text style={styles.sublead}>
            One tap to sign in. We keep you logged in until you choose to log out.
          </Text>

          <Pressable
            testID="auth-google"
            onPress={onGoogle}
            disabled={busy}
            style={[styles.googleBtn, busy && { opacity: 0.7 }]}
          >
            {busy ? (
              <ActivityIndicator size="small" color={colors.text} />
            ) : (
              <>
                <GoogleG />
                <Text style={styles.googleText}>Continue with Google</Text>
              </>
            )}
          </Pressable>

          {error && (
            <View style={styles.errorRow} testID="auth-error">
              <Ionicons name="alert-circle" size={16} color={colors.error} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}
        </View>

        <View style={styles.fine}>
          <Text style={styles.fineText}>
            By continuing you agree to our{' '}
            <Text style={styles.fineLink} onPress={() => router.push('/terms')}>Terms</Text>{' '}
            and{' '}
            <Text style={styles.fineLink} onPress={() => router.push('/privacy')}>Privacy Policy</Text>.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

// Multi-color Google G mark (drawn with layered circles for a lightweight look).
function GoogleG() {
  return (
    <View style={{ width: 20, height: 20, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontFamily: fonts.sansBold, fontSize: 18, color: '#4285F4', letterSpacing: -0.5 }}>G</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: spacing.xl, paddingTop: spacing.xxl, flexGrow: 1 },
  scrollWide: { maxWidth: 480, alignSelf: 'center', width: '100%' },

  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: spacing.xxxxl },
  brand: { fontFamily: fonts.serifSemi, fontSize: 24, color: colors.text, letterSpacing: -0.6 },

  center: { flex: 1, justifyContent: 'center', gap: spacing.md },
  headline: { fontFamily: fonts.serifSemi, fontSize: 36, color: colors.text, letterSpacing: -1, lineHeight: 42 },
  sublead: {
    fontFamily: fonts.sans, fontSize: 16, color: colors.textSecondary, lineHeight: 25,
    marginBottom: spacing.xxl, maxWidth: 400,
  },

  googleBtn: {
    flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.bgElevated,
    borderWidth: 1, borderColor: colors.borderStrong,
    height: 56, borderRadius: radii.pill,
    paddingHorizontal: spacing.xl,
    ...(Platform.OS === 'web' ? { cursor: 'pointer' as any } : {}),
  },
  googleText: { fontFamily: fonts.sansSemi, fontSize: 16, color: colors.text, letterSpacing: -0.2 },

  errorRow: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 6,
    backgroundColor: '#FCEAE6', padding: 10, borderRadius: radii.button, marginTop: spacing.md,
  },
  errorText: { flex: 1, fontFamily: fonts.sansMedium, fontSize: 13, color: colors.error, lineHeight: 18 },

  fine: { paddingTop: spacing.xxl },
  fineText: { fontFamily: fonts.sans, fontSize: 11, color: colors.textTertiary, lineHeight: 16, textAlign: 'center' },
  fineLink: { color: colors.accentDeep, fontFamily: fonts.sansSemi },
});
