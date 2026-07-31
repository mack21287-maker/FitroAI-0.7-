import { View, ScrollView, Text, StyleSheet } from 'react-native';
import { ShareCard } from '@/src/components/share/ShareCard';
import { colors, fonts, spacing } from '@/src/theme';

/**
 * Visual QA for the 1080x1080 concept card — rendered at 50% scale so it
 * fits on typical viewports. Not linked from the app; open directly at
 * /share-card-preview to review.
 */
export default function ShareCardPreview() {
  return (
    <ScrollView contentContainerStyle={styles.wrap}>
      <Text style={styles.h1}>Share Card Preview</Text>

      <Text style={styles.caption}>Short analogy</Text>
      <View style={styles.scaler}>
        <View style={styles.slot}>
          <ShareCard
            topicName="RAAS"
            specialty="Renal Physiology"
            analogy="Think of RAAS like a chain of dominoes your kidneys knock over when blood pressure drops."
          />
        </View>
      </View>

      <Text style={styles.caption}>Medium analogy</Text>
      <View style={styles.scaler}>
        <View style={styles.slot}>
          <ShareCard
            topicName="Insulin Resistance"
            specialty="Endocrinology"
            analogy="Imagine your cells getting so used to a doorbell that they eventually stop answering — that's insulin resistance in one sentence."
          />
        </View>
      </View>

      <Text style={styles.caption}>Long analogy</Text>
      <View style={styles.scaler}>
        <View style={styles.slot}>
          <ShareCard
            topicName="Krebs Cycle"
            specialty="Biochemistry"
            analogy="Picture a factory that takes leftover food scraps, spins them through eight labelled stations, and at each one it pulls out a small energy-carrying token — those tokens are what your body actually spends to keep every cell running from the moment you wake up."
          />
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: spacing.xxl, gap: spacing.lg, backgroundColor: colors.bg, alignItems: 'flex-start' },
  h1: { fontFamily: fonts.serifSemi, fontSize: 28, color: colors.text },
  caption: { fontFamily: fonts.sansSemi, fontSize: 14, color: colors.textSecondary, marginTop: spacing.md },
  // Wraps the 1080x1080 card at 50% scale so it fits and still exports full-res.
  scaler: {
    width: 540, height: 540,
    overflow: 'hidden',
  },
  slot: {
    width: 1080, height: 1080,
    transform: [{ scale: 0.5 }],
    transformOrigin: 'top left' as any,
  },
});
