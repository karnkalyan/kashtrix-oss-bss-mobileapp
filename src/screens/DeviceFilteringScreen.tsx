import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View, ScrollView, TouchableOpacity } from 'react-native';
import { StackNavigationProp } from '@react-navigation/stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { RouterStackParamList } from '../navigation/types';
import { Header } from '../components/layout/Header';
import { Toggle } from '../components/ui/Toggle';
import { useAppTheme } from '../theme/ThemeProvider';
import { apiRequest } from '../api/client';

interface DeviceFilteringScreenProps {
  navigation: StackNavigationProp<RouterStackParamList, 'DeviceFiltering'>;
}

type FilterMode = 'whitelist' | 'blacklist';

export const DeviceFilteringScreen: React.FC<DeviceFilteringScreenProps> = ({ navigation }) => {
  const theme = useAppTheme();
  const styles = getStyles(theme);
  const insets = useSafeAreaInsets();
  const [enabled, setEnabled] = useState(true);
  const [mode, setMode] = useState<FilterMode>('blacklist');
  const [devices, setDevices] = useState<any[]>([]);
  const [blacklistSelected, setBlacklistSelected] = useState<Record<string, boolean>>({
    '3': true,
    '5': true,
  });
  const [whitelistSelected, setWhitelistSelected] = useState<Record<string, boolean>>({
    '1': true,
    '2': true,
  });

  useEffect(() => {
    apiRequest<{ data: any }>('/customer/profile')
      .then(async (profile) => {
        const serial = profile.data?.primaryDeviceSerial;
        if (!serial) return [];
        const result = await apiRequest<any>(`/customer/profile/genieacs/${encodeURIComponent(serial)}/connected-devices-info`);
        return result?.data?.connectedDevices || [];
      })
      .then((items) => setDevices(items.map((item: any, index: number) => ({
        id: String(item.id || item.macAddress || item.mac || index),
        name: item.hostName || item.hostname || item.name || `Device ${index + 1}`,
        type: String(item.type || '').toLowerCase() || 'device',
        macAddress: item.macAddress || item.mac || 'N/A',
      }))))
      .catch(() => setDevices([]));
  }, []);

  const selected = mode === 'blacklist' ? blacklistSelected : whitelistSelected;
  const setSelected = mode === 'blacklist' ? setBlacklistSelected : setWhitelistSelected;
  const selectedDevices = devices.filter((device) => selected[device.id]);
  const selectedCount = selectedDevices.length;
  const isWhitelist = mode === 'whitelist';

  return (
    <View style={[styles.container, { paddingBottom: insets.bottom }]}>
      <Header title="Device Filtering" showBack onBackPress={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={[styles.summaryCard, theme.shadows.soft]}>
          <View style={styles.summaryIcon}>
            <MaterialIcons name={isWhitelist ? 'verified-user' : 'block'} size={28} color={theme.colors.primary} />
          </View>
          <View style={styles.summaryCopy}>
            <Text style={styles.summaryTitle}>{isWhitelist ? 'Whitelist Mode' : 'Blacklist Mode'}</Text>
            <Text style={styles.summaryText}>
              {isWhitelist
                ? 'Only selected devices are allowed to connect.'
                : 'Selected devices are blocked from network access.'}
            </Text>
          </View>
          <Toggle checked={enabled} onChange={setEnabled} />
        </View>

        <View style={styles.modeSwitch}>
          {(['blacklist', 'whitelist'] as FilterMode[]).map((item) => (
            <TouchableOpacity
              key={item}
              style={[styles.modeButton, mode === item && styles.modeButtonActive]}
              onPress={() => setMode(item)}
              activeOpacity={0.75}
            >
              <MaterialIcons
                name={item === 'blacklist' ? 'block' : 'done-all'}
                size={18}
                color={mode === item ? theme.colors.onPrimary : theme.colors.textSecondary}
              />
              <Text style={[styles.modeText, mode === item && styles.modeTextActive]}>
                {item === 'blacklist' ? 'Blacklist' : 'Whitelist'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>{isWhitelist ? 'Allowed Devices' : 'Blocked Devices'}</Text>
          <Text style={styles.sectionMeta}>{selectedCount} selected</Text>
        </View>

        <View style={styles.selectedStrip}>
          {selectedDevices.length > 0 ? (
            selectedDevices.map((device) => (
              <View key={device.id} style={styles.selectedChip}>
                <MaterialIcons name={isWhitelist ? 'verified-user' : 'block'} size={14} color={theme.colors.primary} />
                <Text style={styles.selectedChipText} numberOfLines={1}>{device.name}</Text>
              </View>
            ))
          ) : (
            <Text style={styles.emptySelectionText}>No devices selected for this list.</Text>
          )}
        </View>

        <View style={styles.deviceList}>
          {devices.map((device) => {
            const isSelected = Boolean(selected[device.id]);
            return (
              <TouchableOpacity
                key={device.id}
                style={[styles.deviceCard, isSelected && styles.deviceCardActive]}
                activeOpacity={0.8}
                onPress={() => setSelected((prev) => ({ ...prev, [device.id]: !prev[device.id] }))}
              >
                <View style={styles.deviceIcon}>
                  <MaterialIcons name={device.type === 'laptop' ? 'laptop' : device.type === 'tv' ? 'tv' : 'devices'} size={22} color={theme.colors.primary} />
                </View>
                <View style={styles.deviceCopy}>
                  <Text style={styles.deviceName}>{device.name}</Text>
                  <Text style={styles.deviceMeta}>{device.macAddress}</Text>
                </View>
                <MaterialIcons
                  name={isSelected ? 'check-circle' : 'radio-button-unchecked'}
                  size={24}
                  color={isSelected ? theme.colors.primary : theme.colors.outline}
                />
              </TouchableOpacity>
            );
          })}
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
    paddingBottom: 140,
  },
  summaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.xxl,
    padding: 16,
    borderWidth: 1,
    borderColor: theme.isDark ? theme.colors.outlineVariant : 'rgba(255, 255, 255, 0.55)',
    gap: 12,
  },
  summaryIcon: {
    width: 48,
    height: 48,
    borderRadius: theme.radius.xl,
    backgroundColor: theme.isDark ? 'rgba(52, 211, 153, 0.14)' : 'rgba(16, 185, 129, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryCopy: {
    flex: 1,
  },
  summaryTitle: {
    ...theme.typography.titleMd,
    color: theme.colors.textPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
  summaryText: {
    ...theme.typography.bodySm,
    color: theme.colors.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  modeSwitch: {
    flexDirection: 'row',
    backgroundColor: theme.colors.surfaceContainerLow,
    borderRadius: theme.radius.full,
    padding: 4,
    marginVertical: 20,
    gap: 4,
  },
  modeButton: {
    flex: 1,
    height: 44,
    borderRadius: theme.radius.full,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  modeButtonActive: {
    backgroundColor: theme.colors.primary,
  },
  modeText: {
    ...theme.typography.bodySm,
    color: theme.colors.textSecondary,
    fontWeight: '700',
  },
  modeTextActive: {
    color: theme.colors.onPrimary,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionTitle: {
    ...theme.typography.titleMd,
    color: theme.colors.textPrimary,
    fontWeight: '700',
  },
  sectionMeta: {
    ...theme.typography.labelCaps,
    color: theme.colors.primary,
  },
  deviceList: {
    gap: 12,
  },
  selectedStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  selectedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    maxWidth: '48%',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: theme.radius.full,
    backgroundColor: theme.isDark ? 'rgba(52, 211, 153, 0.12)' : 'rgba(16, 185, 129, 0.08)',
    borderWidth: 1,
    borderColor: theme.isDark ? 'rgba(52, 211, 153, 0.22)' : 'rgba(16, 185, 129, 0.16)',
  },
  selectedChipText: {
    ...theme.typography.labelCaps,
    color: theme.colors.primary,
    fontSize: 9,
    flexShrink: 1,
  },
  emptySelectionText: {
    ...theme.typography.bodySm,
    color: theme.colors.textSecondary,
  },
  deviceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.xl,
    padding: 14,
    borderWidth: 1,
    borderColor: theme.isDark ? theme.colors.outlineVariant : 'rgba(255, 255, 255, 0.45)',
    gap: 12,
  },
  deviceCardActive: {
    borderColor: theme.colors.primary,
    backgroundColor: theme.isDark ? 'rgba(52, 211, 153, 0.08)' : 'rgba(16, 185, 129, 0.05)',
  },
  deviceIcon: {
    width: 40,
    height: 40,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.surfaceContainerLow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deviceCopy: {
    flex: 1,
  },
  deviceName: {
    ...theme.typography.bodyLg,
    color: theme.colors.textPrimary,
    fontWeight: '700',
  },
  deviceMeta: {
    ...theme.typography.monoData,
    color: theme.colors.textSecondary,
    fontSize: 11,
    marginTop: 2,
  },
});
