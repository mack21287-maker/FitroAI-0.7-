import { ReactNode } from 'react';
import { View, StyleSheet } from 'react-native';
import { colors } from '@/src/theme';
import { MarketingNav } from './MarketingNav';
import { MarketingFooter } from './MarketingFooter';
import { CookieBanner } from './CookieBanner';
import { SupportChat } from './SupportChat';
import { ScrollRevealHost } from './ScrollReveal';

export function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollRevealHost
        style={{ flex: 1 }}
        contentContainerStyle={styles.content}
      >
        <MarketingNav />
        {children}
        <MarketingFooter />
      </ScrollRevealHost>
      <CookieBanner />
      <SupportChat />
    </View>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1 },
});
