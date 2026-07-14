import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Modal, StyleSheet, Text, View, ScrollView, Image, TouchableOpacity, TextInput } from 'react-native';
import { StackNavigationProp } from '@react-navigation/stack';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { CompositeNavigationProp } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RootStackParamList, AppTabParamList, HomeStackParamList } from '../navigation/types';
import { useAppTheme, useThemeController } from '../theme/ThemeProvider';
import { Header } from '../components/layout/Header';
import { Toggle } from '../components/ui/Toggle';
import { MaterialIcons } from '@expo/vector-icons';
import { useAlert } from '../components/ui/AlertProvider';
import { apiRequest, apiUpload, formatDate, getIspName, getProfileImageUrl, resolveAssetUrl } from '../api/client';
import { useAuth } from '../context/AuthContext';
import * as ImagePicker from 'expo-image-picker';
import {
  authenticateWithBiometric,
  clearBiometricCredentials,
  getBiometricAvailability,
  saveBiometricCredentials,
} from '../utils/biometricAuth';

type ProfileScreenNavigationProp = CompositeNavigationProp<
  BottomTabNavigationProp<AppTabParamList, 'ProfileTab'>,
  CompositeNavigationProp<
    StackNavigationProp<HomeStackParamList>,
    StackNavigationProp<RootStackParamList>
  >
>;

interface ProfileScreenProps {
  navigation: ProfileScreenNavigationProp;
}

export const ProfileScreen: React.FC<ProfileScreenProps> = ({ navigation }) => {
  const theme = useAppTheme();
  const styles = getStyles(theme);
  const { isDark, setDarkMode } = useThemeController();
  const insets = useSafeAreaInsets();
  const { showAlert } = useAlert();
  const { login, logout, user } = useAuth();
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);
  const [biometricModalOpen, setBiometricModalOpen] = useState(false);
  const [biometricPassword, setBiometricPassword] = useState('');
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [biometricLabel, setBiometricLabel] = useState('Fingerprint');
  const [savingBiometric, setSavingBiometric] = useState(false);
  const [previewDocument, setPreviewDocument] = useState<any>(null);

  useEffect(() => {
    apiRequest<{ data: any }>('/customer/profile')
      .then((result) => setProfile(result.data))
      .catch((error) => showAlert('Profile Error', error instanceof Error ? error.message : 'Unable to load profile.'))
      .finally(() => setLoading(false));
  }, [showAlert]);

  useEffect(() => {
    getBiometricAvailability()
      .then((status) => {
        setBiometricEnabled(status.hasCredentials);
        setBiometricLabel(status.label);
      })
      .catch(() => undefined);
  }, []);

  const lead = profile?.lead || {};
  const activePlan = profile?.subscribedPkg || profile?.packagePrice || {};
  const planDetails = activePlan?.packagePlanDetails || {};
  const connectionUser = profile?.connectionUsers?.[0];
  const ispName = getIspName(profile);
  const previewDocumentUrl = resolveAssetUrl(previewDocument?.previewUrl);

  const isImageDocument = (doc: any) => {
    const mimeType = String(doc?.mimeType || '').toLowerCase();
    const fileName = String(doc?.fileName || '').toLowerCase();
    return mimeType.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/.test(fileName);
  };

  const isPdfDocument = (doc: any) => {
    const mimeType = String(doc?.mimeType || '').toLowerCase();
    const fileName = String(doc?.fileName || '').toLowerCase();
    return mimeType === 'application/pdf' || fileName.endsWith('.pdf');
  };

  const openDocument = async (doc: any) => {
    const url = resolveAssetUrl(doc?.previewUrl);
    if (!url) {
      showAlert('Preview Unavailable', 'This document does not have a preview file.');
      return;
    }
    const supported = await Linking.canOpenURL(url);
    if (!supported) {
      showAlert('Cannot Open File', 'No app is available to open this document.');
      return;
    }
    await Linking.openURL(url);
  };

  const handleLogout = () => {
    showAlert('Logout', `Are you sure you want to sign out of ${ispName}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Logout',
        style: 'destructive',
        onPress: async () => {
          await logout();
          navigation.replace('Login');
        },
      },
    ]);
  };

  const reloadProfile = async () => {
    const result = await apiRequest<{ data: any }>('/customer/profile');
    setProfile(result.data);
  };

  const handleEditProfilePic = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      showAlert('Permission Required', 'Please allow photo access to upload your profile image.');
      return;
    }

    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (picked.canceled || !picked.assets[0]) return;

    const asset = picked.assets[0];
    const formData = new FormData();
    formData.append('photo', {
      uri: asset.uri,
      name: asset.fileName || `profile-${Date.now()}.jpg`,
      type: asset.mimeType || 'image/jpeg',
    } as any);

    setUploadingPhoto(true);
    try {
      await apiUpload('/customer/profile/photo', formData);
      await reloadProfile();
      showAlert('Profile Updated', 'Your profile image has been updated.');
    } catch (error) {
      showAlert('Upload Failed', error instanceof Error ? error.message : 'Unable to upload profile image.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const submitPasswordChange = async () => {
    if (!currentPassword || !newPassword || !confirmPassword) {
      showAlert('Missing Details', 'Please fill all password fields.');
      return;
    }
    setChangingPassword(true);
    try {
      await apiRequest('/customer/profile/password', {
        method: 'PUT',
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
      });
      setPasswordModalOpen(false);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      await clearBiometricCredentials();
      setBiometricEnabled(false);
      showAlert('Password Changed', 'Your login password has been updated.');
    } catch (error) {
      showAlert('Password Error', error instanceof Error ? error.message : 'Unable to change password.');
    } finally {
      setChangingPassword(false);
    }
  };

  const handleEnableBiometric = async () => {
    const status = await getBiometricAvailability();
    setBiometricLabel(status.label);
    if (!status.available) {
      showAlert('Fingerprint Required', 'Please add a fingerprint or biometric lock in Android settings first.');
      return;
    }
    setBiometricPassword('');
    setBiometricModalOpen(true);
  };

  const submitEnableBiometric = async () => {
    const email = user?.email || lead.email || profile?.portalUser?.email;
    if (!email) {
      showAlert('Email Missing', 'Unable to find your customer login email.');
      return;
    }
    if (!biometricPassword) {
      showAlert('Password Required', 'Enter your current login password to enable biometric login.');
      return;
    }

    setSavingBiometric(true);
    try {
      const authResult = await authenticateWithBiometric(`Enable ${biometricLabel} login`);
      if (!authResult.success) {
        showAlert('Authentication Cancelled', 'Biometric verification was not completed.');
        return;
      }

      await login(email, biometricPassword);
      await saveBiometricCredentials({ email, password: biometricPassword });
      setBiometricEnabled(true);
      setBiometricModalOpen(false);
      setBiometricPassword('');
      showAlert('Biometric Login Enabled', `You can now sign in with ${biometricLabel} without typing email and password.`);
    } catch (error) {
      showAlert('Enable Failed', error instanceof Error ? error.message : 'Unable to enable biometric login.');
    } finally {
      setSavingBiometric(false);
    }
  };

  const handleDisableBiometric = () => {
    showAlert('Disable Biometric Login', 'Remove saved biometric login from this device?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Disable',
        style: 'destructive',
        onPress: async () => {
          await clearBiometricCredentials();
          setBiometricEnabled(false);
          showAlert('Biometric Disabled', 'Saved biometric login was removed from this device.');
        },
      },
    ]);
  };

  return (
    <View style={[styles.container, { paddingBottom: insets.bottom }]}>
      <Header title="Profile & Settings" />

      {loading ? (
        <View style={styles.loading}><ActivityIndicator color={theme.colors.primary} /></View>
      ) : (
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* User Card Header */}
        <View style={styles.profileHeader}>
          <View style={styles.avatarWrapper}>
            {getProfileImageUrl(profile) ? (
              <Image source={{ uri: getProfileImageUrl(profile) }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, styles.avatarFallback]}>
                <MaterialIcons name="person" size={42} color={theme.colors.primary} />
              </View>
            )}
            <TouchableOpacity
              style={styles.editAvatarBtn}
              activeOpacity={0.7}
              onPress={handleEditProfilePic}
              disabled={uploadingPhoto}
            >
              {uploadingPhoto ? <ActivityIndicator size="small" color={theme.colors.white} /> : <MaterialIcons name="edit" size={14} color={theme.colors.white} />}
            </TouchableOpacity>
          </View>
          <Text style={styles.userName}>{`${lead.firstName || ''} ${lead.lastName || ''}`.trim() || 'Customer'}</Text>
          <Text style={styles.userAddress}>{profile?.address || lead.address || 'Address not available'}</Text>

          <View style={styles.contactRow}>
            <MaterialIcons name="phone" size={16} color={theme.colors.primary} />
            <Text style={styles.contactText}>{lead.phoneNumber || 'N/A'}</Text>
          </View>
        </View>

        {/* Account Details Bento Grid */}
        <View style={styles.bentoGrid}>
          <View style={styles.bentoItem}>
            <Text style={styles.bentoLabel}>PACKAGE TYPE</Text>
            <View style={styles.bentoContent}>
              <MaterialIcons name="speed" size={20} color={theme.colors.primary} />
                <Text style={styles.bentoValue} numberOfLines={2} adjustsFontSizeToFit>{activePlan.packageName || planDetails.planName || 'Active Plan'}</Text>
            </View>
            <Text style={styles.bentoSub}>{planDetails.downSpeed || 0} Mbps down / {planDetails.upSpeed || 0} Mbps up</Text>
          </View>

          <View style={styles.bentoRow}>
            <View style={[styles.bentoItem, { flex: 1 }]}>
              <Text style={styles.bentoLabel}>PPPoE USERNAME</Text>
              <View style={styles.bentoContent}>
                <MaterialIcons name="person-pin" size={20} color={theme.colors.primary} />
                <Text style={styles.bentoValue} numberOfLines={2} adjustsFontSizeToFit>{connectionUser?.username || 'N/A'}</Text>
              </View>
            </View>

            <View style={[styles.bentoItem, { flex: 1 }]}>
              <Text style={styles.bentoLabel}>CUSTOMER ID</Text>
              <View style={styles.bentoContent}>
                <MaterialIcons name="fingerprint" size={20} color={theme.colors.primary} />
                <Text style={styles.bentoValue} numberOfLines={2} adjustsFontSizeToFit>{profile?.customerUniqueId || profile?.id || 'N/A'}</Text>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.infoSection}>
          <Text style={styles.settingsTitle}>CUSTOMER CONTACT DETAILS</Text>
          <View style={styles.infoGrid}>
            {[
              ['Email', lead.email || 'N/A', 'mail-outline'],
              ['Primary Phone', lead.phoneNumber || 'N/A', 'phone'],
              ['Secondary Phone', lead.secondaryContactNumber || 'N/A', 'phone-iphone'],
              ['Gender', lead.gender || 'N/A', 'person-outline'],
              ['ID Number', profile?.idNumber || 'N/A', 'badge'],
              ['PAN Number', profile?.panNo || 'N/A', 'receipt-long'],
            ].map(([label, value, icon]) => (
              <View key={label} style={styles.infoTile}>
                <MaterialIcons name={icon as any} size={18} color={theme.colors.primary} />
                <Text style={styles.infoLabel}>{label}</Text>
                <Text style={styles.infoValue}>{value}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.infoSection}>
          <Text style={styles.settingsTitle}>ADDRESS & ACCOUNT</Text>
          <View style={styles.infoList}>
            {[
              ['Address', lead.address || profile?.address || 'N/A'],
              ['Street', lead.street || 'N/A'],
              ['District', lead.district || 'N/A'],
              ['Province', lead.province || 'N/A'],
              ['ISP', ispName],
              ['Branch', profile?.branch?.name || 'N/A'],
              ['Sub Branch', profile?.subBranch?.name || 'N/A'],
              ['Joined', formatDate(profile?.createdAt)],
            ].map(([label, value]) => (
              <View key={label} style={styles.infoRow}>
                <Text style={styles.infoRowLabel}>{label}</Text>
                <Text style={styles.infoRowValue}>{value}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.infoSection}>
          <Text style={styles.settingsTitle}>DOCUMENTS</Text>
          <View style={styles.infoList}>
            {(profile?.documents || []).length > 0 ? (
              profile.documents.map((doc: any) => (
                <TouchableOpacity
                  key={doc.id}
                  style={styles.documentCard}
                  activeOpacity={0.82}
                  onPress={() => isImageDocument(doc) ? setPreviewDocument(doc) : openDocument(doc)}
                >
                  <View style={styles.documentPreview}>
                    {isImageDocument(doc) && resolveAssetUrl(doc.previewUrl) ? (
                      <Image source={{ uri: resolveAssetUrl(doc.previewUrl) }} style={styles.documentThumb} />
                    ) : (
                      <MaterialIcons name={isPdfDocument(doc) ? 'picture-as-pdf' : 'description'} size={28} color={theme.colors.primary} />
                    )}
                  </View>
                  <View style={styles.documentInfo}>
                    <Text style={styles.documentName} numberOfLines={1}>{doc.fileName}</Text>
                    <Text style={styles.documentMeta} numberOfLines={2}>
                      {doc.documentType} - {doc.mimeType || 'file'} - {formatDate(doc.uploadedAt)}
                    </Text>
                    <Text style={styles.documentAction}>{isImageDocument(doc) ? 'Tap to preview' : 'Tap to open'}</Text>
                  </View>
                  <TouchableOpacity style={styles.documentOpenButton} onPress={() => openDocument(doc)}>
                    <MaterialIcons name="open-in-new" size={18} color={theme.colors.primary} />
                  </TouchableOpacity>
                </TouchableOpacity>
              ))
            ) : (
              <Text style={styles.emptyText}>No customer documents uploaded.</Text>
            )}
          </View>
        </View>

        {/* iOS Style Settings List */}
        <View style={styles.settingsSection}>
          <Text style={styles.settingsTitle}>PREFERENCES & SETTINGS</Text>
          <View style={styles.settingsList}>
            {/* Dark Mode */}
            <View style={styles.settingRow}>
              <View style={styles.settingLeft}>
                <View style={[styles.settingIconBg, { backgroundColor: '#F3F4F6' }]}>
                  <MaterialIcons name="dark-mode" size={20} color={theme.colors.textPrimary} />
                </View>
                <Text style={styles.settingLabel}>Dark Mode</Text>
              </View>
              <Toggle checked={isDark} onChange={setDarkMode} />
            </View>

            {/* Language */}
            <TouchableOpacity
              style={styles.settingRow}
              activeOpacity={0.7}
              onPress={() => showAlert('Language', 'Choose language interface settings.')}
            >
              <View style={styles.settingLeft}>
                <View style={[styles.settingIconBg, { backgroundColor: 'rgba(16, 185, 129, 0.08)' }]}>
                  <MaterialIcons name="translate" size={20} color={theme.colors.primary} />
                </View>
                <Text style={styles.settingLabel}>Language</Text>
              </View>
              <View style={styles.settingRight}>
                <Text style={styles.settingRightVal}>English (IN)</Text>
                <MaterialIcons name="chevron-right" size={20} color={theme.colors.outline} />
              </View>
            </TouchableOpacity>

            {/* Notifications */}
            <TouchableOpacity
              style={styles.settingRow}
              activeOpacity={0.7}
              onPress={() => navigation.navigate('HomeTab', { screen: 'Notifications' })}
            >
              <View style={styles.settingLeft}>
                <View style={[styles.settingIconBg, { backgroundColor: 'rgba(16, 185, 129, 0.08)' }]}>
                  <MaterialIcons name="notifications-active" size={20} color={theme.colors.primary} />
                </View>
                <Text style={styles.settingLabel}>Notifications</Text>
              </View>
              <View style={styles.settingRight}>
                <Text style={styles.settingRightVal}>All Active</Text>
                <MaterialIcons name="chevron-right" size={20} color={theme.colors.outline} />
              </View>
            </TouchableOpacity>

            {/* Payment Methods */}
            <TouchableOpacity
              style={styles.settingRow}
              activeOpacity={0.7}
              onPress={() => navigation.navigate('BillingTab')}
            >
              <View style={styles.settingLeft}>
                <View style={[styles.settingIconBg, { backgroundColor: 'rgba(16, 185, 129, 0.08)' }]}>
                  <MaterialIcons name="credit-card" size={20} color={theme.colors.primary} />
                </View>
                <Text style={styles.settingLabel}>Payment Methods</Text>
              </View>
              <MaterialIcons name="chevron-right" size={20} color={theme.colors.outline} />
            </TouchableOpacity>

            {/* Privacy & Security */}
            <TouchableOpacity
              style={styles.settingRow}
              activeOpacity={0.7}
              onPress={biometricEnabled ? handleDisableBiometric : handleEnableBiometric}
            >
              <View style={styles.settingLeft}>
                <View style={[styles.settingIconBg, { backgroundColor: 'rgba(16, 185, 129, 0.08)' }]}>
                  <MaterialIcons name="fingerprint" size={20} color={theme.colors.primary} />
                </View>
                <Text style={styles.settingLabel}>{biometricEnabled ? 'Biometric Login Enabled' : 'Enable Biometric Login'}</Text>
              </View>
              <View style={styles.settingRight}>
                <Text style={styles.settingRightVal}>{biometricLabel}</Text>
                <MaterialIcons name="chevron-right" size={20} color={theme.colors.outline} />
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.settingRow}
              activeOpacity={0.7}
              onPress={() => setPasswordModalOpen(true)}
            >
              <View style={styles.settingLeft}>
                <View style={[styles.settingIconBg, { backgroundColor: 'rgba(239, 68, 68, 0.08)' }]}>
                  <MaterialIcons name="security" size={20} color={theme.colors.error} />
                </View>
                <Text style={styles.settingLabel}>Change Login Password</Text>
              </View>
              <MaterialIcons name="chevron-right" size={20} color={theme.colors.outline} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Logout Action */}
        <TouchableOpacity style={styles.logoutBtn} activeOpacity={0.8} onPress={handleLogout}>
          <MaterialIcons name="logout" size={22} color={theme.colors.error} />
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </ScrollView>
      )}

      <Modal visible={passwordModalOpen} transparent animationType="fade" onRequestClose={() => setPasswordModalOpen(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.passwordModal}>
            <Text style={styles.modalTitle}>Change Login Password</Text>
            {[
              ['Current Password', currentPassword, setCurrentPassword],
              ['New Password', newPassword, setNewPassword],
              ['Confirm Password', confirmPassword, setConfirmPassword],
            ].map(([label, value, setter]: any) => (
              <View key={label} style={styles.passwordInputWrap}>
                <Text style={styles.infoLabel}>{label}</Text>
                <TextInput
                  style={styles.passwordInput}
                  value={value}
                  onChangeText={setter}
                  secureTextEntry
                  placeholder="********"
                  placeholderTextColor={theme.colors.outline}
                />
              </View>
            ))}
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelButton} onPress={() => setPasswordModalOpen(false)}>
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveButton} onPress={submitPasswordChange} disabled={changingPassword}>
                {changingPassword ? <ActivityIndicator color={theme.colors.white} /> : <Text style={styles.saveButtonText}>Save</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={biometricModalOpen} transparent animationType="fade" onRequestClose={() => setBiometricModalOpen(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.passwordModal}>
            <Text style={styles.modalTitle}>Enable Biometric Login</Text>
            <Text style={styles.modalDescription}>
              Confirm your current password, then approve the {biometricLabel} prompt. Your fingerprint data stays on this device.
            </Text>
            <View style={styles.passwordInputWrap}>
              <Text style={styles.infoLabel}>Current Login Password</Text>
              <TextInput
                style={styles.passwordInput}
                value={biometricPassword}
                onChangeText={setBiometricPassword}
                secureTextEntry
                placeholder="********"
                placeholderTextColor={theme.colors.outline}
              />
            </View>
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelButton} onPress={() => setBiometricModalOpen(false)}>
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveButton} onPress={submitEnableBiometric} disabled={savingBiometric}>
                {savingBiometric ? <ActivityIndicator color={theme.colors.white} /> : <Text style={styles.saveButtonText}>Enable</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={Boolean(previewDocument)} transparent animationType="fade" onRequestClose={() => setPreviewDocument(null)}>
        <View style={styles.previewOverlay}>
          <View style={styles.previewModal}>
            <View style={styles.previewHeader}>
              <Text style={styles.previewTitle} numberOfLines={1}>{previewDocument?.fileName || 'Document Preview'}</Text>
              <TouchableOpacity style={styles.previewClose} onPress={() => setPreviewDocument(null)}>
                <MaterialIcons name="close" size={22} color={theme.colors.textPrimary} />
              </TouchableOpacity>
            </View>
            {previewDocumentUrl ? (
              <Image source={{ uri: previewDocumentUrl }} style={styles.previewImage} resizeMode="contain" />
            ) : (
              <View style={styles.previewEmpty}>
                <MaterialIcons name="broken-image" size={36} color={theme.colors.outline} />
                <Text style={styles.emptyText}>Preview unavailable.</Text>
              </View>
            )}
            <TouchableOpacity style={styles.previewOpenButton} onPress={() => previewDocument && openDocument(previewDocument)}>
              <MaterialIcons name="open-in-new" size={18} color={theme.colors.white} />
              <Text style={styles.previewOpenText}>Open Full File</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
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
  profileHeader: {
    alignItems: 'center',
    marginVertical: 16,
  },
  avatarWrapper: {
    position: 'relative',
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 4,
    borderColor: theme.colors.white,
    shadowColor: theme.colors.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 4,
    marginBottom: 16,
  },
  avatar: {
    width: '100%',
    height: '100%',
    borderRadius: 44,
  },
  avatarFallback: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.primaryContainer,
  },
  editAvatarBtn: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: theme.colors.primary,
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: theme.colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userName: {
    ...theme.typography.headlineLgMobile,
    color: theme.colors.textPrimary,
    fontWeight: '700',
  },
  userAddress: {
    ...theme.typography.bodySm,
    color: theme.colors.textSecondary,
    textAlign: 'center',
    marginTop: 4,
    maxWidth: 240,
  },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
  },
  contactText: {
    ...theme.typography.monoData,
    fontSize: 12,
    color: theme.colors.primary,
    fontWeight: '600',
  },
  bentoGrid: {
    gap: 12,
    marginTop: theme.spacing.gutter,
  },
  bentoItem: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.xxl,
    padding: 16,
    borderWidth: 1,
    borderColor: theme.isDark ? theme.colors.outlineVariant : 'rgba(255, 255, 255, 0.4)',
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.03,
    shadowRadius: 10,
    elevation: 1,
  },
  bentoRow: {
    flexDirection: 'row',
    gap: 12,
  },
  infoSection: {
    marginTop: theme.spacing.sectionMargin,
  },
  infoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  infoTile: {
    width: '47.5%',
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.xl,
    padding: 14,
    borderWidth: 1,
    borderColor: theme.isDark ? theme.colors.outlineVariant : 'rgba(255, 255, 255, 0.4)',
  },
  infoLabel: {
    ...theme.typography.labelCaps,
    color: theme.colors.textSecondary,
    fontSize: 8,
    marginTop: 8,
  },
  infoValue: {
    ...theme.typography.bodySm,
    color: theme.colors.textPrimary,
    fontWeight: '700',
    marginTop: 3,
  },
  infoList: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.xxl,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: theme.isDark ? theme.colors.outlineVariant : 'rgba(255, 255, 255, 0.4)',
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.surfaceContainerLow,
  },
  infoRowLabel: {
    ...theme.typography.bodySm,
    color: theme.colors.textSecondary,
    fontSize: 12,
  },
  infoRowValue: {
    ...theme.typography.bodySm,
    color: theme.colors.textPrimary,
    fontWeight: '700',
    flexShrink: 1,
    textAlign: 'right',
  },
  documentCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.surfaceContainerLow,
  },
  documentPreview: {
    width: 68,
    height: 68,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.colors.surfaceContainerLow,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  documentThumb: {
    width: '100%',
    height: '100%',
  },
  documentInfo: {
    flex: 1,
    minWidth: 0,
  },
  documentName: {
    ...theme.typography.bodySm,
    color: theme.colors.textPrimary,
    fontWeight: '800',
  },
  documentMeta: {
    ...theme.typography.bodySm,
    color: theme.colors.textSecondary,
    fontSize: 11,
    marginTop: 3,
  },
  documentAction: {
    ...theme.typography.labelCaps,
    color: theme.colors.primary,
    fontSize: 9,
    marginTop: 6,
  },
  documentOpenButton: {
    width: 36,
    height: 36,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    ...theme.typography.bodySm,
    color: theme.colors.textSecondary,
    padding: 14,
    textAlign: 'center',
  },
  previewOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'center',
    padding: 18,
  },
  previewModal: {
    maxHeight: '86%',
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.xxl,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: theme.isDark ? theme.colors.outlineVariant : 'rgba(255,255,255,0.4)',
  },
  previewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.surfaceContainerLow,
  },
  previewTitle: {
    ...theme.typography.titleMd,
    color: theme.colors.textPrimary,
    fontWeight: '800',
    flex: 1,
    paddingRight: 12,
  },
  previewClose: {
    width: 36,
    height: 36,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.surfaceContainerLow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewImage: {
    width: '100%',
    height: 420,
    backgroundColor: theme.colors.surfaceContainerLowest,
  },
  previewEmpty: {
    height: 260,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewOpenButton: {
    height: 52,
    margin: 14,
    borderRadius: theme.radius.xl,
    backgroundColor: theme.colors.primary,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewOpenText: {
    ...theme.typography.bodySm,
    color: theme.colors.white,
    fontWeight: '800',
  },
  bentoLabel: {
    ...theme.typography.labelCaps,
    fontSize: 9,
    color: theme.colors.textSecondary,
  },
  bentoContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  bentoValue: {
    ...theme.typography.titleMd,
    fontSize: 15,
    color: theme.colors.textPrimary,
    fontWeight: '700',
    flex: 1,
    flexShrink: 1,
  },
  bentoSub: {
    ...theme.typography.bodySm,
    fontSize: 11,
    color: theme.colors.textSecondary,
    marginTop: 4,
  },
  settingsSection: {
    marginTop: theme.spacing.sectionMargin,
  },
  settingsTitle: {
    ...theme.typography.labelCaps,
    color: theme.colors.textSecondary,
    fontSize: 11,
    paddingHorizontal: 8,
    marginBottom: 8,
  },
  settingsList: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.xxxl,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: theme.isDark ? theme.colors.outlineVariant : 'rgba(255, 255, 255, 0.4)',
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.04,
    shadowRadius: 20,
    elevation: 2,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.surfaceContainerLow,
  },
  settingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  settingIconBg: {
    width: 36,
    height: 36,
    borderRadius: theme.radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingLabel: {
    ...theme.typography.bodyLg,
    fontWeight: '600',
    fontSize: 14,
    color: theme.colors.textPrimary,
  },
  settingRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  settingRightVal: {
    ...theme.typography.bodySm,
    fontSize: 12,
    color: theme.colors.textSecondary,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.card,
    height: 56,
    borderRadius: theme.radius.xl,
    marginTop: theme.spacing.sectionMargin,
    gap: 8,
    borderWidth: 1,
    borderColor: theme.isDark ? theme.colors.outlineVariant : 'rgba(255, 255, 255, 0.4)',
    shadowColor: theme.colors.error,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
    marginBottom: 20,
  },
  logoutText: {
    ...theme.typography.titleMd,
    fontSize: 16,
    color: theme.colors.error,
    fontWeight: '700',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  passwordModal: {
    width: '100%',
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.xxl,
    padding: 20,
    borderWidth: 1,
    borderColor: theme.isDark ? theme.colors.outlineVariant : 'rgba(255,255,255,0.4)',
  },
  modalTitle: {
    ...theme.typography.titleMd,
    color: theme.colors.textPrimary,
    fontWeight: '800',
    marginBottom: 16,
  },
  modalDescription: {
    ...theme.typography.bodySm,
    color: theme.colors.textSecondary,
    lineHeight: 20,
    marginBottom: 14,
  },
  passwordInputWrap: {
    marginBottom: 12,
  },
  passwordInput: {
    height: 48,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.colors.surfaceContainerLow,
    paddingHorizontal: 14,
    color: theme.colors.textPrimary,
    ...theme.typography.bodySm,
    marginTop: 6,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  cancelButton: {
    flex: 1,
    height: 48,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.colors.surfaceContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButtonText: {
    ...theme.typography.bodySm,
    color: theme.colors.textSecondary,
    fontWeight: '700',
  },
  saveButton: {
    flex: 1,
    height: 48,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveButtonText: {
    ...theme.typography.bodySm,
    color: theme.colors.white,
    fontWeight: '800',
  },
});
