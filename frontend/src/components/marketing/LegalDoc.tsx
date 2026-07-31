import { ReactNode } from 'react';
import { View, Text, StyleSheet, useWindowDimensions } from 'react-native';
import { MarketingLayout } from './MarketingLayout';
import { SeoHead } from './SeoHead';
import { colors, spacing, radii, fonts } from '@/src/theme';

type Block =
  | { type: 'p'; children: ReactNode }
  | { type: 'h2'; text: string }
  | { type: 'h3'; text: string }
  | { type: 'ul'; items: ReactNode[] }
  | { type: 'ol'; items: ReactNode[] }
  | { type: 'meta'; label: string; value: string }
  | { type: 'callout'; children: ReactNode }
  | { type: 'table'; headers: string[]; rows: string[][] };

export function LegalDoc({
  eyebrow,
  title,
  seoTitle,
  seoDescription,
  path,
  blocks,
}: {
  eyebrow: string;
  title: string;
  seoTitle: string;
  seoDescription: string;
  path: string;
  blocks: Block[];
}) {
  const { width } = useWindowDimensions();
  const isWide = width >= 900;

  return (
    <MarketingLayout>
      <SeoHead title={seoTitle} description={seoDescription} path={path} />
      <View style={[styles.wrap, isWide && styles.wide]}>
        <Text style={styles.eyebrow}>{eyebrow}</Text>
        <Text style={[styles.h1, isWide && { fontSize: 52, lineHeight: 58 }]}>{title}</Text>

        <View style={styles.body}>
          {blocks.map((b, i) => renderBlock(b, i))}
        </View>
      </View>
    </MarketingLayout>
  );
}

function renderBlock(b: Block, key: number) {
  switch (b.type) {
    case 'meta':
      return (
        <View key={key} style={styles.metaRow}>
          <Text style={styles.metaLabel}>{b.label}</Text>
          <Text style={styles.metaValue}>{b.value}</Text>
        </View>
      );
    case 'p':
      return <Text key={key} style={styles.p}>{b.children}</Text>;
    case 'h2':
      return <Text key={key} style={styles.h2}>{b.text}</Text>;
    case 'h3':
      return <Text key={key} style={styles.h3}>{b.text}</Text>;
    case 'ul':
      return (
        <View key={key} style={styles.list}>
          {b.items.map((it, i) => (
            <View key={i} style={styles.listItem}>
              <Text style={styles.bullet}>•</Text>
              <Text style={styles.p}>{it}</Text>
            </View>
          ))}
        </View>
      );
    case 'ol':
      return (
        <View key={key} style={styles.list}>
          {b.items.map((it, i) => (
            <View key={i} style={styles.listItem}>
              <Text style={styles.olNum}>{i + 1}.</Text>
              <Text style={styles.p}>{it}</Text>
            </View>
          ))}
        </View>
      );
    case 'callout':
      return (
        <View key={key} style={styles.callout}>
          <Text style={styles.calloutText}>{b.children}</Text>
        </View>
      );
    case 'table':
      return (
        <View key={key} style={styles.table}>
          <View style={styles.tableRow}>
            {b.headers.map((h, i) => (
              <Text key={i} style={[styles.tableCell, styles.tableHead, { flex: i === 0 ? 1.4 : 1 }]}>{h}</Text>
            ))}
          </View>
          {b.rows.map((row, ri) => (
            <View key={ri} style={[styles.tableRow, ri % 2 === 1 && { backgroundColor: colors.bgSecondary }]}>
              {row.map((c, ci) => (
                <Text key={ci} style={[styles.tableCell, { flex: ci === 0 ? 1.4 : 1 }]}>{c}</Text>
              ))}
            </View>
          ))}
        </View>
      );
  }
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: spacing.xl, paddingTop: 64, paddingBottom: 96 },
  wide: { maxWidth: 780, alignSelf: 'center', width: '100%' },
  eyebrow: { fontFamily: fonts.sansSemi, fontSize: 11, color: colors.accent, letterSpacing: 1.2, marginBottom: 12 },
  h1: { fontFamily: fonts.serifSemi, fontSize: 40, color: colors.text, letterSpacing: -1.2, lineHeight: 46 },

  body: { marginTop: spacing.xxxl, gap: 14 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  metaLabel: { fontFamily: fonts.sansSemi, fontSize: 13, color: colors.textSecondary },
  metaValue: { fontFamily: fonts.sans, fontSize: 13, color: colors.text },

  h2: {
    fontFamily: fonts.serifSemi, fontSize: 24, color: colors.text,
    letterSpacing: -0.4, marginTop: spacing.xxl, marginBottom: 4, lineHeight: 30,
  },
  h3: {
    fontFamily: fonts.sansSemi, fontSize: 16, color: colors.text,
    marginTop: spacing.lg, marginBottom: 2,
  },
  p: { fontFamily: fonts.sans, fontSize: 15, color: colors.text, lineHeight: 26 },

  list: { gap: 6, marginTop: 4 },
  listItem: { flexDirection: 'row', gap: 10, paddingRight: 4 },
  bullet: { fontFamily: fonts.sans, fontSize: 15, color: colors.accent, lineHeight: 26, width: 12 },
  olNum: { fontFamily: fonts.sansSemi, fontSize: 15, color: colors.accent, lineHeight: 26, width: 22 },

  callout: {
    backgroundColor: colors.bgSecondary,
    borderRadius: radii.card,
    padding: spacing.lg,
    borderLeftWidth: 3,
    borderLeftColor: colors.accent,
    marginVertical: 8,
  },
  calloutText: { fontFamily: fonts.sansMedium, fontSize: 14, color: colors.text, lineHeight: 24 },

  table: {
    borderWidth: 1, borderColor: colors.border,
    borderRadius: radii.card, overflow: 'hidden',
    marginTop: spacing.md, marginBottom: 4,
  },
  tableRow: { flexDirection: 'row', backgroundColor: colors.bgElevated, borderBottomWidth: 1, borderBottomColor: colors.border },
  tableCell: { flex: 1, padding: 12, fontFamily: fonts.sans, fontSize: 13, color: colors.text, lineHeight: 20 },
  tableHead: { fontFamily: fonts.sansSemi, fontSize: 11, color: colors.textSecondary, letterSpacing: 0.6, textTransform: 'uppercase', backgroundColor: colors.bgSecondary },
});
