import { Image } from 'expo-image';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { colors, fonts } from '@/src/theme';

const LOGO = require('../../../assets/images/fitro-logo-transparent.png');

export function BrandLogo({
  size = 32,
  showWordmark = true,
  onPress,
  testID = 'brand-logo',
}: {
  size?: number;
  showWordmark?: boolean;
  onPress?: () => void;
  testID?: string;
}) {
  const router = useRouter();
  const handle = onPress ?? (() => router.push('/'));

  return (
    <Pressable
      onPress={handle}
      style={styles.wrap}
      testID={testID}
      accessibilityLabel="Fitro"
    >
      <Image
        source={LOGO}
        style={{ width: size, height: size }}
        contentFit="contain"
        transition={0}
      />
      {showWordmark && (
        <Text style={[styles.wordmark, { fontSize: Math.round(size * 0.75) }]}>Fitro</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  wordmark: { fontFamily: fonts.serifSemi, color: colors.text, letterSpacing: -0.6 },
});
