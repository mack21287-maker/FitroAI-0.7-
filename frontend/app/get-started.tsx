import { useEffect } from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { colors } from '@/src/theme';
import { isOnboarded } from '@/src/user';
import { useAuth } from '@/src/context/AuthContext';

export default function GetStarted() {
  const router = useRouter();
  const { session, loading } = useAuth();

  useEffect(() => {
    if (loading) return;
    (async () => {
      const done = await isOnboarded();
      if (!done) {
        router.replace('/onboarding');
        return;
      }
      // Onboarded → require an auth session before entering the tabs
      router.replace(session ? '/(tabs)' : '/auth');
    })();
  }, [loading, session, router]);

  return (
    <View style={styles.container} testID="get-started-loading">
      <ActivityIndicator color={colors.accent} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
});
