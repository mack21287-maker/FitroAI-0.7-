import { useEffect } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { colors, spacing, fonts } from '@/src/theme';
import { useAuth } from '@/src/context/AuthContext';

/**
 * OAuth callback landing route.
 * The Supabase client is initialised with detectSessionInUrl: true on web, so
 * it will automatically exchange the ?code=... query param for a session and
 * emit a SIGNED_IN event through onAuthStateChange. We just wait for the
 * AuthContext to reflect the new session, then bounce to the tabs.
 */
export default function AuthCallback() {
  const router = useRouter();
  const { session, loading } = useAuth();

  useEffect(() => {
    if (loading) return;
    // Give supabase-js a beat to finish the code exchange the first time
    // (detectSessionInUrl fires shortly after mount).
    const timer = setTimeout(() => {
      router.replace(session ? '/(tabs)' : '/auth');
    }, session ? 100 : 1500);
    return () => clearTimeout(timer);
  }, [loading, session, router]);

  return (
    <View style={styles.wrap} testID="auth-callback">
      <ActivityIndicator color={colors.accent} />
      <Text style={styles.text}>Signing you in…</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  text: { fontFamily: fonts.sansMedium, fontSize: 14, color: colors.textSecondary },
});
