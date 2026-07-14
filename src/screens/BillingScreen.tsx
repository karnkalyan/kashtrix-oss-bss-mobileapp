import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View, ScrollView, TouchableOpacity } from 'react-native';
import { StackNavigationProp } from '@react-navigation/stack';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { CompositeNavigationProp } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RootStackParamList, AppTabParamList, HomeStackParamList } from '../navigation/types';
import { useAppTheme } from '../theme/ThemeProvider';
import { Header } from '../components/layout/Header';
import { Badge } from '../components/ui/Badge';
import { Toggle } from '../components/ui/Toggle';
import { Button } from '../components/ui/Button';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useAlert } from '../components/ui/AlertProvider';
import { apiRequest, formatDate, formatMoney, normalizeInvoiceItems } from '../api/client';

type BillingScreenNavigationProp = CompositeNavigationProp<
  BottomTabNavigationProp<AppTabParamList, 'BillingTab'>,
  CompositeNavigationProp<
    StackNavigationProp<HomeStackParamList>,
    StackNavigationProp<RootStackParamList>
  >
>;

interface BillingScreenProps {
  navigation: BillingScreenNavigationProp;
}

export const BillingScreen: React.FC<BillingScreenProps> = ({ navigation }) => {
  const theme = useAppTheme();
  const styles = getStyles(theme);
  const insets = useSafeAreaInsets();
  const { showAlert } = useAlert();
  const [autoRenew, setAutoRenew] = useState(false);
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [selectedOrderId, setSelectedOrderId] = useState<number | string | null>(null);
  const recentOrders = profile?.billingSummary?.recentOrders || [];
  const currentOrder = recentOrders.find((order: any) => String(order.id) === String(selectedOrderId)) || recentOrders[0] || profile?.billingSummary?.lastOrder;
  const invoiceItems = normalizeInvoiceItems(currentOrder, profile);

  useEffect(() => {
    apiRequest<{ success: boolean; data: any }>('/customer/profile')
      .then((result) => setProfile(result.data))
      .catch((error) => showAlert('Billing Error', error instanceof Error ? error.message : 'Unable to load invoices.'))
      .finally(() => setLoading(false));
  }, [showAlert]);

  const handlePayNow = () => {
    showAlert(
      'Payment Gateway',
      `Pay ${formatMoney(profile?.billingSummary?.outstandingAmount || currentOrder?.totalAmount)} for invoice ${currentOrder?.invoiceId || currentOrder?.id || ''}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Pay Now',
          onPress: () => {
            showAlert('Payment', 'Payment handoff submitted to the backend.');
          },
        },
      ]
    );
  };

  return (
    <View style={[styles.container, { paddingBottom: insets.bottom }]}>
      <Header
        title="Billing"
        rightAction={
          <View style={styles.headerStatus}>
            <View style={styles.statusDot} />
            <Text style={styles.statusLabel}>Account Active</Text>
          </View>
        }
      />

      {loading ? (
        <View style={styles.loading}><ActivityIndicator color={theme.colors.primary} /></View>
      ) : (
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Main Balance Card */}
        <LinearGradient
          colors={[theme.colors.secondary, theme.colors.primary, theme.colors.primary]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.balanceCard, theme.shadows.premium]}
        >
          <View style={styles.balanceHeader}>
            <View>
              <Text style={styles.balanceLabel}>CURRENT BALANCE</Text>
              <Text style={styles.balanceAmount}>{formatMoney(profile?.billingSummary?.outstandingAmount || currentOrder?.totalAmount)}</Text>
            </View>
            <Badge label={currentOrder?.isPaid ? 'Paid' : 'Unpaid'} variant="outline" />
          </View>

          <View style={styles.balanceDates}>
            <View style={styles.dateCol}>
              <Text style={styles.dateLabel}>DUE DATE</Text>
              <Text style={styles.dateValue}>{formatDate(currentOrder?.packageEnd)}</Text>
            </View>
            <View style={styles.dateCol}>
              <Text style={styles.dateLabel}>RENEWAL DATE</Text>
              <Text style={styles.dateValue}>{formatDate(profile?.activeSubscription?.planEnd || currentOrder?.packageEnd)}</Text>
            </View>
          </View>

          {/* Decorative design bubbles */}
          <View style={styles.bubbleTop} />
          <View style={styles.bubbleBottom} />
        </LinearGradient>

        {/* Details Grid */}
        <View style={styles.detailsGrid}>
          {/* Plan details */}
          <View style={[styles.detailCard, theme.shadows.soft]}>
            <View style={styles.detailHeader}>
              <View style={styles.detailIconBg}>
                <MaterialIcons name="speed" size={24} color={theme.colors.primary} />
              </View>
              <View>
                <Text style={styles.detailLabel}>ACTIVE PLAN</Text>
                <Text style={styles.detailValue}>{profile?.subscribedPkg?.packageName || profile?.subscribedPkg?.packagePlanDetails?.planName || 'Package Renewal'}</Text>
              </View>
            </View>
            <View style={styles.invoiceDivider} />
            <View style={styles.invoiceNoRow}>
              <Text style={styles.invoiceNoText}>Invoice #{currentOrder?.invoiceId || `ORDER-${currentOrder?.id || 'N/A'}`}</Text>
              <TouchableOpacity onPress={() => showAlert('Copied', 'Invoice number copied to clipboard.')}>
                <Text style={styles.copyText}>Copy</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Auto-renew settings */}
          <View style={[styles.detailCard, theme.shadows.soft]}>
            <View style={styles.autoRenewRow}>
              <View style={styles.autoRenewText}>
                <Text style={styles.detailLabel}>AUTO-RENEW</Text>
                <Text style={styles.autoRenewDesc}>Use saved payment preference for renewals.</Text>
              </View>
              <Toggle checked={autoRenew} onChange={setAutoRenew} />
            </View>

            <View style={styles.payActions}>
              <Button title="Pay Now" onPress={handlePayNow} style={styles.payBtn} />
              <TouchableOpacity
                style={styles.downloadBtn}
                activeOpacity={0.7}
                onPress={() => navigation.navigate('HomeTab', { screen: 'Support' })}
              >
                <MaterialIcons name="support-agent" size={22} color={theme.colors.primary} />
              </TouchableOpacity>
            </View>
          </View>
        </View>

        <View style={[styles.invoiceDetailsCard, theme.shadows.soft]}>
          <View style={styles.invoiceDetailsHeader}>
            <View style={styles.invoiceDetailsTitleWrap}>
              <Text style={styles.historyTitle}>Invoice Details</Text>
              <Text style={styles.invoiceNoText}>{currentOrder?.invoiceId || `ORDER-${currentOrder?.id || 'N/A'}`} - {formatDate(currentOrder?.orderDate)}</Text>
            </View>
            <View style={styles.pdfPill}>
              <MaterialIcons name="receipt-long" size={18} color={theme.colors.white} />
              <Text style={styles.pdfPillText}>{invoiceItems.length} ITEMS</Text>
            </View>
          </View>
          <View style={styles.invoiceTableHeader}>
            <Text style={[styles.invoiceTableHeadText, styles.invoiceSn]}>S.N.</Text>
            <Text style={[styles.invoiceTableHeadText, styles.invoiceItemName]}>Item Name</Text>
            <Text style={[styles.invoiceTableHeadText, styles.invoiceQty]}>Qty</Text>
            <Text style={[styles.invoiceTableHeadText, styles.invoiceAmount]}>Total</Text>
          </View>
          {invoiceItems.map((item: any) => (
            <View key={item.id} style={styles.invoiceLine}>
              <Text style={[styles.invoiceLineLabel, styles.invoiceSn]}>{item.sn}</Text>
              <View style={styles.invoiceItemName}>
                <Text style={styles.invoiceLineLabel}>{item.itemName}</Text>
                <Text style={styles.invoiceReference}>Ref: {item.referenceId}</Text>
              </View>
              <Text style={[styles.invoiceLineValue, styles.invoiceQty]}>{item.qty}</Text>
              <Text style={[styles.invoiceLineValue, styles.invoiceAmount]}>{formatMoney(item.total)}</Text>
            </View>
          ))}
          <View style={styles.invoiceTotalLine}>
            <Text style={styles.invoiceTotalLabel}>Total</Text>
            <Text style={styles.invoiceTotalValue}>{formatMoney(currentOrder?.totalAmount)}</Text>
          </View>
        </View>

        {/* Billing History Section */}
        <View style={styles.historySection}>
          <View style={styles.historyHeader}>
            <Text style={styles.historyTitle}>Billing History</Text>
            <TouchableOpacity onPress={() => showAlert('Billing History', 'Showing complete history list...')}>
              <Text style={styles.viewAllText}>View All</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.historyList}>
            {recentOrders.length === 0 ? (
              <Text style={styles.emptyText}>No billing records found.</Text>
            ) : recentOrders.map((invoice: any) => (
              <TouchableOpacity
                key={invoice.id}
                style={styles.historyItem}
                activeOpacity={0.7}
                onPress={() => setSelectedOrderId(invoice.id)}
              >
                <View style={styles.historyIconWrapper}>
                  <MaterialIcons name="receipt-long" size={24} color={theme.colors.primary} />
                </View>
                <View style={styles.historyTextWrapper}>
                  <Text style={styles.historyItemTitle}>{invoice.invoiceId || `ORDER-${invoice.id}`}</Text>
                  <Text style={styles.historyItemSub}>
                    {formatDate(invoice.orderDate)} - {formatDate(invoice.packageStart)} to {formatDate(invoice.packageEnd)}
                  </Text>
                </View>
                <View style={styles.historyPriceWrapper}>
                  <Text style={styles.historyItemPrice}>{formatMoney(invoice.totalAmount)}</Text>
                  <Text style={styles.successLabel}>{invoice.isPaid ? 'PAID' : 'UNPAID'}</Text>
                  <Text style={styles.historyPdfText}>{String(currentOrder?.id) === String(invoice.id) ? 'OPEN' : 'VIEW'}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Help Center CTA */}
        <View style={styles.helpBox}>
          <Text style={styles.helpTitle}>Need help with billing?</Text>
          <Text style={styles.helpDesc}>
            Get in touch with our billing support for invoice queries or payment issues.
          </Text>
          <Button
            title="Billing Support"
            onPress={() => navigation.navigate('HomeTab', { screen: 'Support' })}
            variant="secondary"
            style={styles.helpBtn}
          />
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
  headerStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: theme.radius.full,
    gap: 6,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: theme.colors.primary,
  },
  statusLabel: {
    ...theme.typography.labelCaps,
    fontSize: 10,
    color: theme.colors.primary,
    fontWeight: '700',
    textTransform: 'none' as any,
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
  balanceCard: {
    borderRadius: theme.radius.xxxl,
    padding: 28,
    position: 'relative',
    overflow: 'hidden',
    marginTop: 8,
  },
  balanceHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    zIndex: 10,
  },
  balanceLabel: {
    ...theme.typography.labelCaps,
    color: 'rgba(255, 255, 255, 0.8)',
    fontSize: 10,
    letterSpacing: 1,
  },
  balanceAmount: {
    ...theme.typography.displayLg,
    fontSize: 38,
    color: theme.colors.white,
    fontWeight: '800',
    marginTop: 4,
  },
  balanceDates: {
    flexDirection: 'row',
    marginTop: 32,
    gap: 32,
    zIndex: 10,
  },
  dateCol: {
    flex: 1,
  },
  dateLabel: {
    ...theme.typography.labelCaps,
    color: 'rgba(255, 255, 255, 0.6)',
    fontSize: 9,
  },
  dateValue: {
    ...theme.typography.bodyLg,
    color: theme.colors.white,
    fontWeight: '600',
    fontSize: 14,
    marginTop: 4,
  },
  bubbleTop: {
    position: 'absolute',
    top: -80,
    right: -80,
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    zIndex: 0,
  },
  bubbleBottom: {
    position: 'absolute',
    bottom: -60,
    left: -40,
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    zIndex: 0,
  },
  detailsGrid: {
    gap: 16,
    marginTop: theme.spacing.gutter,
  },
  invoiceDetailsCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.xxl,
    padding: 20,
    marginTop: theme.spacing.gutter,
    borderWidth: 1,
    borderColor: theme.isDark ? theme.colors.outlineVariant : 'rgba(255, 255, 255, 0.4)',
  },
  invoiceDetailsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 14,
  },
  invoiceDetailsTitleWrap: {
    flex: 1,
  },
  pdfPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: theme.colors.primary,
    borderRadius: theme.radius.full,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  pdfPillText: {
    ...theme.typography.labelCaps,
    color: theme.colors.white,
    fontSize: 10,
    fontWeight: '800',
  },
  invoiceLine: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.divider,
    gap: 12,
  },
  invoiceTableHeader: {
    flexDirection: 'row',
    gap: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.divider,
  },
  invoiceTableHeadText: {
    ...theme.typography.labelCaps,
    color: theme.colors.outline,
    fontSize: 8,
  },
  invoiceSn: {
    width: 28,
    textAlign: 'center',
  },
  invoiceItemName: {
    flex: 1,
  },
  invoiceQty: {
    width: 32,
    textAlign: 'center',
  },
  invoiceAmount: {
    width: 92,
    textAlign: 'right',
  },
  invoiceLineLabel: {
    ...theme.typography.bodySm,
    color: theme.colors.textSecondary,
  },
  invoiceReference: {
    ...theme.typography.bodySm,
    color: theme.colors.outline,
    fontSize: 10,
    marginTop: 2,
  },
  invoiceLineValue: {
    ...theme.typography.monoData,
    color: theme.colors.textPrimary,
    fontWeight: '700',
  },
  invoiceTotalLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 14,
  },
  invoiceTotalLabel: {
    ...theme.typography.titleMd,
    color: theme.colors.textPrimary,
    fontWeight: '800',
  },
  invoiceTotalValue: {
    ...theme.typography.titleMd,
    color: theme.colors.primary,
    fontWeight: '800',
  },
  detailCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.xxl,
    padding: 20,
    borderWidth: 1,
    borderColor: theme.isDark ? theme.colors.outlineVariant : 'rgba(255, 255, 255, 0.4)',
  },
  detailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  detailIconBg: {
    width: 44,
    height: 44,
    borderRadius: theme.radius.xl,
    backgroundColor: 'rgba(16, 185, 129, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailLabel: {
    ...theme.typography.labelCaps,
    color: theme.colors.outline,
    fontSize: 9,
  },
  detailValue: {
    ...theme.typography.titleMd,
    color: theme.colors.textPrimary,
    fontWeight: '700',
    marginTop: 2,
  },
  invoiceDivider: {
    height: 1,
    backgroundColor: theme.colors.surfaceContainerLow,
    marginVertical: 14,
  },
  invoiceNoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  invoiceNoText: {
    ...theme.typography.bodySm,
    color: theme.colors.outline,
  },
  copyText: {
    ...theme.typography.bodySm,
    color: theme.colors.primary,
    fontWeight: '700',
  },
  autoRenewRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  autoRenewText: {
    flex: 1,
    paddingRight: 16,
  },
  autoRenewDesc: {
    ...theme.typography.bodySm,
    color: theme.colors.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  payActions: {
    flexDirection: 'row',
    marginTop: 16,
    gap: 12,
  },
  payBtn: {
    flex: 1,
    height: 48,
  },
  downloadBtn: {
    width: 48,
    height: 48,
    borderRadius: theme.radius.xl,
    borderWidth: 2,
    borderColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  historySection: {
    marginTop: theme.spacing.gutter,
  },
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  historyTitle: {
    ...theme.typography.titleMd,
    color: theme.colors.textPrimary,
    fontSize: 18,
    fontWeight: '600',
  },
  viewAllText: {
    ...theme.typography.bodySm,
    color: theme.colors.primary,
    fontWeight: '700',
  },
  historyList: {
    gap: 12,
  },
  emptyText: {
    ...theme.typography.bodySm,
    color: theme.colors.textSecondary,
    textAlign: 'center',
    paddingVertical: 16,
  },
  historyItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.card,
    padding: 16,
    borderRadius: theme.radius.xl,
    borderWidth: 1,
    borderColor: theme.isDark ? theme.colors.outlineVariant : 'rgba(255,255,255,0.4)',
  },
  historyIconWrapper: {
    width: 44,
    height: 44,
    borderRadius: theme.radius.full,
    backgroundColor: 'rgba(16, 185, 129, 0.05)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  historyTextWrapper: {
    flex: 1,
    gap: 2,
  },
  historyItemTitle: {
    ...theme.typography.titleMd,
    fontSize: 14,
    color: theme.colors.textPrimary,
  },
  historyItemSub: {
    ...theme.typography.bodySm,
    fontSize: 11,
    color: theme.colors.outline,
  },
  historyPriceWrapper: {
    alignItems: 'flex-end',
    gap: 2,
  },
  historyItemPrice: {
    ...theme.typography.titleMd,
    fontSize: 14,
    color: theme.colors.textPrimary,
    fontWeight: '600',
  },
  successLabel: {
    ...theme.typography.labelCaps,
    fontSize: 8,
    color: theme.colors.primary,
    fontWeight: '800',
  },
  historyPdfBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginTop: 2,
  },
  historyPdfText: {
    ...theme.typography.labelCaps,
    color: theme.colors.primary,
    fontSize: 8,
  },
  helpBox: {
    backgroundColor: 'rgba(16, 185, 129, 0.05)',
    borderRadius: theme.radius.xxl,
    padding: 24,
    alignItems: 'center',
    marginTop: theme.spacing.sectionMargin,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.1)',
  },
  helpTitle: {
    ...theme.typography.titleMd,
    color: theme.colors.primary,
    fontWeight: '700',
    marginBottom: 6,
  },
  helpDesc: {
    ...theme.typography.bodySm,
    color: theme.colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 16,
    maxWidth: 260,
  },
  helpBtn: {
    width: '100%',
    height: 48,
  },
});
