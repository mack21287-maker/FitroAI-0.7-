import { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { colors, spacing, radii, type, fonts, shadows, APP_NAME } from '@/src/theme';
import { api } from '@/src/api';
import { getUserId } from '@/src/user';
import { useAuth } from '@/src/context/AuthContext';
import { getUserPlan, type EffectivePlan } from '@/src/lib/progressStore';

const AVATAR = 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=200&h=200&fit=crop&crop=faces&auto=format&q=80';

export default function Profile() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [plan, setPlan] = useState<EffectivePlan>('free');
  const [planLoading, setPlanLoading] = useState(true);
  const { session, signOut } = useAuth();

  useEffect(() => {
    (async () => {
      const uid = await getUserId();
      try {
        const u = await api.getUser(uid);
        setUser(u);
      } catch {}
      try {
        const p = await getUserPlan();
        setPlan(p);
      } catch {
        setPlan('free');
      } finally {
        setPlanLoading(false);
      }
    })();
  }, []);

  const planLabel: string = plan === 'pro_max' ? 'Pro Max' : plan === 'pro' ? 'Pro' : 'Free';
  const isPaid = plan === 'pro' || plan === 'pro_max';

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.topBar}>
          <Text style={styles.brand}>{APP_NAME}</Text>
        </View>
        <Text style={styles.title}>Profile</Text>

        <View style={[styles.profileCard, shadows.card]}>
          <Image source={{ uri: AVATAR }} style={styles.avatar} />
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>Student</Text>
            <Text style={styles.meta}>
              {user?.target_exam || 'General MBBS'} · {user?.level || 'student'}
            </Text>
            <Text style={styles.meta}>{user?.daily_minutes ?? 30} min/day study goal</Text>
          </View>
        </View>

        <View style={[styles.planCard, shadows.card]}>
          <View style={styles.planTop}>
            <View style={styles.planIcon}>
              <Ionicons
                name={plan === 'pro_max' ? 'star' : plan === 'pro' ? 'star-outline' : 'sparkles-outline'}
                size={20}
                color={colors.accent}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.planEyebrow}>CURRENT PLAN</Text>
              <Text style={styles.planName} testID="profile-current-plan">
                {planLoading ? '…' : planLabel}
              </Text>
            </View>
            {!isPaid && !planLoading && (
              <Pressable style={styles.upgradeBtn} testID="profile-upgrade" onPress={() => router.push('/pricing')}>
                <Text style={styles.upgradeText}>Upgrade</Text>
              </Pressable>
            )}
          </View>
          {!planLoading && plan === 'free' && (
            <Text style={styles.planDesc}>
              You&apos;re on the Free tier — 1 AI Tutor question per day. Upgrade for more.
            </Text>
          )}
          {!planLoading && plan === 'pro' && (
            <Text style={styles.planDesc}>
              You&apos;re on Pro — 15 AI Tutor questions per day, 5 recent topics in History.
            </Text>
          )}
        </View>

        <Text style={styles.sectionH}>Settings</Text>
        <View style={[styles.listCard, shadows.soft]}>
          <SettingRow icon="notifications-outline" label="Notifications" trailing={user?.notifications_opt_in ? 'On' : 'Off'} />
          <SettingRow icon="time-outline" label="Study goal" trailing={`${user?.daily_minutes ?? 30} min/day`} />
          <SettingRow icon="school-outline" label="Target exam" trailing={user?.target_exam || 'General MBBS'} last />
        </View>

        <Text style={styles.sectionH}>About</Text>
        <View style={[styles.listCard, shadows.soft]}>
          <SettingLink
            icon="chatbubbles-outline"
            label="Support"
            hint="Chat with Fitra"
            onPress={() => router.push('/support')}
            testID="profile-link-support"
          />
          <SettingLink
            icon="information-circle-outline"
            label="About Us"
            onPress={() => router.push('/about')}
            testID="profile-link-about"
          />
          <SettingLink
            icon="shield-checkmark-outline"
            label="Privacy Policy"
            onPress={() => router.push('/privacy')}
            testID="profile-link-privacy"
          />
          <SettingLink
            icon="document-text-outline"
            label="Terms of Service"
            onPress={() => router.push('/terms')}
            testID="profile-link-terms"
            last
          />
        </View>

        {session && (
          <>
            <Text style={styles.sectionH}>Account</Text>
            <View style={[styles.listCard, shadows.soft]}>
              <View style={styles.rowInline}>
                <View style={styles.rowLeft}>
                  <Ionicons name="mail-outline" size={18} color={colors.text} />
                  <Text style={styles.rowLabel} numberOfLines={1}>Signed in as</Text>
                </View>
                <Text style={styles.rowTrailing} numberOfLines={1} testID="profile-account-email">
                  {session.user?.email}
                </Text>
              </View>
              <Pressable
                testID="profile-signout"
                onPress={async () => {
                  await signOut();
                  router.replace('/auth');
                }}
                style={styles.signOutBtn}
              >
                <Ionicons name="log-out-outline" size={18} color={colors.error} />
                <Text style={styles.signOutText}>Log out</Text>
              </Pressable>
            </View>
          </>
        )}

        <View style={styles.disclaimer}>
          <Ionicons name="information-circle-outline" size={14} color={colors.textSecondary} />
          <Text style={styles.disclaimerText}>
            Fitro is an educational study tool. It does not provide medical, diagnostic, or legal advice.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function SettingRow({ icon, label, trailing, last }: { icon: any; label: string; trailing?: string; last?: boolean }) {
  return (
    <View style={[styles.settingRow, !last && styles.settingRowDivider]}>
      <View style={styles.settingIcon}>
        <Ionicons name={icon} size={18} color={colors.text} />
      </View>
      <Text style={styles.settingLabel}>{label}</Text>
      <Text style={styles.settingTrailing}>{trailing}</Text>
    </View>
  );
}

function SettingLink({
  icon,
  label,
  hint,
  onPress,
  testID,
  last,
}: {
  icon: any;
  label: string;
  hint?: string;
  onPress: () => void;
  testID?: string;
  last?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.settingRow,
        !last && styles.settingRowDivider,
        pressed && { opacity: 0.6 },
      ]}
    >
      <View style={styles.settingIcon}>
        <Ionicons name={icon} size={18} color={colors.text} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.settingLabel}>{label}</Text>
        {hint && <Text style={styles.settingHint}>{hint}</Text>}
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  body: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xxxxl },
  topBar: { paddingTop: spacing.sm },
  brand: { fontFamily: fonts.serifSemi, fontSize: 22, color: colors.text, letterSpacing: -0.5 },
  title: { fontFamily: fonts.serifSemi, fontSize: 34, color: colors.text, letterSpacing: -0.8, marginTop: spacing.xl, marginBottom: spacing.xl },

  profileCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, backgroundColor: colors.bgElevated, borderRadius: radii.card, padding: spacing.xl, marginBottom: spacing.lg },
  avatar: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.bgSecondary },
  name: { fontFamily: fonts.serifSemi, fontSize: 20, color: colors.text, letterSpacing: -0.3 },
  meta: { fontFamily: fonts.sans, fontSize: type.caption, color: colors.textSecondary, marginTop: 2 },

  planCard: { backgroundColor: colors.bgElevated, borderRadius: radii.card, padding: spacing.xl, marginBottom: spacing.xxl },
  planTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  planIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
  planEyebrow: { fontFamily: fonts.sansMedium, fontSize: 10, color: colors.textSecondary, letterSpacing: 0.8, textTransform: 'uppercase' },
  planName: { fontFamily: fonts.serifSemi, fontSize: 20, color: colors.text, letterSpacing: -0.3 },
  upgradeBtn: { backgroundColor: colors.text, paddingHorizontal: 14, paddingVertical: 8, borderRadius: radii.pill },
  upgradeText: { fontFamily: fonts.sansSemi, color: colors.onInverse, fontSize: type.caption },
  planDesc: { fontFamily: fonts.sans, fontSize: type.caption, color: colors.textSecondary, marginTop: spacing.md, lineHeight: 20 },

  sectionH: { fontFamily: fonts.serifSemi, fontSize: type.h3, color: colors.text, letterSpacing: -0.3, marginBottom: spacing.md },

  listCard: { backgroundColor: colors.bgElevated, borderRadius: radii.card, paddingHorizontal: spacing.xl, marginBottom: spacing.xxl },
  settingRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.lg, gap: spacing.md },
  settingRowDivider: { borderBottomWidth: 1, borderBottomColor: colors.border },
  settingIcon: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.bgSecondary, alignItems: 'center', justifyContent: 'center' },
  settingLabel: { flex: 1, fontFamily: fonts.sansMedium, fontSize: type.bodySm, color: colors.text },
  settingHint: { fontFamily: fonts.sans, fontSize: 11, color: colors.textSecondary, marginTop: 2 },
  settingTrailing: { fontFamily: fonts.sans, fontSize: type.caption, color: colors.textSecondary },

  disclaimer: { flexDirection: 'row', alignItems: 'center', gap: 6, padding: spacing.md, backgroundColor: colors.bgSecondary, borderRadius: radii.button },
  disclaimerText: { fontFamily: fonts.sans, fontSize: 11, color: colors.textSecondary, flex: 1, lineHeight: 16 },

  rowInline: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.lg, gap: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border },
  rowLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, flex: 1 },
  rowLabel: { fontFamily: fonts.sansMedium, fontSize: type.bodySm, color: colors.text },
  rowTrailing: { fontFamily: fonts.sans, fontSize: type.caption, color: colors.textSecondary, maxWidth: 200 },
  signOutBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: spacing.lg },
  signOutText: { fontFamily: fonts.sansSemi, fontSize: type.bodySm, color: colors.error },
});
