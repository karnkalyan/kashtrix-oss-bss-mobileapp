import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View, ScrollView, TouchableOpacity } from 'react-native';
import { StackNavigationProp } from '@react-navigation/stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RouterStackParamList } from '../navigation/types';
import { useAppTheme } from '../theme/ThemeProvider';
import { Header } from '../components/layout/Header';
import { Badge } from '../components/ui/Badge';
import { MaterialIcons } from '@expo/vector-icons';
import { useAlert } from '../components/ui/AlertProvider';
import { apiRequest } from '../api/client';

interface ConnectedDevicesScreenProps {
  navigation: StackNavigationProp<RouterStackParamList, 'ConnectedDevices'>;
}

export const ConnectedDevicesScreen: React.FC<ConnectedDevicesScreenProps> = ({ navigation }) => {
  const theme = useAppTheme();
  const styles = getStyles(theme);
  const insets = useSafeAreaInsets();
  const { showAlert } = useAlert();
  const [deviceList, setDeviceList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'active' | 'inactive'>('all');

  useEffect(() => {
    apiRequest<{ data: any }>('/customer/profile')
      .then(async (profile) => {
        const serial = profile.data?.primaryDeviceSerial;
        if (!serial) return [];
        const result = await apiRequest<any>(`/customer/profile/genieacs/${encodeURIComponent(serial)}/connected-devices-info`);
        return result?.data?.connectedDevices || [];
      })
      .then((items) => {
        setDeviceList(items.map((item: any, index: number) => ({
          id: String(item.id || item.macAddress || item.mac || index),
          name: item.hostName || item.hostname || item.name || `Device ${index + 1}`,
          type: String(item.type || '').toLowerCase() || 'smart-home',
          status: item.active === true || item.active === 'true' ? 'active' : 'inactive',
          ipAddress: item.ipAddress || item.ip || 'N/A',
          macAddress: item.macAddress || item.mac || 'N/A',
          uploadSpeed: item.uploadSpeed || 'N/A',
          downloadSpeed: item.downloadSpeed || 'N/A',
          signalStrength: item.signalStrength || item.signal || 'N/A',
        })));
      })
      .catch((error) => showAlert('Devices Error', error instanceof Error ? error.message : 'Unable to load connected devices.'))
      .finally(() => setLoading(false));
  }, [showAlert]);

  const getDeviceIconName = (type: string): keyof typeof MaterialIcons.glyphMap => {
    switch (type) {
      case 'smartphone':
        return 'smartphone';
      case 'laptop':
        return 'laptop';
      case 'desktop':
        return 'desktop-mac';
      case 'tv':
        return 'tv';
      case 'tablet':
        return 'tablet-mac';
      case 'smart-home':
      default:
        return 'smart-toy';
    }
  };

  const filteredDevices = deviceList.filter((dev) => {
    if (filter === 'active') return dev.status === 'active';
    if (filter === 'inactive') return dev.status === 'inactive';
    return true;
  });

  const activeCount = deviceList.filter((dev) => dev.status === 'active').length;

  return (
    <View style={[styles.container, { paddingBottom: insets.bottom }]}>
      <Header title="Connected Devices" showBack={true} onBackPress={() => navigation.goBack()} />

      {loading ? (
        <View style={styles.loading}><ActivityIndicator color={theme.colors.primary} /></View>
      ) : (
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Intro */}
        <View style={styles.introWrapper}>
          <Text style={styles.subtext}>
            Manage {deviceList.length} devices currently configured on your network.
          </Text>
        </View>

        {/* Connectivity Hero Card */}
        <View style={[styles.heroCard, theme.shadows.soft]}>
          <View style={styles.heroLeft}>
            <View style={styles.routerIconWrapper}>
              <MaterialIcons name="router" size={30} color={theme.colors.primary} />
            </View>
            <View>
              <View style={styles.routerNameRow}>
                <View style={styles.pulseDot} />
                <Text style={styles.routerName}>Connected Clients</Text>
              </View>
              <Text style={styles.gatewayLabel}>{activeCount} online, {deviceList.length - activeCount} offline</Text>
            </View>
          </View>

          <View style={styles.heroRight}>
            <View style={styles.speedMetric}>
              <MaterialIcons name="arrow-upward" size={14} color={theme.colors.primary} />
              <Text style={styles.speedText}>{activeCount} online</Text>
            </View>
            <View style={styles.speedMetric}>
              <MaterialIcons name="arrow-downward" size={14} color={theme.colors.secondary} />
              <Text style={styles.speedText}>{deviceList.length} total</Text>
            </View>
          </View>
        </View>

        <TouchableOpacity
          style={[styles.filteringCard, theme.shadows.soft]}
          activeOpacity={0.8}
          onPress={() => navigation.navigate('DeviceFiltering')}
        >
          <View style={styles.filteringIcon}>
            <MaterialIcons name="rule" size={24} color={theme.colors.primary} />
          </View>
          <View style={styles.filteringText}>
            <Text style={styles.filteringTitle}>Whitelist & Blacklist</Text>
            <Text style={styles.filteringSubtitle}>Control which devices can access your network.</Text>
          </View>
          <MaterialIcons name="chevron-right" size={24} color={theme.colors.outline} />
        </TouchableOpacity>

        {/* Filters Row */}
        <View style={styles.filterRow}>
          {[
            { id: 'all', label: `All (${deviceList.length})` },
            { id: 'active', label: `Active (${activeCount})` },
            { id: 'inactive', label: `Offline (${deviceList.length - activeCount})` },
          ].map((item) => (
            <TouchableOpacity
              key={item.id}
              style={[styles.filterBtn, filter === item.id && styles.filterBtnActive]}
              activeOpacity={0.7}
              onPress={() => setFilter(item.id as any)}
            >
              <Text style={[styles.filterBtnText, filter === item.id && styles.filterBtnTextActive]}>
                {item.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Devices list */}
        <View style={styles.devicesList}>
          {filteredDevices.map((device) => {
            const iconName = getDeviceIconName(device.type);
            const isActive = device.status === 'active';

            return (
              <View key={device.id} style={[styles.deviceCard, theme.shadows.soft]}>
                <View style={styles.deviceHeader}>
                  <View style={styles.deviceIconWrapper}>
                    <MaterialIcons name={iconName} size={26} color={theme.colors.primary} />
                  </View>

                  <View style={styles.deviceStatus}>
                    <Badge label={isActive ? 'Online' : 'Offline'} variant={isActive ? 'success' : 'error'} />
                  </View>
                </View>

                <Text style={styles.deviceName}>{device.name}</Text>

                <View style={styles.deviceInfoGrid}>
                  <View style={styles.infoCol}>
                    <Text style={styles.infoLabel}>IP ADDRESS</Text>
                    <Text style={styles.infoVal}>{device.ipAddress}</Text>
                  </View>
                  <View style={styles.infoCol}>
                    <Text style={styles.infoLabel}>MAC ADDRESS</Text>
                    <Text style={styles.infoVal}>{device.macAddress}</Text>
                  </View>
                </View>

                {isActive && (
                  <View style={styles.deviceSpeedRow}>
                    <View style={styles.speedCol}>
                      <MaterialIcons name="arrow-upward" size={12} color={theme.colors.outline} />
                      <Text style={styles.deviceSpeedText}>Up {device.uploadSpeed}</Text>
                    </View>
                    <View style={styles.speedCol}>
                      <MaterialIcons name="arrow-downward" size={12} color={theme.colors.outline} />
                      <Text style={styles.deviceSpeedText}>Down {device.downloadSpeed}</Text>
                    </View>
                    <View style={styles.signalCol}>
                      <MaterialIcons name="signal-cellular-alt" size={12} color={theme.colors.primary} />
                      <Text style={styles.signalText}>{device.signalStrength}</Text>
                    </View>
                  </View>
                )}
              </View>
            );
          })}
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
  introWrapper: {
    marginBottom: 16,
  },
  subtext: {
    ...theme.typography.bodySm,
    color: theme.colors.textSecondary,
  },
  heroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: theme.colors.card,
    padding: 16,
    borderRadius: theme.radius.xxl,
    borderWidth: 1,
    borderColor: theme.isDark ? theme.colors.outlineVariant : 'rgba(255, 255, 255, 0.4)',
    marginBottom: 20,
  },
  heroLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  routerIconWrapper: {
    width: 44,
    height: 44,
    borderRadius: theme.radius.xl,
    backgroundColor: 'rgba(16, 185, 129, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  routerNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pulseDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: theme.colors.primary,
  },
  routerName: {
    ...theme.typography.titleMd,
    fontSize: 15,
    color: theme.colors.textPrimary,
    fontWeight: '700',
  },
  gatewayLabel: {
    ...theme.typography.labelCaps,
    fontSize: 8,
    color: theme.colors.outline,
    marginTop: 2,
  },
  heroRight: {
    alignItems: 'flex-end',
    gap: 4,
  },
  filteringCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.xxl,
    borderWidth: 1,
    borderColor: theme.isDark ? theme.colors.outlineVariant : 'rgba(255, 255, 255, 0.4)',
    padding: 16,
    marginBottom: 20,
    gap: 12,
  },
  filteringIcon: {
    width: 44,
    height: 44,
    borderRadius: theme.radius.xl,
    backgroundColor: theme.isDark ? 'rgba(52, 211, 153, 0.14)' : 'rgba(16, 185, 129, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  filteringText: {
    flex: 1,
  },
  filteringTitle: {
    ...theme.typography.titleMd,
    color: theme.colors.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  filteringSubtitle: {
    ...theme.typography.bodySm,
    color: theme.colors.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  speedMetric: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  speedText: {
    ...theme.typography.monoData,
    fontSize: 11,
    color: theme.colors.textSecondary,
    fontWeight: '600',
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 20,
  },
  filterBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.card,
    borderWidth: 1,
    borderColor: theme.colors.surfaceContainerLow,
  },
  filterBtnActive: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  filterBtnText: {
    ...theme.typography.bodySm,
    fontSize: 12,
    color: theme.colors.textSecondary,
    fontWeight: '600',
  },
  filterBtnTextActive: {
    color: theme.colors.white,
  },
  devicesList: {
    gap: 16,
  },
  deviceCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.xxl,
    padding: 20,
    borderWidth: 1,
    borderColor: theme.isDark ? theme.colors.outlineVariant : 'rgba(255, 255, 255, 0.4)',
  },
  deviceHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  deviceIconWrapper: {
    width: 44,
    height: 44,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.surfaceContainerLow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deviceStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  actionIconBtn: {
    padding: 2,
  },
  deviceName: {
    ...theme.typography.titleMd,
    fontSize: 18,
    color: theme.colors.textPrimary,
    fontWeight: '700',
    marginBottom: 12,
  },
  deviceInfoGrid: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 12,
  },
  infoCol: {
    flex: 1,
  },
  infoLabel: {
    ...theme.typography.labelCaps,
    fontSize: 8,
    color: theme.colors.outline,
    marginBottom: 4,
  },
  infoVal: {
    ...theme.typography.monoData,
    fontSize: 12,
    color: theme.colors.textPrimary,
  },
  deviceSpeedRow: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: theme.colors.surfaceContainerLow,
    paddingTop: 12,
    gap: 16,
  },
  speedCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  deviceSpeedText: {
    ...theme.typography.monoData,
    fontSize: 11,
    color: theme.colors.textSecondary,
  },
  signalCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginLeft: 'auto',
  },
  signalText: {
    ...theme.typography.labelCaps,
    fontSize: 9,
    color: theme.colors.primary,
    fontWeight: '700',
  },
});
