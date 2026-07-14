import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, StyleSheet, Text, TextInput, View, ScrollView, TouchableOpacity } from 'react-native';
import { StackNavigationProp } from '@react-navigation/stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HomeStackParamList } from '../navigation/types';
import { theme } from '../theme/theme';
import { Header } from '../components/layout/Header';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { MaterialIcons } from '@expo/vector-icons';
import { useAlert } from '../components/ui/AlertProvider';
import { apiRequest, getIspName } from '../api/client';

interface SupportScreenProps {
  navigation: StackNavigationProp<HomeStackParamList, 'Support'>;
}

export const SupportScreen: React.FC<SupportScreenProps> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const { showAlert } = useAlert();
  const [tickets, setTickets] = useState<any[]>([]);
  const [ispName, setIspName] = useState('ISP');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('General Support');
  const [message, setMessage] = useState('');

  const loadTickets = async () => {
    setLoading(true);
    try {
      const result = await apiRequest<{ success: boolean; data: any }>('/customer/profile');
      setTickets(result.data?.tickets || []);
      setIspName(getIspName(result.data));
    } catch (error) {
      showAlert('Tickets Error', error instanceof Error ? error.message : 'Unable to load tickets.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTickets();
  }, []);

  const handleCreateTicket = () => {
    setSelectedCategory('General Support');
    setMessage('');
    setComposerOpen(true);
  };

  const handleCategoryPress = (category: string) => {
    setSelectedCategory(category);
    setMessage('');
    setComposerOpen(true);
  };

  const submitTicket = async () => {
    if (!message.trim()) {
      showAlert('Message Required', 'Please write a short message for this ticket.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await apiRequest<any>('/customer/profile/tickets', {
        method: 'POST',
        body: JSON.stringify({
          title: selectedCategory,
          category: selectedCategory.toLowerCase().replace(/\s+/g, '_'),
          priority: 'MEDIUM',
          description: message.trim(),
        }),
      });
      setComposerOpen(false);
      showAlert('Ticket Created', `Your ticket ${created.ticketNumber || ''} was created successfully.`);
      await loadTickets();
    } catch (error) {
      showAlert('Create Failed', error instanceof Error ? error.message : 'Unable to create ticket.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTicketPress = (ticketId: string) => {
    navigation.navigate('TicketDetails', { ticketId });
  };

  return (
    <View style={[styles.container, { paddingBottom: insets.bottom }]}>
      <Header title="Help Center" showBack={true} onBackPress={() => navigation.goBack()} />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Banner Logo Title */}
        <View style={styles.introHeader}>
          <Text style={styles.branding}>{ispName}</Text>
          <Text style={styles.subtitle}>How can we help you today?</Text>
        </View>

        {/* Create Ticket Button */}
        <Button
          title="Create Support Ticket"
          onPress={handleCreateTicket}
          icon={<MaterialIcons name="add-circle-outline" size={20} color={theme.colors.white} />}
          style={styles.createBtn}
        />

        {/* Categories Grid */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Troubleshooting Categories</Text>
          <View style={styles.grid}>
            {[
              { label: 'Internet Down', icon: 'wifi-off' },
              { label: 'Slow Speed', icon: 'speed' },
              { label: 'Billing Issue', icon: 'payments' },
              { label: 'Router Issue', icon: 'router' },
              { label: 'WiFi Issue', icon: 'wifi' },
              { label: 'Installation', icon: 'settings-input-component' },
            ].map((cat, idx) => (
              <TouchableOpacity
                key={idx}
                style={[styles.categoryCard, theme.shadows.soft]}
                activeOpacity={0.7}
                onPress={() => handleCategoryPress(cat.label)}
              >
                <View style={styles.categoryIconBg}>
                  <MaterialIcons name={cat.icon as any} size={24} color={theme.colors.primary} />
                </View>
                <Text style={styles.categoryLabel}>{cat.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Active Support Tickets Timeline */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Active Tickets</Text>
          <View style={styles.ticketsList}>
            {loading ? (
              <ActivityIndicator color={theme.colors.primary} />
            ) : tickets.length === 0 ? (
              <Text style={styles.emptyText}>No support tickets yet.</Text>
            ) : tickets.map((ticket) => (
              <TouchableOpacity
                key={ticket.id}
                style={[styles.ticketCard, theme.shadows.soft]}
                activeOpacity={0.8}
                onPress={() => handleTicketPress(ticket.id)}
              >
                <View style={styles.ticketContent}>
                  <View style={styles.ticketHeaderRow}>
                    <Text style={styles.ticketNo}>{ticket.ticketNumber || `#${ticket.id}`}</Text>
                    <Badge
                      label={ticket.status || 'OPEN'}
                      variant={
                        ticket.status === 'Resolved'
                          ? 'success'
                          : ticket.status === 'Pending' || ticket.status === 'OPEN'
                            ? 'warning'
                            : 'info'
                      }
                    />
                  </View>
                  <Text style={styles.ticketTitle}>{ticket.title}</Text>
                  <Text style={styles.ticketTime}>Updated {ticket.updatedAt ? new Date(ticket.updatedAt).toLocaleString() : 'recently'}</Text>
                </View>
                <MaterialIcons name="chevron-right" size={24} color={theme.colors.outline} />
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </ScrollView>

      <Modal transparent visible={composerOpen} animationType="fade" onRequestClose={() => setComposerOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, theme.shadows.premium]}>
            <Text style={styles.modalTitle}>{selectedCategory}</Text>
            <Text style={styles.modalSubtitle}>Write your issue details and create a support ticket.</Text>
            <TextInput
              style={styles.messageInput}
              placeholder="Describe what is happening..."
              placeholderTextColor={theme.colors.outlineVariant}
              value={message}
              onChangeText={setMessage}
              multiline
            />
            <View style={styles.modalActions}>
              <Button title="Cancel" variant="secondary" onPress={() => setComposerOpen(false)} style={styles.modalButton} />
              <Button title="Create Ticket" onPress={submitTicket} loading={submitting} style={styles.modalButton} />
            </View>
          </View>
        </View>
      </Modal>

      {/* Floating Chat Support Action Button */}
      <TouchableOpacity
        style={[styles.fabBtn, theme.shadows.premium]}
        activeOpacity={0.8}
        onPress={() => navigation.navigate('Chat')}
      >
        <MaterialIcons name="support-agent" size={28} color={theme.colors.white} />
      </TouchableOpacity>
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
    paddingBottom: 140, // Leave space for FAB and tab bar
  },
  introHeader: {
    alignItems: 'center',
    marginVertical: 16,
  },
  branding: {
    ...theme.typography.displayLg,
    fontSize: 28,
    color: theme.colors.primary,
    fontWeight: '800',
  },
  subtitle: {
    ...theme.typography.bodySm,
    color: theme.colors.textSecondary,
    marginTop: 4,
  },
  createBtn: {
    marginVertical: 12,
  },
  section: {
    marginTop: theme.spacing.gutter,
  },
  sectionTitle: {
    ...theme.typography.titleMd,
    color: theme.colors.textPrimary,
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 12,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  categoryCard: {
    width: '47.5%',
    backgroundColor: theme.colors.white,
    padding: 16,
    borderRadius: theme.radius.xxl,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.4)',
  },
  categoryIconBg: {
    width: 44,
    height: 44,
    borderRadius: theme.radius.xl,
    backgroundColor: 'rgba(16, 185, 129, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryLabel: {
    ...theme.typography.labelCaps,
    fontSize: 11,
    textTransform: 'none' as any,
    color: theme.colors.textPrimary,
    fontWeight: '700',
    textAlign: 'center',
  },
  ticketsList: {
    gap: 12,
  },
  emptyText: {
    ...theme.typography.bodySm,
    color: theme.colors.textSecondary,
    textAlign: 'center',
    paddingVertical: 20,
  },
  ticketCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.white,
    borderRadius: theme.radius.xxl,
    padding: 16,
    borderLeftWidth: 4,
    borderLeftColor: theme.colors.primary,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.4)',
  },
  ticketContent: {
    flex: 1,
    gap: 4,
  },
  ticketHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  ticketNo: {
    ...theme.typography.monoData,
    fontSize: 12,
    color: theme.colors.outline,
  },
  ticketTitle: {
    ...theme.typography.bodyLg,
    fontSize: 14,
    fontWeight: '600',
    color: theme.colors.textPrimary,
  },
  ticketTime: {
    ...theme.typography.bodySm,
    fontSize: 11,
    color: theme.colors.textSecondary,
  },
  fabBtn: {
    position: 'absolute',
    bottom: 24,
    right: 24,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 99,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.42)',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: {
    backgroundColor: theme.colors.white,
    borderRadius: theme.radius.xxl,
    padding: 20,
  },
  modalTitle: {
    ...theme.typography.titleMd,
    color: theme.colors.textPrimary,
    fontWeight: '800',
    fontSize: 18,
  },
  modalSubtitle: {
    ...theme.typography.bodySm,
    color: theme.colors.textSecondary,
    marginTop: 6,
    marginBottom: 14,
  },
  messageInput: {
    minHeight: 120,
    borderRadius: theme.radius.xl,
    backgroundColor: theme.colors.background,
    padding: 14,
    textAlignVertical: 'top',
    color: theme.colors.textPrimary,
    ...theme.typography.bodySm,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  modalButton: {
    flex: 1,
  },
});
