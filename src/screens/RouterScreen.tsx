import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import { StackNavigationProp } from '@react-navigation/stack';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { CompositeNavigationProp } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RootStackParamList, AppTabParamList, RouterStackParamList } from '../navigation/types';
import { useAppTheme } from '../theme/ThemeProvider';
import { Header } from '../components/layout/Header';
import { MaterialIcons } from '@expo/vector-icons';
import Svg, { Path, Defs, LinearGradient, Stop } from 'react-native-svg';
import { useAlert } from '../components/ui/AlertProvider';
import { apiRequest, formatBytes, formatDuration, getCustomerDeviceBundle, getIspName } from '../api/client';

type RouterScreenNavigationProp = CompositeNavigationProp<
  StackNavigationProp<RouterStackParamList, 'RouterHome'>,
  CompositeNavigationProp<
    BottomTabNavigationProp<AppTabParamList, 'RouterTab'>,
    StackNavigationProp<RootStackParamList>
  >
>;

interface RouterScreenProps {
  navigation: RouterScreenNavigationProp;
}

export const RouterScreen: React.FC<RouterScreenProps> = ({ navigation }) => {
  const theme = useAppTheme();
  const styles = getStyles(theme);
  const insets = useSafeAreaInsets();
  const { showAlert } = useAlert();
  const [rebooting, setRebooting] = useState(false);
  const [profile, setProfile] = useState<any>(null);
  const [deviceData, setDeviceData] = useState<any>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<{ data: any }>('/customer/profile')
      .then(async (result) => {
        setProfile(result.data);
        if (result.data?.primaryDeviceSerial) {
          setDeviceData(await getCustomerDeviceBundle(result.data.primaryDeviceSerial));
        }
      })
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, []);

  const deviceInfo = deviceData.deviceInfo?.data;
  const resolvedDeviceInfo = deviceInfo?.deviceInfo || deviceInfo || {};
  const connectedDevices = deviceData.connectedInfo?.data?.connectedDevices || [];
  const lanInterfaces = deviceData.lanInfo?.data?.lanInterfaces || [];
  const routerStatus = deviceInfo?.status || profile?.ontRealtimeStatus || profile?.tr069Devices?.[0]?.status || 'N/A';
  const cpuUsage = Number(resolvedDeviceInfo?.cpuUsage || 0);
  const ispName = getIspName(profile);

  const handleRestart = () => {
    showAlert(
      'Restart Router',
      `Are you sure you want to reboot the ${ispName} gateway? All connected devices will temporarily lose connection.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Restart Now',
          style: 'destructive',
          onPress: async () => {
            const serial = profile?.primaryDeviceSerial;
            if (!serial) {
              showAlert('Router Unavailable', 'No managed router serial is linked to this account.');
              return;
            }
            setRebooting(true);
            try {
              await apiRequest(`/customer/profile/genieacs/${encodeURIComponent(serial)}/reboot`, { method: 'POST' });
              showAlert('Success', 'Router reboot command was sent successfully.');
            } catch (error) {
              showAlert('Reboot Failed', error instanceof Error ? error.message : 'Unable to reboot router.');
            } finally {
              setRebooting(false);
            }
          },
        },
      ]
    );
  };

  return (
    <View style={[styles.container, { paddingBottom: insets.bottom }]}>
      <Header title="Router Control" />

      {loading ? (
        <View style={styles.rebootingWrapper}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <Text style={styles.rebootingSubtitle}>Loading router data...</Text>
        </View>
      ) : rebooting ? (
        <View style={styles.rebootingWrapper}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <Text style={styles.rebootingTitle}>Rebooting Gateway...</Text>
          <Text style={styles.rebootingSubtitle}>Please wait. Connection will be restored shortly.</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* Router Illustration Section */}
          <View style={styles.illustrationSection}>
            <View style={styles.outerCircle}>
              <View style={styles.innerCircle}>
                <MaterialIcons name="router" size={64} color={theme.colors.primary} />
              </View>
            </View>
            <View style={styles.onlineStatus}>
              <View style={styles.statusDot} />
              <Text style={styles.statusText}>Gateway Status: {routerStatus}</Text>
            </View>
          </View>

          {/* Live Traffic Graph */}
          <View style={[styles.sectionCard, theme.shadows.soft]}>
            <View style={styles.chartHeader}>
              <View>
                <Text style={styles.chartTitle}>Live Traffic</Text>
                <Text style={styles.chartSubtitle}>Current bandwidth utilization</Text>
              </View>
              <View style={styles.speedWrapper}>
                <Text style={styles.speedNumber}>{formatBytes(profile?.radiusAccounting?.sessionDownload)}</Text>
                <Text style={styles.speedUnit}>download</Text>
                <Text style={styles.speedLabel}>DOWNLOAD</Text>
              </View>
            </View>

            <View style={styles.graphContainer}>
              <Svg width="100%" height="80" viewBox="0 0 400 100" preserveAspectRatio="none">
                <Defs>
                  <LinearGradient id="chartGrad" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0%" stopColor={theme.colors.primary} stopOpacity={0.4} />
                    <Stop offset="100%" stopColor={theme.colors.primary} stopOpacity={0.0} />
                  </LinearGradient>
                </Defs>
                <Path
                  d="M0,100 L0,60 C40,40 60,80 100,50 C140,20 160,70 200,40 C240,10 260,60 300,30 C340,0 360,40 400,20 L400,100 Z"
                  fill="url(#chartGrad)"
                />
                <Path
                  d="M0,60 C40,40 60,80 100,50 C140,20 160,70 200,40 C240,10 260,60 300,30 C340,0 360,40 400,20"
                  fill="none"
                  stroke={theme.colors.primary}
                  strokeWidth={3}
                />
              </Svg>
            </View>
          </View>

          {/* Settings Section */}
          <View style={styles.settingsSection}>
            <Text style={styles.settingsTitle}>Settings</Text>
            <View style={styles.settingsList}>
              {/* WiFi Settings */}
              <TouchableOpacity
                style={styles.settingItem}
                activeOpacity={0.7}
                onPress={() => navigation.navigate('WiFiSettings')}
              >
                <View style={styles.settingLeft}>
                  <View style={[styles.settingIconBg, { backgroundColor: 'rgba(59, 130, 246, 0.08)' }]}>
                    <MaterialIcons name="wifi" size={24} color="#3B82F6" />
                  </View>
                  <Text style={styles.settingLabel}>Wi-Fi Settings</Text>
                </View>
                <MaterialIcons name="chevron-right" size={24} color={theme.colors.outline} />
              </TouchableOpacity>

              {/* Connected Devices */}
              <TouchableOpacity
                style={styles.settingItem}
                activeOpacity={0.7}
                onPress={() => navigation.navigate('ConnectedDevices')}
              >
                <View style={styles.settingLeft}>
                  <View style={[styles.settingIconBg, { backgroundColor: 'rgba(139, 92, 246, 0.08)' }]}>
                    <MaterialIcons name="devices" size={24} color="#8B5CF6" />
                  </View>
                  <View>
                    <Text style={styles.settingLabel}>Connected Devices</Text>
                    <Text style={styles.settingDesc}>{connectedDevices.length} connected clients</Text>
                  </View>
                </View>
                <MaterialIcons name="chevron-right" size={24} color={theme.colors.outline} />
              </TouchableOpacity>

              {/* Filtering */}
              <TouchableOpacity
                style={styles.settingItem}
                activeOpacity={0.7}
                onPress={() => navigation.navigate('DeviceFiltering')}
              >
                <View style={styles.settingLeft}>
                  <View style={[styles.settingIconBg, { backgroundColor: 'rgba(245, 158, 11, 0.08)' }]}>
                    <MaterialIcons name="filter-list" size={24} color="#F59E0B" />
                  </View>
                  <Text style={styles.settingLabel}>Device Filtering</Text>
                </View>
                <MaterialIcons name="chevron-right" size={24} color={theme.colors.outline} />
              </TouchableOpacity>

              {/* Restart */}
              <TouchableOpacity style={styles.settingItem} activeOpacity={0.7} onPress={handleRestart}>
                <View style={styles.settingLeft}>
                  <View style={[styles.settingIconBg, { backgroundColor: 'rgba(239, 68, 68, 0.08)' }]}>
                    <MaterialIcons name="power-settings-new" size={24} color="#EF4444" />
                  </View>
                  <Text style={styles.settingLabel}>Restart Router</Text>
                </View>
                <MaterialIcons name="chevron-right" size={24} color={theme.colors.outline} />
              </TouchableOpacity>

              {/* About */}
              <TouchableOpacity style={styles.settingItem} activeOpacity={0.7} onPress={() => navigation.navigate('AboutRouter')}>
                <View style={styles.settingLeft}>
                  <View style={[styles.settingIconBg, { backgroundColor: 'rgba(16, 185, 129, 0.08)' }]}>
                    <MaterialIcons name="info-outline" size={24} color={theme.colors.primary} />
                  </View>
                  <Text style={styles.settingLabel}>About Router</Text>
                </View>
                <MaterialIcons name="chevron-right" size={24} color={theme.colors.outline} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Hardware mini details */}
          <View style={[styles.hardwareCard, theme.shadows.soft]}>
            <View style={styles.hardwareCol}>
              <Text style={styles.hardwareLabel}>Session Duration</Text>
              <Text style={styles.hardwareValue}>{formatDuration(profile?.radiusAccounting?.onlineDuration)}</Text>
            </View>
            <View style={styles.hardwareCol}>
              <Text style={styles.hardwareLabel}>Downloaded</Text>
              <View style={styles.tempWrapper}>
                <Text style={styles.hardwareValue}>{formatBytes(profile?.radiusAccounting?.sessionDownload)}</Text>
                <View style={styles.tempBarBg}>
                  <View style={[styles.tempBarFill, { width: `${Math.min(cpuUsage || connectedDevices.length * 10, 100)}%` }]} />
                </View>
              </View>
            </View>
          </View>

          <View style={[styles.hardwareCard, theme.shadows.soft]}>
            <View style={styles.hardwareCol}>
              <Text style={styles.hardwareLabel}>Model</Text>
              <Text style={styles.hardwareValue}>{resolvedDeviceInfo.modelName || profile?.tr069Devices?.[0]?.modelName || 'N/A'}</Text>
            </View>
            <View style={styles.hardwareCol}>
              <Text style={styles.hardwareLabel}>LAN Ports</Text>
              <Text style={styles.hardwareValue}>{lanInterfaces.length}</Text>
            </View>
            <View style={styles.hardwareCol}>
              <Text style={styles.hardwareLabel}>CPU Temp</Text>
              <Text style={styles.hardwareValue}>{resolvedDeviceInfo.cpuTemp || 'N/A'}</Text>
            </View>
          </View>

          <View style={[styles.sectionCard, theme.shadows.soft]}>
            <Text style={styles.chartTitle}>Session Details</Text>
            <Text style={styles.chartSubtitle}>Current customer Radius session from the profile API</Text>
            <View style={styles.sessionGrid}>
              {[
                ['Status', profile?.radiusAccounting?.status || profile?.radiusRealtimeStatus || 'N/A'],
                ['Online', formatDuration(profile?.radiusAccounting?.onlineDuration)],
                ['Downloaded', formatBytes(profile?.radiusAccounting?.sessionDownload)],
                ['Uploaded', formatBytes(profile?.radiusAccounting?.sessionUpload)],
              ].map(([label, value]) => (
                <View key={label} style={styles.sessionTile}>
                  <Text style={styles.hardwareLabel}>{label}</Text>
                  <Text style={styles.hardwareValue} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
                </View>
              ))}
            </View>
          </View>

          <View style={[styles.sectionCard, theme.shadows.soft]}>
            <Text style={styles.chartTitle}>Ethernet & LAN Interfaces</Text>
            <Text style={styles.chartSubtitle}>Physical LAN port connections on the back of your ONT device</Text>
            {lanInterfaces.length === 0 ? (
              <Text style={styles.rebootingSubtitle}>No LAN interface details reported by the router.</Text>
            ) : lanInterfaces.map((port: any) => (
              <View key={port.name || port.index} style={styles.lanRow}>
                <View>
                  <Text style={styles.settingLabel}>{port.name || `eth0.${port.index}.0`}</Text>
                  <Text style={styles.settingDesc}>Link Speed: {port.maxBitRate || 'Auto'} Mbps</Text>
                </View>
                <Text style={[styles.lanStatus, String(port.status || '').toLowerCase() === 'up' && styles.lanStatusUp]}>
                  {port.status || 'NoLink'}
                </Text>
              </View>
            ))}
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
  illustrationSection: {
    alignItems: 'center',
    marginVertical: 20,
  },
  outerCircle: {
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(16, 185, 129, 0.05)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.1)',
  },
  innerCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: theme.colors.card,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: theme.colors.primary,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 4,
  },
  onlineStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 16,
    backgroundColor: 'rgba(16, 185, 129, 0.08)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: theme.radius.full,
    gap: 8,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: theme.colors.primary,
  },
  statusText: {
    ...theme.typography.labelCaps,
    fontSize: 10,
    color: theme.colors.primary,
    textTransform: 'none' as any,
    fontWeight: '700',
  },
  sectionCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.xxl,
    padding: 20,
    marginBottom: theme.spacing.gutter,
    borderWidth: 1,
    borderColor: theme.isDark ? theme.colors.outlineVariant : 'rgba(255, 255, 255, 0.4)',
  },
  chartHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginBottom: 16,
  },
  chartTitle: {
    ...theme.typography.titleMd,
    color: theme.colors.textPrimary,
    fontSize: 16,
    fontWeight: '600',
  },
  chartSubtitle: {
    ...theme.typography.bodySm,
    color: theme.colors.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  speedWrapper: {
    alignItems: 'flex-end',
  },
  speedNumber: {
    ...theme.typography.displayLg,
    fontSize: 24,
    color: theme.colors.primary,
    fontWeight: '700',
    lineHeight: 28,
  },
  speedUnit: {
    ...theme.typography.titleMd,
    fontSize: 12,
    color: theme.colors.primary,
  },
  speedLabel: {
    ...theme.typography.labelCaps,
    fontSize: 8,
    color: theme.colors.outline,
    marginTop: 2,
  },
  graphContainer: {
    height: 80,
    marginTop: 8,
  },
  settingsSection: {
    marginTop: 8,
  },
  settingsTitle: {
    ...theme.typography.titleMd,
    color: theme.colors.textPrimary,
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 12,
  },
  settingsList: {
    gap: 12,
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: theme.colors.card,
    padding: 16,
    borderRadius: theme.radius.xl,
    borderWidth: 1,
    borderColor: theme.isDark ? theme.colors.outlineVariant : theme.colors.surfaceContainerLow,
  },
  settingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  settingIconBg: {
    width: 40,
    height: 40,
    borderRadius: theme.radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingLabel: {
    ...theme.typography.bodyLg,
    fontWeight: '600',
    color: theme.colors.textPrimary,
  },
  settingDesc: {
    ...theme.typography.bodySm,
    fontSize: 11,
    color: theme.colors.outline,
    marginTop: 2,
  },
  hardwareCard: {
    flexDirection: 'row',
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.xxl,
    padding: 20,
    marginTop: theme.spacing.gutter,
    gap: 16,
    borderWidth: 1,
    borderColor: theme.isDark ? theme.colors.outlineVariant : 'rgba(255, 255, 255, 0.4)',
  },
  hardwareCol: {
    flex: 1,
  },
  hardwareLabel: {
    ...theme.typography.labelCaps,
    fontSize: 9,
    color: theme.colors.outline,
    marginBottom: 6,
  },
  hardwareValue: {
    ...theme.typography.monoData,
    color: theme.colors.textPrimary,
    fontWeight: '600',
  },
  sessionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 14,
  },
  sessionTile: {
    width: '47.5%',
    backgroundColor: theme.colors.surfaceContainerLowest,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.surfaceContainerLow,
    padding: 10,
  },
  lanRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.surfaceContainerLow,
  },
  lanStatus: {
    ...theme.typography.labelCaps,
    color: theme.colors.outline,
    fontSize: 10,
    fontWeight: '800',
  },
  lanStatusUp: {
    color: theme.colors.primary,
  },
  tempWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  tempBarBg: {
    flex: 1,
    height: 6,
    backgroundColor: theme.colors.surfaceContainer,
    borderRadius: theme.radius.full,
    overflow: 'hidden',
  },
  tempBarFill: {
    height: '100%',
    backgroundColor: theme.colors.primary,
  },
  rebootingWrapper: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  rebootingTitle: {
    ...theme.typography.titleMd,
    color: theme.colors.textPrimary,
    fontWeight: '700',
    marginTop: 20,
    marginBottom: 8,
  },
  rebootingSubtitle: {
    ...theme.typography.bodySm,
    color: theme.colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
});
