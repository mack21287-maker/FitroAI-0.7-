import { forwardRef } from 'react';
import { View, Text, Image, StyleSheet, Platform } from 'react-native';

// Canvas is a fixed 1080x1080 layout matching the Fitro Share Card template.
// All values are baked-in pixels rather than theme spacing so what the user
// sees is exactly what the exported PNG contains.
const SIZE = 1080;

const BRAND = {
  bg: '#FAF8F3',        // warm white outer canvas
  card: '#FFFFFF',      // inset card
  text: '#1C1B18',      // warm black
  textMuted: '#7A736A', // sub-label gray
  accent: '#C87A5C',    // terracotta
  accentMid: '#D9987F', // lighter terracotta (dash 2)
  accentSoft: '#EFCDBB',// lightest terracotta (dash 3)
  serif: 'Fraunces',
  sans: 'Jost',
  sansSemi: 'Jost-SemiBold',
  sansBold: 'Jost-Bold',
};

export type ShareCardProps = {
  topicName: string;   // "RAAS Explained"
  specialty: string;   // "Renal Physiology"
  analogy: string;     // plain-language analogy body
};

/**
 * Off-screen 1080x1080 concept card. Rendered as a normal React Native View
 * so react-native-view-shot (native) or html-to-image (web) can capture it.
 * The parent should mount this inside a container positioned off-screen.
 */
export const ShareCard = forwardRef<View, ShareCardProps>(function ShareCard(
  { topicName, specialty, analogy },
  ref,
) {
  // Uppercase the two labels
  const topicLabel = `${(topicName || '').trim().toUpperCase()} EXPLAINED`;
  const specialtyLabel = (specialty || '').trim().toUpperCase();

  // Adaptive serif size for the analogy so long/short text both fit gracefully.
  // Bands: very short → giant serif; very long → smaller serif with tighter line-height.
  const len = (analogy || '').length;
  const analogyFontSize =
    len > 320 ? 40 :
    len > 240 ? 46 :
    len > 180 ? 52 :
    len > 130 ? 60 :
    len > 90 ? 72 :
    len > 50 ? 82 :
    92;
  const analogyLineHeight = Math.round(analogyFontSize * 1.14);

  return (
    <View
      ref={ref}
      collapsable={false}
      style={styles.canvas}
      testID="share-card-canvas"
    >
      {/* Top-left brand */}
      <View style={styles.brandRow}>
        <Image
          source={require('../../../assets/images/fitro-logo-transparent.png')}
          style={styles.logoMark}
          resizeMode="contain"
        />
        <Text style={styles.wordmark}>FITRO</Text>
      </View>

      {/* Inset white card */}
      <View style={styles.insetCard}>
        <View style={styles.leftBar} />

        <View style={styles.insetInner}>
          {/* Label row: TOPIC · SPECIALTY */}
          <View style={styles.labelRow}>
            <Text style={styles.topicLabel} numberOfLines={2} adjustsFontSizeToFit>
              {topicLabel}
            </Text>
            {!!specialtyLabel && (
              <Text style={styles.specialtyLabel} numberOfLines={1} adjustsFontSizeToFit>
                {specialtyLabel}
              </Text>
            )}
          </View>

          {/* Centerpiece serif analogy */}
          <View style={styles.analogyWrap}>
            <Text
              style={[
                styles.analogyText,
                { fontSize: analogyFontSize, lineHeight: analogyLineHeight },
              ]}
              numberOfLines={9}
              adjustsFontSizeToFit
              minimumFontScale={0.45}
            >
              {(analogy || '').trim()}
            </Text>
          </View>

          {/* Bottom label with tricolor dashes */}
          <View style={styles.dashesRow}>
            <View style={[styles.dash, { backgroundColor: BRAND.accent }]} />
            <View style={[styles.dash, { backgroundColor: BRAND.accentMid }]} />
            <View style={[styles.dash, { backgroundColor: BRAND.accentSoft }]} />
            <Text style={styles.dashLabel}>One concept, one card</Text>
          </View>
        </View>
      </View>

      {/* Footer strip */}
      <View style={styles.footer}>
        <Text style={styles.footerLeft}>
          <Text style={styles.footerMuted}>Explained by </Text>
          <Text style={styles.footerBrand}>Fitro</Text>
          <Text style={styles.footerMuted}> — understand any medical concept, simply.</Text>
        </Text>
        <Text style={styles.footerUrl}>FITRO.CO.IN</Text>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  canvas: {
    width: SIZE,
    height: SIZE,
    backgroundColor: BRAND.bg,
    paddingHorizontal: 60,
    paddingTop: 60,
    paddingBottom: 40,
    justifyContent: 'flex-start',
    // Force explicit width/height on web so html-to-image captures the full 1080x1080
    ...(Platform.OS === 'web' ? { boxSizing: 'border-box' as any } : {}),
  },

  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 24,
  },
  logoMark: { width: 44, height: 44 },
  wordmark: {
    fontFamily: BRAND.sansBold,
    fontSize: 28,
    color: BRAND.text,
    letterSpacing: 3.5,
  },

  insetCard: {
    flex: 1,
    backgroundColor: BRAND.card,
    borderRadius: 28,
    flexDirection: 'row',
    overflow: 'hidden',
  },
  leftBar: {
    width: 6,
    backgroundColor: BRAND.accent,
    marginLeft: 44,
    marginVertical: 44,
    borderRadius: 3,
  },
  insetInner: {
    flex: 1,
    paddingLeft: 32,
    paddingRight: 60,
    paddingVertical: 60,
    justifyContent: 'space-between',
  },

  labelRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    gap: 16,
  },
  topicLabel: {
    fontFamily: BRAND.sansBold,
    fontSize: 28,
    color: BRAND.accent,
    letterSpacing: 3,
  },
  specialtyLabel: {
    fontFamily: BRAND.sansSemi,
    fontSize: 22,
    color: BRAND.textMuted,
    letterSpacing: 2.5,
  },

  analogyWrap: {
    flex: 1,
    justifyContent: 'center',
    paddingVertical: 20,
  },
  analogyText: {
    fontFamily: BRAND.serif,
    color: BRAND.text,
    letterSpacing: -1.2,
  },

  dashesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dash: {
    width: 14,
    height: 24,
    borderRadius: 2,
  },
  dashLabel: {
    fontFamily: BRAND.sans,
    fontSize: 20,
    color: BRAND.textMuted,
    marginLeft: 12,
  },

  footer: {
    marginTop: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 24,
  },
  footerLeft: {
    flex: 1,
    fontSize: 18,
    fontFamily: BRAND.sans,
    lineHeight: 24,
  },
  footerMuted: { color: BRAND.textMuted, fontFamily: BRAND.sans },
  footerBrand: { color: BRAND.text, fontFamily: BRAND.sansBold },
  footerUrl: {
    fontFamily: BRAND.sansBold,
    fontSize: 20,
    color: BRAND.accent,
    letterSpacing: 2.5,
  },
});
