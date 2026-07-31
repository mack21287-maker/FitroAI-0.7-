import { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Pressable, useWindowDimensions, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { colors, spacing, radii, type, fonts, shadows } from '@/src/theme';

const KEY = 'fitroai_cookie_consent_v1';

export function CookieBanner() {
  const [visible, setVisible] = useState(false);
  const { width } = useWindowDimensions();
  const isWide = width >= 720;
  const router = useRouter();

  useEffect(() => {
    (async () => {
      try {
        const v = await AsyncStorage.getItem(KEY);
        if (!v) setVisible(true);
      } catch {
        setVisible(true);
      }
    })();
  }, []);

  const decide = async (v: 'all' | 'essential') => {
    try { await AsyncStorage.setItem(KEY, v); } catch {}
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <View
      testID="cookie-banner"
      style={[styles.wrap, isWide && styles.wrapWide, shadows.cardLg]}
      pointerEvents="box-none"
    >
      {/* Top row: icon + text (never wraps into columns) */}
      <View style={styles.topRow}>
        <View style={styles.iconWrap}>
          <Ionicons name="hardware-chip-outline" size={18} color={colors.accent} />
        </View>
        <View style={styles.textCol}>
          <Text style={styles.title}>We use cookies to improve your experience</Text>
          <Text style={styles.body}>
            We use essential cookies to run Fitro, and optional cookies to understand how the
            product is used so we can make it better.{' '}
            <Text
              style={styles.link}
              onPress={() => router.push('/privacy')}
              testID="cookie-privacy-link"
            >
              Read our privacy policy
            </Text>
            .
          </Text>
        </View>
      </View>

      {/* Bottom row: buttons side by side */}
      <View style={styles.actions}>
        <Pressable
          testID="cookie-decline"
          onPress={() => decide('essential')}
          style={styles.btnGhost}
        >
          <Text style={styles.btnGhostText} numberOfLines={1}>Essential only</Text>
        </Pressable>
        <Pressable
          testID="cookie-accept"
          onPress={() => decide('all')}
          style={styles.btnDark}
        >
          <Text style={styles.btnDarkText} numberOfLines={1}>Accept all</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
    bottom: spacing.md,
    backgroundColor: colors.bgElevated,
    borderRadius: radii.cardLg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    zIndex: 60,
    ...(Platform.OS === 'web' ? { position: 'fixed' as any } : {}),
  },
  wrapWide: {
    maxWidth: 720,
    left: spacing.xl,
    right: undefined as any,
    bottom: spacing.xl,
  },
  topRow: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'flex-start',
    // No flexWrap here — this is what caused the text column to collapse
  },
  iconWrap: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: colors.accentSoft,
    alignItems: 'center', justifyContent: 'center',
    flexShrink: 0,
  },
  textCol: {
    flex: 1,
    minWidth: 0,        // critical on web so flex child can shrink and text wraps naturally
    gap: 4,
  },
  title: { fontFamily: fonts.serifSemi, fontSize: type.bodySm, color: colors.text, lineHeight: 22 },
  body: { fontFamily: fonts.sans, fontSize: type.caption, color: colors.textSecondary, lineHeight: 20 },
  link: { color: colors.accentDeep, fontFamily: fonts.sansSemi },

  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
    justifyContent: 'flex-end',
    flexWrap: 'wrap',
  },
  btnGhost: {
    paddingHorizontal: spacing.lg,
    height: 40,
    borderRadius: radii.pill,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.bgSecondary,
  },
  btnGhostText: { fontFamily: fonts.sansSemi, fontSize: type.caption, color: colors.text },
  btnDark: {
    paddingHorizontal: spacing.lg,
    height: 40,
    borderRadius: radii.pill,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.text,
  },
  btnDarkText: { fontFamily: fonts.sansSemi, fontSize: type.caption, color: colors.onInverse },
});
