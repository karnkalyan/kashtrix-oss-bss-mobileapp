import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View, ScrollView, TextInput, TouchableOpacity, Image } from 'react-native';
import { StackNavigationProp } from '@react-navigation/stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HomeStackParamList } from '../navigation/types';
import { theme } from '../theme/theme';
import { Header } from '../components/layout/Header';
import { Button } from '../components/ui/Button';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useAlert } from '../components/ui/AlertProvider';
import { apiRequest, getIspName } from '../api/client';

interface ReferFriendScreenProps {
  navigation: StackNavigationProp<HomeStackParamList, 'ReferFriend'>;
}

export const ReferFriendScreen: React.FC<ReferFriendScreenProps> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const { showAlert } = useAlert();
  const [friendName, setFriendName] = useState('');
  const [friendPhone, setFriendPhone] = useState('');
  const [friendEmail, setFriendEmail] = useState('');
  const [friendAddress, setFriendAddress] = useState('');
  const [referrals, setReferrals] = useState<any[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [ispName, setIspName] = useState('your ISP');

  useEffect(() => {
    Promise.all([
      apiRequest<{ data: any }>('/customer/profile'),
      apiRequest<{ data: any[] }>('/customer/profile/referrals').catch(() => ({ data: [] })),
    ])
      .then(([profileResult, referralResult]) => {
        setIspName(getIspName(profileResult.data));
        setReferrals(referralResult.data || profileResult.data?.referrals || []);
      })
      .catch(() => undefined);
  }, []);

  const submitReferral = async () => {
    if (!friendName.trim() || !friendPhone.trim()) {
      showAlert('Missing Details', 'Friend name and phone are required.');
      return;
    }
    setSubmitting(true);
    try {
      const result = await apiRequest<{ data: any }>('/customer/profile/referrals', {
        method: 'POST',
        body: JSON.stringify({
          friendName: friendName.trim(),
          friendPhone: friendPhone.trim(),
          friendEmail: friendEmail.trim(),
          friendAddress: friendAddress.trim(),
        }),
      });
      setReferrals([result.data, ...referrals]);
      setFriendName('');
      setFriendPhone('');
      setFriendEmail('');
      setFriendAddress('');
      showAlert('Referral Submitted', 'Referral sent for approval. Once approved, both of you will receive the offer.');
    } catch (error) {
      showAlert('Referral Failed', error instanceof Error ? error.message : 'Unable to submit referral.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyLink = () => {
    showAlert('Copied', 'Referral link copied to clipboard.');
  };

  return (
    <View style={[styles.container, { paddingBottom: insets.bottom }]}>
      <Header title="Refer & Earn" showBack={true} onBackPress={() => navigation.goBack()} />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Banner header card with gradient */}
        <LinearGradient
          colors={[theme.colors.primary, theme.colors.secondary]}
          style={styles.bannerCard}
        >
          <View style={styles.bannerLeft}>
            <Text style={styles.bannerTitle}>Get 1 Month Free</Text>
            <Text style={styles.bannerDesc}>
              Refer your friends to {ispName} and earn free internet when they get activated!
            </Text>
          </View>
          <MaterialIcons name="redeem" size={80} style={styles.bannerIcon} />
        </LinearGradient>

        {/* Share Referral Link / Validation Input */}
        <View style={[styles.card, theme.shadows.soft]}>
          <Text style={styles.cardTitle}>Friend Details</Text>
          {[
            ['Friend Name', friendName, setFriendName, 'default'],
            ['Phone Number', friendPhone, setFriendPhone, 'phone-pad'],
            ['Email', friendEmail, setFriendEmail, 'email-address'],
            ['Address', friendAddress, setFriendAddress, 'default'],
          ].map(([label, value, setter, keyboard]: any) => (
            <View key={label} style={styles.inputContainer}>
              <Text style={styles.inputLabel}>{label}</Text>
              <TextInput
                style={styles.textInput}
                placeholder={label}
                placeholderTextColor={theme.colors.outlineVariant}
                keyboardType={keyboard}
                value={value}
                onChangeText={setter}
              />
            </View>
          ))}

          <Button title="Submit Referral" onPress={submitReferral} loading={submitting} style={styles.validateBtn} />
          <Text style={styles.offerNote}>Once approved, both you and your friend will receive the active referral offer.</Text>
        </View>

        {/* How It Works Timeline */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>How it Works</Text>
          <View style={styles.timeline}>
            {/* Step 1 */}
            <View style={styles.timelineItem}>
              <View style={styles.timelineIconWrapper}>
                <View style={[styles.timelineIcon, { backgroundColor: theme.colors.primaryContainer }]}>
                  <MaterialIcons name="person-add" size={20} color={theme.colors.secondary} />
                </View>
                <View style={styles.timelineLine} />
              </View>
              <View style={styles.timelineContent}>
                <Text style={styles.stepTitle}>Invite Friends</Text>
                <Text style={styles.stepDesc}>
                  Share your unique referral link with friends via WhatsApp, Email, or SMS.
                </Text>
              </View>
            </View>

            {/* Step 2 */}
            <View style={styles.timelineItem}>
              <View style={styles.timelineIconWrapper}>
                <View style={[styles.timelineIcon, { backgroundColor: theme.colors.secondaryContainer }]}>
                  <MaterialIcons name="router" size={20} color={theme.colors.secondary} />
                </View>
                <View style={styles.timelineLine} />
              </View>
              <View style={styles.timelineContent}>
                <Text style={styles.stepTitle}>They Join</Text>
                <Text style={styles.stepDesc}>
                  When your friend signs up for a {ispName} connection using your referral link.
                </Text>
              </View>
            </View>

            {/* Step 3 */}
            <View style={styles.timelineItem}>
              <View style={styles.timelineIconWrapper}>
                <View style={[styles.timelineIcon, { backgroundColor: 'rgba(16, 185, 129, 0.1)' }]}>
                  <MaterialIcons name="redeem" size={20} color={theme.colors.primary} />
                </View>
              </View>
              <View style={styles.timelineContent}>
                <Text style={styles.stepTitle}>You Get Rewards</Text>
                <Text style={styles.stepDesc}>
                  You get 1 month of free internet once their connection is successfully activated.
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Referral Status Lists */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Referral Status</Text>
            <TouchableOpacity onPress={() => showAlert('Referral History', 'Showing complete referral list...')}>
              <Text style={styles.viewAllText}>VIEW ALL</Text>
            </TouchableOpacity>
          </View>

          <View style={[styles.card, { padding: 0 }]}>
            {referrals.length === 0 ? (
              <Text style={styles.emptyText}>No referrals submitted yet.</Text>
            ) : referrals.map((item: any) => (
              <View
                key={item.id}
                style={[
                  styles.referralRow,
                  false && styles.borderBottom,
                ]}
              >
                <View style={styles.referralLeft}>
                  <View style={styles.referralAvatarWrapper}>
                    <MaterialIcons name="person" size={22} color={theme.colors.primary} />
                  </View>
                  <View>
                    <Text style={styles.referralName}>{item.friendName}</Text>
                    <Text style={styles.referralDate}>{item.friendPhone} - {item.friendEmail || 'No email'}</Text>
                  </View>
                </View>

                <View style={styles.referralRight}>
                  <View
                    style={[
                      styles.statusPill,
                      item.status === 'approved' ? styles.pillSuccess : styles.pillPending,
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusPillText,
                        item.status === 'approved' ? styles.textSuccess : styles.textPending,
                      ]}
                    >
                      {String(item.status || 'pending').toUpperCase()}
                    </Text>
                  </View>
                  <Text style={styles.rewardText}>Offer pending approval</Text>
                </View>
              </View>
            ))}
          </View>
        </View>

        {/* Terms Footer */}
        <Text style={styles.termsText}>
          Subject to <Text style={styles.termsLink}>Terms & Conditions</Text>. Free month rewards are applied within 48 hours of successful installation.
        </Text>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  scrollContent: {
    paddingHorizontal: theme.spacing.containerPadding,
    paddingBottom: 140,
  },
  bannerCard: {
    flexDirection: 'row',
    borderRadius: theme.radius.xxl,
    padding: 20,
    marginTop: 8,
    alignItems: 'center',
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  bannerLeft: {
    flex: 1,
    paddingRight: 8,
  },
  bannerTitle: {
    ...theme.typography.headlineLgMobile,
    color: theme.colors.white,
    fontWeight: '700',
  },
  bannerDesc: {
    ...theme.typography.bodySm,
    color: 'rgba(255, 255, 255, 0.8)',
    marginTop: 6,
    lineHeight: 18,
  },
  bannerIcon: {
    color: theme.colors.white,
    opacity: 0.15,
    marginRight: -10,
  },
  card: {
    backgroundColor: theme.colors.white,
    borderRadius: theme.radius.xxl,
    padding: 20,
    marginTop: theme.spacing.gutter,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.4)',
  },
  cardTitle: {
    ...theme.typography.titleMd,
    fontSize: 14,
    color: theme.colors.textPrimary,
    fontWeight: '700',
    marginBottom: 10,
  },
  copyLinkContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surfaceContainerLow,
    height: 52,
    borderRadius: theme.radius.xl,
    paddingHorizontal: 16,
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  linkText: {
    ...theme.typography.monoData,
    color: theme.colors.textPrimary,
  },
  copyIconBtn: {
    padding: 6,
  },
  divider: {
    height: 1,
    backgroundColor: theme.colors.surfaceContainerLow,
    marginVertical: 20,
  },
  inputContainer: {
    gap: 6,
    marginBottom: 12,
  },
  inputLabel: {
    ...theme.typography.labelCaps,
    color: theme.colors.textSecondary,
    fontSize: 10,
    paddingHorizontal: 4,
  },
  textInput: {
    backgroundColor: theme.colors.background,
    height: 52,
    borderRadius: theme.radius.xl,
    paddingHorizontal: 16,
    ...theme.typography.bodySm,
    color: theme.colors.textPrimary,
    borderWidth: 1.5,
    borderColor: theme.colors.surfaceContainerLow,
  },
  validateBtn: {
    height: 52,
    marginTop: 8,
  },
  offerNote: {
    ...theme.typography.bodySm,
    color: theme.colors.textSecondary,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 12,
  },
  emptyText: {
    ...theme.typography.bodySm,
    color: theme.colors.textSecondary,
    padding: 16,
    textAlign: 'center',
  },
  statusRowQualified: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 16,
    paddingHorizontal: 4,
  },
  statusTextQualified: {
    ...theme.typography.bodySm,
    color: theme.colors.primary,
    fontWeight: '600',
  },
  statusRowRejected: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 16,
    paddingHorizontal: 4,
  },
  statusTextRejected: {
    ...theme.typography.bodySm,
    color: theme.colors.error,
    fontWeight: '600',
  },
  section: {
    marginTop: theme.spacing.gutter,
  },
  sectionTitle: {
    ...theme.typography.titleMd,
    color: theme.colors.textPrimary,
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 16,
  },
  timeline: {
    paddingLeft: 8,
  },
  timelineItem: {
    flexDirection: 'row',
    gap: 16,
    paddingBottom: 24,
  },
  timelineIconWrapper: {
    alignItems: 'center',
    position: 'relative',
  },
  timelineIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  timelineLine: {
    position: 'absolute',
    top: 40,
    bottom: -24,
    width: 2,
    backgroundColor: theme.colors.surfaceContainer,
    zIndex: 0,
  },
  timelineContent: {
    flex: 1,
    justifyContent: 'center',
  },
  stepTitle: {
    ...theme.typography.titleMd,
    fontSize: 15,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  stepDesc: {
    ...theme.typography.bodySm,
    color: theme.colors.textSecondary,
    fontSize: 12,
    marginTop: 4,
    lineHeight: 18,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  viewAllText: {
    ...theme.typography.labelCaps,
    color: theme.colors.primary,
    fontWeight: '700',
  },
  referralRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
  },
  borderBottom: {
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.surfaceContainerLow,
  },
  referralLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  referralAvatarWrapper: {
    width: 44,
    height: 44,
    borderRadius: 22,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: theme.colors.outlineVariant,
  },
  referralAvatar: {
    width: '100%',
    height: '100%',
  },
  referralName: {
    ...theme.typography.titleMd,
    fontSize: 14,
    color: theme.colors.textPrimary,
  },
  referralDate: {
    ...theme.typography.bodySm,
    fontSize: 11,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  referralRight: {
    alignItems: 'flex-end',
    gap: 4,
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: theme.radius.full,
  },
  pillSuccess: {
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
  },
  pillPending: {
    backgroundColor: 'rgba(5, 150, 105, 0.05)',
  },
  statusPillText: {
    ...theme.typography.labelCaps,
    fontSize: 9,
    fontWeight: '700',
  },
  textSuccess: {
    color: theme.colors.primary,
  },
  textPending: {
    color: theme.colors.secondary,
  },
  rewardText: {
    ...theme.typography.monoData,
    fontSize: 11,
    color: theme.colors.primary,
    fontWeight: '700',
  },
  termsText: {
    ...theme.typography.bodySm,
    fontSize: 11,
    color: theme.colors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
    marginTop: theme.spacing.sectionMargin,
    paddingHorizontal: 20,
  },
  termsLink: {
    color: theme.colors.primary,
    textDecorationLine: 'underline',
  },
});
