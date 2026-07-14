import React, { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View, ScrollView, TextInput, TouchableOpacity, ActivityIndicator } from 'react-native';
import { StackNavigationProp } from '@react-navigation/stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RouterStackParamList } from '../navigation/types';
import { useAppTheme } from '../theme/ThemeProvider';
import { Header } from '../components/layout/Header';
import { Toggle } from '../components/ui/Toggle';
import { Button } from '../components/ui/Button';
import { MaterialIcons } from '@expo/vector-icons';
import { useAlert } from '../components/ui/AlertProvider';
import { apiRequest, getWifiPassword } from '../api/client';

interface WiFiSettingsScreenProps {
  navigation: StackNavigationProp<RouterStackParamList, 'WiFiSettings'>;
}

function getSsidIndex(instance?: string) {
  const match = instance?.match(/WLANConfiguration\.(\d+)|WiFi\.SSID\.(\d+)|WiFi\.AccessPoint\.(\d+)/);
  return match ? Number(match[1] || match[2] || match[3]) : 1;
}

function escapeWifiQrValue(value: string) {
  return value.replace(/([\\;,:"])/g, '\\$1');
}

function getWifiQrPayload(ssid: string, password: string, securityType: string) {
  const security = securityType.toLowerCase().includes('open') || !password ? 'nopass' : 'WPA';
  return `WIFI:T:${security};S:${escapeWifiQrValue(ssid)};P:${escapeWifiQrValue(password)};H:false;;`;
}

function getWifiQrUrl(ssid: string, password: string, securityType: string) {
  if (!ssid.trim()) return '';
  const payload = getWifiQrPayload(ssid.trim(), password.trim(), securityType);
  return `https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=10&data=${encodeURIComponent(payload)}`;
}

export const WiFiSettingsScreen: React.FC<WiFiSettingsScreenProps> = ({ navigation }) => {
  const theme = useAppTheme();
  const styles = getStyles(theme);
  const insets = useSafeAreaInsets();
  const { showAlert } = useAlert();
  
  const [ssid, setSsid] = useState('');
  const [password, setPassword] = useState('');
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [broadcastSSID, setBroadcastSSID] = useState(true);
  const [securityType, setSecurityType] = useState('WPA2-PSK (AES)');
  const [channel, setChannel] = useState('Auto');
  const [channelWidth, setChannelWidth] = useState('Auto');
  const [serial, setSerial] = useState<string | null>(null);
  const [selectedSsidInstance, setSelectedSsidInstance] = useState<string>('');
  const [ssidList, setSsidList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [enablingSsid, setEnablingSsid] = useState(false);

  useEffect(() => {
    setLoading(true);
    apiRequest<{ data: any }>('/customer/profile')
      .then(async (profile) => {
        const deviceSerial = profile.data?.primaryDeviceSerial;
        setSerial(deviceSerial || null);
        if (!deviceSerial) {
          setLoading(false);
          return;
        }
        const wlan = await apiRequest<any>(`/customer/profile/genieacs/${encodeURIComponent(deviceSerial)}/wlaninfo`);
        const allSsids = wlan?.data?.ssidList || [];
        setSsidList(allSsids);
        
        // Find first enabled SSID, fallback to first overall
        const firstSsid = allSsids.find((item: any) => item.enable === true || item.enable === 'true') || allSsids[0];
        if (firstSsid) {
          setSelectedSsidInstance(firstSsid.instance || '');
          setSsid(firstSsid.ssid || firstSsid.SSID || '');
          setPassword(getWifiPassword(firstSsid));
          
          const isEnabled = firstSsid.enable === true || firstSsid.enable === 'true';
          setBroadcastSSID(isEnabled);
          
          setSecurityType(firstSsid?.authenticationMode || firstSsid?.security?.mode || firstSsid?.parameters?.IEEE11iAuthenticationMode || 'WPA2-PSK');
          setChannel(firstSsid?.channel?.toString() || 'Auto');
          
          const params = firstSsid?.parameters || {};
          const width = params["X_ALU_COM_ChannelBandWidthExtend"] || params["X_CT-COM_ChannelWidth"]?.toString() || params["ChannelWidth"]?.toString() || "Auto";
          setChannelWidth(width);
        }
      })
      .catch((err) => {
        console.error("Error loading profile/wlaninfo:", err);
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  const handleApplyChanges = () => {
    showAlert(
      'Apply Changes',
      'Are you sure you want to save the new Wi-Fi credentials? The gateway will reload and all active clients will need to reconnect.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Apply',
          onPress: async () => {
            if (!serial) {
              showAlert('Router Unavailable', 'No managed router is linked to this account.');
              return;
            }
            setSaving(true);
            try {
              const payload: any = {
                ssidIndex: getSsidIndex(selectedSsidInstance),
                instance: selectedSsidInstance,
                ssidName: ssid.trim(),
              };

              // Prevent overwriting password with masked placeholder
              if (password.trim() && password.trim() !== "********") {
                payload.password = password.trim();
              }

              await apiRequest(`/customer/profile/genieacs/${encodeURIComponent(serial)}/update-wifi`, {
                method: 'POST',
                body: JSON.stringify(payload),
              });
              
              showAlert('Success', 'Wi-Fi configuration applied successfully.');
              
              // Refresh SSID info
              const wlan = await apiRequest<any>(`/customer/profile/genieacs/${encodeURIComponent(serial)}/wlaninfo`);
              const allSsids = wlan?.data?.ssidList || [];
              setSsidList(allSsids);
              const current = allSsids.find((item: any) => item.instance === selectedSsidInstance) || allSsids[0];
              if (current) {
                selectSsid(current);
              }
            } catch (error) {
              showAlert('Update Failed', error instanceof Error ? error.message : 'Unable to update Wi-Fi.');
            } finally {
              setSaving(false);
            }
          },
        },
      ]
    );
  };

  const handleToggleEnable = async (newVal: boolean) => {
    if (!serial || !selectedSsidInstance) return;

    setEnablingSsid(true);
    try {
      const idx = getSsidIndex(selectedSsidInstance);
      await apiRequest(`/customer/profile/genieacs/${encodeURIComponent(serial)}/ssid-operations`, {
        method: 'POST',
        body: JSON.stringify({
          ssidIndex: idx,
          operation: newVal
        })
      });

      showAlert('Success', `Wi-Fi network ${newVal ? 'enabled' : 'disabled'} successfully.`);

      // Update state locally in SSID list
      setSsidList(prev => prev.map(item =>
        item.instance === selectedSsidInstance
          ? { ...item, enable: newVal, status: newVal ? 'Up' : 'Disabled' }
          : item
      ));

      setBroadcastSSID(newVal);
    } catch (error) {
      showAlert('Update Failed', error instanceof Error ? error.message : 'Unable to toggle Wi-Fi network.');
    } finally {
      setEnablingSsid(false);
    }
  };

  const selectedSsid = ssidList.find((item) => item.instance === selectedSsidInstance) || ssidList[0];
  const dynamicQrUrl = getWifiQrUrl(ssid, password, securityType) || selectedSsid?.qrCodeDataUrl;
  
  const selectSsid = (item: any) => {
    setSelectedSsidInstance(item.instance || '');
    setSsid(item.ssid || item.SSID || '');
    setPassword(getWifiPassword(item));
    
    const isEnabled = item.enable === true || item.enable === 'true';
    setBroadcastSSID(isEnabled);
    
    setSecurityType(item?.authenticationMode || item?.security?.mode || item?.parameters?.IEEE11iAuthenticationMode || 'WPA2-PSK');
    setChannel(item?.channel?.toString() || 'Auto');
    
    const params = item?.parameters || {};
    const width = params["X_ALU_COM_ChannelBandWidthExtend"] || params["X_CT-COM_ChannelWidth"]?.toString() || params["ChannelWidth"]?.toString() || "Auto";
    setChannelWidth(width);
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
        <Text style={[styles.emptyText, { marginTop: 12 }]}>Loading WiFi Configuration...</Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingBottom: insets.bottom }]}>
      <Header title="WiFi Configuration" showBack={true} onBackPress={() => navigation.goBack()} />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={[styles.card, theme.shadows.soft]}>
          <Text style={styles.advancedTitle}>
            <MaterialIcons name="wifi" size={16} color={theme.colors.primary} /> Wi-Fi Networks
          </Text>
          {ssidList.length > 0 ? (
            <View style={styles.ssidList}>
              {ssidList.map((item) => {
                const isEnabled = item.enable === true || item.enable === 'true';
                const isSelected = selectedSsid?.instance === item.instance;
                const index = getSsidIndex(item.instance);
                return (
                  <TouchableOpacity
                    key={item.instance || `${item.ssid}-${getSsidIndex(item.instance)}`}
                    style={[
                      styles.ssidCard, 
                      isSelected && styles.ssidCardActive,
                      !isEnabled && { opacity: 0.6 }
                    ]}
                    activeOpacity={0.75}
                    onPress={() => selectSsid(item)}
                  >
                    <View style={styles.ssidRow}>
                      <View style={[
                        styles.ssidIcon,
                        !isEnabled && { backgroundColor: 'rgba(239, 68, 68, 0.1)' }
                      ]}>
                        <MaterialIcons 
                          name={isEnabled ? "wifi" : "wifi-off"} 
                          size={18} 
                          color={isSelected ? theme.colors.white : (isEnabled ? theme.colors.primary : '#ef4444')} 
                        />
                      </View>
                      <View style={styles.ssidTextWrap}>
                        <Text style={[styles.ssidName, isSelected && styles.ssidNameActive]}>{item.ssid || 'Unnamed network'}</Text>
                        <Text style={[styles.ssidMeta, isSelected && styles.ssidMetaActive]}>
                          {index >= 5 ? '5.0 GHz Ultra-Band' : '2.4 GHz Main Band'} - Ch: {item.channel || 'Auto'}
                        </Text>
                      </View>
                      <Text style={[
                        styles.ssidBadge, 
                        isSelected && styles.ssidBadgeActive,
                        !isEnabled && { color: '#ef4444' }
                      ]}>
                        {isEnabled ? 'Enabled' : 'Disabled'}
                      </Text>
                    </View>
                    <View style={styles.ssidDetailsRow}>
                      <Text style={[styles.ssidMeta, isSelected && styles.ssidMetaActive]}>MAC: {item.bssid || 'N/A'}</Text>
                      <Text style={[styles.ssidMeta, isSelected && styles.ssidMetaActive]}>{item.associatedDeviceCount || 0} clients</Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          ) : (
            <Text style={styles.emptyText}>No Wi-Fi networks reported by the router.</Text>
          )}
        </View>

        {/* SSID & Password Settings */}
        {selectedSsid ? (
          <View style={[styles.card, theme.shadows.soft]}>
            {/* SSID Input */}
            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Network Name (SSID)</Text>
              <View style={styles.inputWrapper}>
                <TextInput
                  style={styles.textInput}
                  value={ssid}
                  onChangeText={setSsid}
                  autoCapitalize="none"
                  editable={broadcastSSID}
                />
                <MaterialIcons name="wifi" size={20} color={theme.colors.outline} />
              </View>
            </View>

            {/* Password Input */}
            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>WiFi Password</Text>
              <View style={styles.inputWrapper}>
                <TextInput
                  style={styles.textInput}
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!isPasswordVisible}
                  autoCapitalize="none"
                  editable={broadcastSSID}
                />
                <TouchableOpacity onPress={() => setIsPasswordVisible(!isPasswordVisible)} disabled={!broadcastSSID}>
                  <MaterialIcons
                    name={isPasswordVisible ? 'visibility-off' : 'visibility'}
                    size={20}
                    color={broadcastSSID ? theme.colors.primary : theme.colors.outline}
                  />
                </TouchableOpacity>
              </View>
            </View>

            {/* Toggles Grid */}
            <View style={styles.togglesRow}>
              {/* Wi-Fi Enable/Disable Toggle */}
              <View style={styles.toggleCard}>
                <View style={styles.toggleLabels}>
                  <Text style={styles.toggleTitle}>Wi-Fi Network</Text>
                  <Text style={styles.toggleDesc}>{broadcastSSID ? 'Enabled' : 'Disabled'}</Text>
                </View>
                {enablingSsid ? (
                  <ActivityIndicator size="small" color={theme.colors.primary} />
                ) : (
                  <Toggle checked={broadcastSSID} onChange={handleToggleEnable} />
                )}
              </View>

              <View style={styles.toggleCard}>
                <View style={styles.toggleLabels}>
                  <Text style={styles.toggleTitle}>Radio</Text>
                  <Text style={styles.toggleDesc}>{selectedSsid?.radioEnabled !== false ? 'Enabled' : 'Disabled'} broadcast</Text>
                </View>
                <MaterialIcons name={selectedSsid?.radioEnabled !== false ? 'wifi' : 'wifi-off'} size={24} color={theme.colors.primary} />
              </View>
            </View>
          </View>
        ) : null}

        {dynamicQrUrl && broadcastSSID ? (
          <View style={[styles.card, theme.shadows.soft]}>
            <Text style={styles.advancedTitle}>
              <MaterialIcons name="qr-code-2" size={16} color={theme.colors.primary} /> Wi-Fi QR Code
            </Text>
            <View style={styles.qrRow}>
              <Image source={{ uri: dynamicQrUrl }} style={styles.qrImage} />
              <View style={styles.qrTextWrap}>
                <Text style={styles.toggleTitle}>{ssid || selectedSsid?.ssid || 'Wi-Fi Network'}</Text>
                <Text style={styles.toggleDesc}>Scan to connect with the current SSID and password.</Text>
                <Text style={styles.toggleDesc}>{password && password !== "********" ? 'Password included' : 'Open network'}</Text>
              </View>
            </View>
          </View>
        ) : null}

        {/* Advanced Config Section */}
        {selectedSsid ? (
          <View style={[styles.card, theme.shadows.soft]}>
            <Text style={styles.advancedTitle}>
              <MaterialIcons name="settings" size={16} color={theme.colors.primary} /> Advanced Settings (Read-Only)
            </Text>

            {/* Security */}
            <View style={styles.selectRow}>
              <Text style={styles.selectLabel}>Security Type</Text>
              <View style={styles.selectRight}>
                <Text style={styles.selectValue}>{securityType.toUpperCase()}</Text>
              </View>
            </View>

            {/* Channel */}
            <View style={styles.selectRow}>
              <Text style={styles.selectLabel}>Channel</Text>
              <View style={styles.selectRight}>
                <Text style={styles.selectValue}>{channel}</Text>
              </View>
            </View>

            {/* Channel Width */}
            <View style={styles.selectRow}>
              <Text style={styles.selectLabel}>Channel Width</Text>
              <View style={styles.selectRight}>
                <Text style={styles.selectValue}>{channelWidth}</Text>
              </View>
            </View>
            
            <View style={styles.infoGrid}>
              {[
                ['Encryption', selectedSsid?.encryptionMode || selectedSsid?.security?.encryption || 'AES (WPA2)'],
                ['Auth Mode', selectedSsid?.authenticationMode || selectedSsid?.security?.mode || 'WPA2-PSK'],
                ['Active Clients', selectedSsid?.associatedDeviceCount || '0'],
                ['Max Bit Rate', selectedSsid?.maxBitRate ? `${selectedSsid.maxBitRate} Mbps` : 'Auto'],
                ['Standard', selectedSsid?.parameters?.Standard || selectedSsid?.standard || 'N/A'],
                ['Transmit Power', selectedSsid?.parameters?.TransmitPower ? `${selectedSsid.parameters.TransmitPower}%` : 'N/A'],
              ].map(([label, value]) => (
                <View key={label} style={styles.infoTile}>
                  <Text style={styles.infoLabel}>{label}</Text>
                  <Text style={styles.infoValue}>{value}</Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}

        {/* Save/Discard Actions */}
        {selectedSsid && broadcastSSID ? (
          <View style={styles.actionButtons}>
            <TouchableOpacity
              style={styles.discardBtn}
              activeOpacity={0.7}
              onPress={() => navigation.goBack()}
            >
              <Text style={styles.discardBtnText}>Discard</Text>
            </TouchableOpacity>
            <Button title="Apply Changes" onPress={handleApplyChanges} loading={saving} style={styles.applyBtn} />
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
};

const getStyles = (theme: any) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  center: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: {
    paddingHorizontal: theme.spacing.containerPadding,
    paddingBottom: 140,
  },
  card: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.xxl,
    padding: 20,
    marginTop: 8,
    marginBottom: theme.spacing.gutter,
    borderWidth: 1,
    borderColor: theme.isDark ? theme.colors.outlineVariant : 'rgba(255, 255, 255, 0.4)',
  },
  ssidList: {
    gap: 10,
  },
  ssidCard: {
    borderWidth: 1,
    borderColor: theme.colors.surfaceContainerLow,
    backgroundColor: theme.colors.surfaceContainerLowest,
    borderRadius: theme.radius.xl,
    padding: 12,
  },
  ssidCardActive: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  ssidRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  ssidIcon: {
    width: 34,
    height: 34,
    borderRadius: theme.radius.lg,
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ssidTextWrap: {
    flex: 1,
  },
  ssidName: {
    ...theme.typography.titleMd,
    fontSize: 14,
    color: theme.colors.textPrimary,
    fontWeight: '800',
  },
  ssidNameActive: {
    color: theme.colors.white,
  },
  ssidMeta: {
    ...theme.typography.bodySm,
    color: theme.colors.textSecondary,
    fontSize: 11,
    marginTop: 2,
  },
  ssidMetaActive: {
    color: 'rgba(255,255,255,0.78)',
  },
  ssidBadge: {
    ...theme.typography.labelCaps,
    color: theme.colors.primary,
    fontSize: 9,
    fontWeight: '800',
  },
  ssidBadgeActive: {
    color: theme.colors.white,
  },
  ssidDetailsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 8,
  },
  emptyText: {
    ...theme.typography.bodySm,
    color: theme.colors.textSecondary,
  },
  inputContainer: {
    marginBottom: 16,
  },
  inputLabel: {
    ...theme.typography.labelCaps,
    color: theme.colors.textSecondary,
    fontSize: 10,
    marginBottom: 8,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surfaceContainerLow,
    height: 52,
    borderRadius: theme.radius.xl,
    paddingHorizontal: 16,
    justifyContent: 'space-between',
  },
  textInput: {
    flex: 1,
    height: '100%',
    ...theme.typography.monoData,
    color: theme.colors.textPrimary,
    marginRight: 10,
  },
  togglesRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  toggleCard: {
    flex: 1,
    backgroundColor: theme.colors.surfaceContainerLowest,
    padding: 12,
    borderRadius: theme.radius.xl,
    borderWidth: 1,
    borderColor: theme.colors.surfaceContainerLow,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  toggleLabels: {
    flex: 1,
    paddingRight: 6,
  },
  toggleTitle: {
    ...theme.typography.titleMd,
    fontSize: 12,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  toggleDesc: {
    ...theme.typography.bodySm,
    fontSize: 9,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  advancedTitle: {
    ...theme.typography.titleMd,
    fontSize: 14,
    color: theme.colors.primary,
    fontWeight: '700',
    marginBottom: 16,
  },
  selectRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.surfaceContainerLow,
  },
  selectLabel: {
    ...theme.typography.bodySm,
    color: theme.colors.textSecondary,
    fontSize: 13,
  },
  selectRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  selectValue: {
    ...theme.typography.titleMd,
    fontSize: 13,
    color: theme.colors.textPrimary,
    fontWeight: '600',
  },
  widthRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
  },
  infoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 12,
  },
  infoTile: {
    width: '47.5%',
    backgroundColor: theme.colors.surfaceContainerLowest,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.surfaceContainerLow,
    padding: 10,
  },
  infoLabel: {
    ...theme.typography.labelCaps,
    color: theme.colors.outline,
    fontSize: 8,
  },
  infoValue: {
    ...theme.typography.bodySm,
    color: theme.colors.textPrimary,
    fontWeight: '700',
    marginTop: 3,
  },
  qrRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  qrImage: {
    width: 118,
    height: 118,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.colors.white,
  },
  qrTextWrap: {
    flex: 1,
    gap: 4,
  },
  widthSelector: {
    flexDirection: 'row',
    backgroundColor: theme.colors.surfaceContainerLow,
    padding: 3,
    borderRadius: theme.radius.lg,
    gap: 4,
  },
  widthBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: theme.radius.md,
  },
  widthBtnActive: {
    backgroundColor: theme.colors.card,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  widthBtnText: {
    ...theme.typography.labelCaps,
    fontSize: 10,
    color: theme.colors.outline,
  },
  widthBtnTextActive: {
    color: theme.colors.primary,
    fontWeight: '700',
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  discardBtn: {
    flex: 1,
    height: 54,
    borderRadius: theme.radius.xl,
    backgroundColor: theme.colors.surfaceContainer,
    justifyContent: 'center',
    alignItems: 'center',
  },
  discardBtnText: {
    ...theme.typography.titleMd,
    fontSize: 15,
    color: theme.colors.textSecondary,
    fontWeight: '700',
  },
  applyBtn: {
    flex: 1.5,
    height: 54,
  },
});
