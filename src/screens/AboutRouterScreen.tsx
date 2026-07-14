import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View, ScrollView } from 'react-native';
import { StackNavigationProp } from '@react-navigation/stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RouterStackParamList } from '../navigation/types';
import { useAppTheme } from '../theme/ThemeProvider';
import { Header } from '../components/layout/Header';
import { MaterialIcons } from '@expo/vector-icons';
import { apiRequest, getCustomerDeviceBundle } from '../api/client';

interface AboutRouterScreenProps {
  navigation: StackNavigationProp<RouterStackParamList, 'AboutRouter'>;
}

export const AboutRouterScreen: React.FC<AboutRouterScreenProps> = ({ navigation }) => {
  const theme = useAppTheme();
  const styles = getStyles(theme);
  const insets = useSafeAreaInsets();
  const [profile, setProfile] = useState<any>(null);
  const [deviceData, setDeviceData] = useState<any>({});

  useEffect(() => {
    apiRequest<{ data: any }>('/customer/profile')
      .then(async (result) => {
        setProfile(result.data);
        if (result.data?.primaryDeviceSerial) {
          setDeviceData(await getCustomerDeviceBundle(result.data.primaryDeviceSerial));
        }
      })
      .catch(() => undefined);
  }, []);

  const deviceInfo = deviceData.deviceInfo?.data;
  const resolvedDeviceInfo = deviceInfo?.deviceInfo || deviceInfo || {};

  const specs = [
    { label: 'Model', value: resolvedDeviceInfo.modelName || profile?.tr069Devices?.[0]?.modelName || 'N/A' },
    { label: 'Firmware Version', value: resolvedDeviceInfo.softwareVersion || resolvedDeviceInfo.firmwareVersion || 'N/A' },
    { label: 'Serial Number', value: profile?.primaryDeviceSerial || profile?.tr069Devices?.[0]?.serialNumber || 'N/A' },
    { label: 'Manufacturer', value: resolvedDeviceInfo.manufacturer || profile?.tr069Devices?.[0]?.manufacturer || 'N/A' },
    { label: 'Product Class', value: resolvedDeviceInfo.productClass || profile?.tr069Devices?.[0]?.productClass || 'N/A' },
    { label: 'IP Address', value: profile?.radiusAccounting?.framedIp || profile?.tr069Devices?.[0]?.ipAddress || 'N/A' },
    { label: 'Last Contact', value: deviceInfo?.lastContact || profile?.tr069Devices?.[0]?.lastContact || 'N/A' },
    { label: 'Status', value: deviceInfo?.status || profile?.tr069Devices?.[0]?.status || 'N/A' },
    { label: 'Uptime', value: resolvedDeviceInfo.uptime || deviceInfo?.uptime || 'N/A' },
  ];

  return (
    <View style={[styles.container, { paddingBottom: insets.bottom }]}>
      <Header title="About Router" showBack={true} onBackPress={() => navigation.goBack()} />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Router Specs Card */}
        <View style={[styles.card, theme.shadows.soft]}>
          <Text style={styles.cardTitle}>Gateway Hardware Info</Text>
          <View style={styles.divider} />
          {specs.map((item, index) => (
            <View key={index} style={styles.specRow}>
              <Text style={styles.specLabel}>{item.label}</Text>
              <Text style={styles.specValue}>{item.value}</Text>
            </View>
          ))}
        </View>

        {/* Telemetry diagnostics */}
        <View style={[styles.card, theme.shadows.soft]}>
          <Text style={styles.cardTitle}>Environment Diagnostics</Text>
          <View style={styles.divider} />
          
          <View style={styles.diagnosticItem}>
            <View style={styles.diagnosticHeader}>
              <MaterialIcons name="thermostat" size={20} color="#EF4444" />
              <Text style={styles.diagnosticLabel}>Core Temperature</Text>
              <Text style={styles.diagnosticValue}>{resolvedDeviceInfo.cpuTemp || 'N/A'}</Text>
            </View>
            <View style={styles.progressBarBg}>
              <View style={[styles.progressBarFill, { width: `${Math.min(Number(resolvedDeviceInfo.cpuTemp || 0), 100)}%`, backgroundColor: '#EF4444' }]} />
            </View>
            <Text style={styles.diagnosticStatus}>Optimal Operating Range</Text>
          </View>

          <View style={styles.diagnosticItem}>
            <View style={styles.diagnosticHeader}>
              <MaterialIcons name="memory" size={20} color={theme.colors.primary} />
              <Text style={styles.diagnosticLabel}>CPU Usage</Text>
              <Text style={styles.diagnosticValue}>{resolvedDeviceInfo.cpuUsage || 0}%</Text>
            </View>
            <View style={styles.progressBarBg}>
              <View style={[styles.progressBarFill, { width: `${Math.min(Number(resolvedDeviceInfo.cpuUsage || 0), 100)}%`, backgroundColor: theme.colors.primary }]} />
            </View>
            <Text style={styles.diagnosticStatus}>Low CPU Load</Text>
          </View>

          <View style={styles.diagnosticItem}>
            <View style={styles.diagnosticHeader}>
              <MaterialIcons name="storage" size={20} color="#3B82F6" />
              <Text style={styles.diagnosticLabel}>Rx Power</Text>
              <Text style={styles.diagnosticValue}>{resolvedDeviceInfo.rxPower || 'N/A'}</Text>
            </View>
            <View style={styles.progressBarBg}>
              <View style={[styles.progressBarFill, { width: '54%', backgroundColor: '#3B82F6' }]} />
            </View>
            <Text style={styles.diagnosticStatus}>Stable Allocation</Text>
          </View>
        </View>
      </ScrollView>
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
    paddingBottom: 40,
  },
  card: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.xxl,
    padding: 20,
    marginBottom: theme.spacing.gutter,
    borderWidth: 1,
    borderColor: theme.isDark ? theme.colors.outlineVariant : 'rgba(255, 255, 255, 0.4)',
  },
  cardTitle: {
    ...theme.typography.titleMd,
    color: theme.colors.textPrimary,
    fontWeight: '700',
    fontSize: 16,
    marginBottom: 12,
  },
  divider: {
    height: 1,
    backgroundColor: theme.colors.divider,
    marginBottom: 16,
  },
  specRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.surfaceContainerLow,
  },
  specLabel: {
    ...theme.typography.bodySm,
    color: theme.colors.textSecondary,
    fontWeight: '500',
  },
  specValue: {
    ...theme.typography.bodySm,
    color: theme.colors.textPrimary,
    fontWeight: '600',
  },
  diagnosticItem: {
    marginBottom: 20,
  },
  diagnosticHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  diagnosticLabel: {
    ...theme.typography.bodySm,
    color: theme.colors.textPrimary,
    fontWeight: '600',
    flex: 1,
    marginLeft: 8,
  },
  diagnosticValue: {
    ...theme.typography.monoData,
    color: theme.colors.textPrimary,
    fontWeight: '700',
  },
  progressBarBg: {
    height: 8,
    backgroundColor: theme.colors.surfaceContainerLow,
    borderRadius: theme.radius.full,
    overflow: 'hidden',
    marginBottom: 4,
  },
  progressBarFill: {
    height: '100%',
  },
  diagnosticStatus: {
    ...theme.typography.labelCaps,
    fontSize: 9,
    color: theme.colors.outline,
    fontWeight: '600',
  },
});
