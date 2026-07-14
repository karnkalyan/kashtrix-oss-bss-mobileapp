import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View, ScrollView, TouchableOpacity, Dimensions } from 'react-native';
import { StackNavigationProp } from '@react-navigation/stack';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { CompositeNavigationProp } from '@react-navigation/native';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RootStackParamList, AppTabParamList, HomeStackParamList } from '../navigation/types';
import { useAppTheme } from '../theme/ThemeProvider';
import { Header } from '../components/layout/Header';
import { SpeedArc } from '../components/ui/SpeedArc';
import { LinearGradient } from 'expo-linear-gradient';
import { useAlert } from '../components/ui/AlertProvider';
import { apiRequest, bytesToGb, formatDuration, getIspName, getProfileImageUrl } from '../api/client';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CONTAINER_PADDING = 24; // theme.spacing.containerPadding
const GRID_GAP = 12;
const NUM_COLUMNS = 4;
const TOTAL_PADDING = CONTAINER_PADDING * 2;
const TOTAL_GAP = GRID_GAP * (NUM_COLUMNS - 1);
const ITEM_WIDTH = Math.floor((SCREEN_WIDTH - TOTAL_PADDING - TOTAL_GAP) / NUM_COLUMNS) - 0.5;

type HomeScreenNavigationProp = CompositeNavigationProp<
  StackNavigationProp<HomeStackParamList, 'HomeScreen'>,
  CompositeNavigationProp<
    BottomTabNavigationProp<AppTabParamList>,
    StackNavigationProp<RootStackParamList>
  >
>;

interface HomeScreenProps {
  navigation: HomeScreenNavigationProp;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({ navigation }) => {
  const theme = useAppTheme();
  const styles = getStyles(theme);
  const insets = useSafeAreaInsets();
  const { showAlert } = useAlert();
  const [profile, setProfile] = useState<any>(null);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [usage, setUsage] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    Promise.all([
      apiRequest<{ data: any }>('/customer/profile'),
      apiRequest<any[]>('/notifications').catch(() => []),
      apiRequest<{ data: any[] }>('/customer/profile/radius/usage').catch(() => ({ data: [] })),
    ])
      .then(([profileRes, notificationRes, usageRes]) => {
        if (!mounted) return;
        setProfile(profileRes.data);
        setNotifications(Array.isArray(notificationRes) ? notificationRes : []);
        setUsage(usageRes.data || []);
      })
      .catch((error) => showAlert('Dashboard Error', error instanceof Error ? error.message : 'Unable to load dashboard.'))
      .finally(() => mounted && setLoading(false));

    return () => {
      mounted = false;
    };
  }, [showAlert]);

  const lead = profile?.lead || {};
  const plan = profile?.subscribedPkg || profile?.packagePrice || {};
  const planDetails = plan?.packagePlanDetails || {};
  const planEnd = profile?.activeSubscription?.planEnd || profile?.billingSummary?.lastOrder?.packageEnd;
  const daysLeft = planEnd ? Math.max(0, Math.ceil((new Date(planEnd).getTime() - Date.now()) / 86400000)) : 0;
  const todayUsage = usage[0] || {};
  const liveSpeed = Number(profile?.radiusAccounting?.sessionDownload || 0) / 1024 / 1024;
  const latestNotification = notifications[0];
  const pendingTickets = (profile?.tickets || []).filter((ticket: any) => {
    const status = String(ticket.status || '').toLowerCase();
    return status && !['closed', 'resolved', 'done'].includes(status);
  }).length;
  const ispName = getIspName(profile);

  const handleServicePress = (service: string) => {
    switch (service) {
      case 'Pay Bill':
        navigation.navigate('BillingTab');
        break;
      case 'Routers':
        navigation.navigate('RouterTab');
        break;
      case 'WiFi':
        navigation.navigate('RouterTab', { screen: 'WiFiSettings' });
        break;
      case 'Support':
        navigation.navigate('Support');
        break;
      case 'Usage':
        navigation.navigate('UsageTab');
        break;
      case 'Speedtest':
        navigation.navigate('SpeedTest');
        break;
      case 'Settings':
        navigation.navigate('ProfileTab');
        break;
      case 'Chat':
        navigation.navigate('Chat');
        break;
      default:
        break;
    }
  };

  const handleInfoPress = () => {
    showAlert(
      'Live Performance',
      'This speedometer shows your real-time network download speed and diagnostic metrics directly from your gateway.'
    );
  };

  const handleWifiCompatibilityPress = () => {
    showAlert(
      'Wi-Fi Compatibility',
      'Your network gateway is currently running Wi-Fi 6 (802.11ax), compatible with all legacy device standards.'
    );
  };

  return (
    <View style={[styles.container, { paddingBottom: insets.bottom }]}>
      {/* Header */}
      <Header
        subtitle="Hello,"
        title={lead.firstName || profile?.name || 'Customer'}
        showNotification={true}
        hasNotificationBadge={notifications.some((item) => !item.isRead && !item.read)}
        onNotificationPress={() => navigation.navigate('Notifications')}
        showProfilePic={true}
        profilePicUrl={getProfileImageUrl(profile)}
      />

      {loading ? (
        <View style={styles.loading}>
          <ActivityIndicator color={theme.colors.primary} />
        </View>
      ) : (
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Main Plan Card */}
        <LinearGradient
          colors={[theme.colors.primary, theme.colors.secondary]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.planCard, theme.shadows.premium]}
        >
          <View style={styles.planCardHeader}>
            <View>
              <Text style={styles.planWifiGeneration}>({profile?.radiusRealtimeStatus || profile?.ontRealtimeStatus || 'ONLINE'})</Text>
              <Text style={styles.planTitle}>{ispName} Internet Plan</Text>
            </View>
            <View style={styles.planRightHeader}>
              <Text style={styles.planMarketingName}>{plan.packageName || planDetails.planName || 'Active Plan'}</Text>
              <Text style={styles.planDetailSpeed}>{planDetails.downSpeed || 0} Mbps down / {planDetails.upSpeed || 0} Mbps up</Text>
            </View>
          </View>

          <View style={styles.daysLeftContainer}>
            <Text style={styles.daysLeftNumber}>{daysLeft}</Text>
            <Text style={styles.daysLeftText}>Days left</Text>
          </View>

          {/* Progress Bar */}
          <View style={styles.progressBarBg}>
            <View style={[styles.progressBarFill, { width: '85%' }]} />
          </View>

          {/* Background Wifi Icon Pattern */}
          <MaterialIcons name="wifi" size={180} style={styles.bgWifiIcon} />
        </LinearGradient>

        {/* Secondary Action Buttons */}
        <View style={styles.actionsRow}>
          <TouchableOpacity
            style={styles.actionBtn}
            activeOpacity={0.7}
            onPress={() => navigation.navigate('ReferFriend')}
          >
            <MaterialIcons name="campaign" size={20} color={theme.colors.primary} />
            <Text style={styles.actionBtnText}>Refer a friend</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.actionBtn}
            activeOpacity={0.7}
            onPress={handleWifiCompatibilityPress}
          >
            <MaterialIcons name="phone-iphone" size={20} color={theme.colors.primary} />
            <Text style={styles.actionBtnText}>Wi-Fi Compatibility</Text>
          </TouchableOpacity>
        </View>

        <View style={[styles.ticketSummaryCard, theme.shadows.soft]}>
          <View style={styles.ticketSummaryIcon}>
            <MaterialIcons name="confirmation-number" size={22} color={theme.colors.primary} />
          </View>
          <View style={styles.ticketSummaryText}>
            <Text style={styles.ticketSummaryLabel}>Pending Tickets</Text>
            <Text style={styles.ticketSummaryValue}>{pendingTickets}</Text>
          </View>
          <TouchableOpacity onPress={() => navigation.navigate('Support')}>
            <Text style={styles.viewAllText}>Open</Text>
          </TouchableOpacity>
        </View>

        {/* Live Performance Section */}
        <View style={[styles.sectionCard, theme.shadows.soft]}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Live Performance</Text>
            <TouchableOpacity onPress={handleInfoPress}>
              <MaterialIcons name="info-outline" size={20} color={theme.colors.outline} />
            </TouchableOpacity>
          </View>

          <View style={styles.speedometerContainer}>
            <SpeedArc value={liveSpeed} maxValue={500} size={176} strokeWidth={12} />
          </View>

          <View style={styles.statsBar}>
            <View style={styles.statCol}>
              <Text style={styles.statLabel}>IP</Text>
              <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>{profile?.radiusAccounting?.framedIp || 'N/A'}</Text>
            </View>
            <View style={[styles.statCol, styles.borderX]}>
              <Text style={styles.statLabel}>Online</Text>
              <Text style={styles.statValue}>{formatDuration(profile?.radiusAccounting?.onlineDuration)}</Text>
            </View>
            <View style={styles.statCol}>
              <Text style={styles.statLabel}>Today</Text>
              <Text style={styles.statValue}>{bytesToGb(todayUsage.total).toFixed(1)}GB</Text>
            </View>
          </View>
        </View>

        {/* Services Grid Section */}
        <View style={styles.servicesSection}>
          <Text style={styles.servicesTitle}>Services</Text>
          <View style={styles.servicesGrid}>
            {[
              { name: 'Pay Bill', icon: 'payments' },
              { name: 'Routers', icon: 'router' },
              { name: 'WiFi', icon: 'wifi' },
              { name: 'Support', icon: 'support-agent' },
              { name: 'Usage', icon: 'bar-chart' },
              { name: 'Speedtest', icon: 'speed' },
              { name: 'Settings', icon: 'settings' },
              { name: 'Chat', icon: 'chat' },
            ].map((srv, idx) => (
              <TouchableOpacity
                key={idx}
                style={styles.serviceBtn}
                activeOpacity={0.7}
                onPress={() => handleServicePress(srv.name)}
              >
                <View style={styles.serviceIconContainer}>
                  <MaterialIcons name={srv.icon as any} size={28} color={theme.colors.primary} />
                </View>
                <Text style={styles.serviceText} numberOfLines={1}>
                  {srv.name}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Recent Alerts Section */}
        <View style={styles.alertsSection}>
          <View style={styles.alertsHeader}>
            <Text style={styles.alertsTitle}>Recent Alerts</Text>
            <TouchableOpacity onPress={() => navigation.navigate('Notifications')}>
              <Text style={styles.viewAllText}>View All</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.alertCard}>
            <View style={styles.alertIconWrapper}>
              <MaterialIcons name="check-circle" size={24} color={theme.colors.primary} />
            </View>
            <View style={styles.alertTextWrapper}>
              <Text style={styles.alertTitleText}>{latestNotification?.title || 'No recent alerts'}</Text>
              <Text style={styles.alertDescText}>{latestNotification?.message || latestNotification?.description || 'You are all caught up.'}</Text>
            </View>
            <Text style={styles.alertTimeText}>{latestNotification?.createdAt ? new Date(latestNotification.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}</Text>
          </View>
        </View>
      </ScrollView>
      )}
    </View>
  );
};

const getStyles = (theme: any) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  scrollContent: {
    paddingHorizontal: theme.spacing.containerPadding,
    paddingBottom: 140,
  },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  planCard: {
    borderRadius: theme.radius.xxl,
    padding: 24,
    height: 180,
    position: 'relative',
    overflow: 'hidden',
    marginTop: 8,
  },
  planCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    zIndex: 10,
  },
  planWifiGeneration: {
    ...theme.typography.labelCaps,
    color: 'rgba(255, 255, 255, 0.7)',
    fontSize: 12,
  },
  planTitle: {
    ...theme.typography.bodySm,
    color: 'rgba(255, 255, 255, 0.9)',
    fontWeight: '500',
    marginTop: 2,
  },
  planRightHeader: {
    alignItems: 'flex-end',
  },
  planMarketingName: {
    ...theme.typography.bodySm,
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.8)',
    fontWeight: '600',
  },
  planDetailSpeed: {
    ...theme.typography.bodySm,
    fontSize: 10,
    color: 'rgba(255, 255, 255, 0.6)',
    marginTop: 2,
  },
  daysLeftContainer: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: 24,
    zIndex: 10,
  },
  daysLeftNumber: {
    ...theme.typography.displayLg,
    fontSize: 36,
    color: theme.colors.white,
    fontWeight: '700',
    lineHeight: 36,
  },
  daysLeftText: {
    ...theme.typography.titleMd,
    color: theme.colors.white,
    marginLeft: 4,
    fontWeight: '500',
  },
  progressBarBg: {
    height: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: theme.radius.full,
    marginTop: 16,
    overflow: 'hidden',
    zIndex: 10,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: theme.colors.white,
    borderRadius: theme.radius.full,
  },
  bgWifiIcon: {
    position: 'absolute',
    bottom: -40,
    right: -40,
    color: theme.colors.white,
    opacity: 0.1,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 16,
    marginTop: theme.spacing.gutter,
  },
  ticketSummaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.xl,
    padding: 16,
    gap: 12,
    marginTop: theme.spacing.gutter,
    borderWidth: 1,
    borderColor: theme.isDark ? theme.colors.outlineVariant : 'rgba(255,255,255,0.4)',
  },
  ticketSummaryIcon: {
    width: 42,
    height: 42,
    borderRadius: theme.radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.isDark ? 'rgba(52, 211, 153, 0.15)' : 'rgba(16, 185, 129, 0.08)',
  },
  ticketSummaryText: {
    flex: 1,
  },
  ticketSummaryLabel: {
    ...theme.typography.bodySm,
    color: theme.colors.textSecondary,
  },
  ticketSummaryValue: {
    ...theme.typography.titleMd,
    color: theme.colors.textPrimary,
    fontWeight: '800',
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 48,
    backgroundColor: theme.isDark ? 'rgba(52, 211, 153, 0.08)' : 'rgba(16, 185, 129, 0.05)',
    borderWidth: 1,
    borderColor: theme.isDark ? 'rgba(52, 211, 153, 0.15)' : 'rgba(16, 185, 129, 0.1)',
    borderRadius: theme.radius.lg,
  },
  actionBtnText: {
    ...theme.typography.bodySm,
    color: theme.colors.primary,
    fontWeight: '600',
  },
  sectionCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.xxl,
    padding: 20,
    marginTop: theme.spacing.gutter,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    ...theme.typography.titleMd,
    color: theme.colors.primary,
    fontSize: 18,
    fontWeight: '600',
  },
  speedometerContainer: {
    alignItems: 'center',
    marginVertical: 12,
  },
  statsBar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: theme.colors.divider,
    paddingTop: 16,
    marginTop: 12,
  },
  statCol: {
    flex: 1,
    alignItems: 'center',
  },
  borderX: {
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: theme.colors.divider,
  },
  statLabel: {
    ...theme.typography.labelCaps,
    fontSize: 10,
    color: theme.colors.textSecondary,
    marginBottom: 4,
  },
  statValue: {
    ...theme.typography.monoData,
    fontSize: 15,
    color: theme.colors.textPrimary,
  },
  servicesSection: {
    marginTop: theme.spacing.gutter,
  },
  servicesTitle: {
    ...theme.typography.titleMd,
    color: theme.colors.textPrimary,
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 12,
  },
  servicesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  serviceBtn: {
    width: ITEM_WIDTH,
    alignItems: 'center',
    gap: 6,
  },
  serviceIconContainer: {
    width: '100%',
    aspectRatio: 1,
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.xl,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: theme.colors.divider,
  },
  serviceText: {
    ...theme.typography.labelCaps,
    fontSize: 10,
    textTransform: 'none' as any,
    color: theme.colors.textSecondary,
    fontWeight: '600',
    textAlign: 'center',
  },
  alertsSection: {
    marginTop: theme.spacing.gutter,
  },
  alertsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  alertsTitle: {
    ...theme.typography.titleMd,
    color: theme.colors.textPrimary,
    fontSize: 18,
    fontWeight: '600',
  },
  viewAllText: {
    ...theme.typography.bodySm,
    color: theme.colors.primary,
    fontWeight: '600',
  },
  alertCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surfaceContainerLow,
    padding: 16,
    borderRadius: theme.radius.xl,
    gap: 12,
  },
  alertIconWrapper: {
    backgroundColor: theme.isDark ? 'rgba(52, 211, 153, 0.15)' : 'rgba(16, 185, 129, 0.1)',
    padding: 8,
    borderRadius: theme.radius.md,
  },
  alertTextWrapper: {
    flex: 1,
    gap: 2,
  },
  alertTitleText: {
    ...theme.typography.bodySm,
    fontWeight: '600',
    color: theme.colors.textPrimary,
  },
  alertDescText: {
    ...theme.typography.bodySm,
    fontSize: 12,
    color: theme.colors.textSecondary,
  },
  alertTimeText: {
    ...theme.typography.labelCaps,
    fontSize: 9,
    color: theme.colors.outline,
  },
});
