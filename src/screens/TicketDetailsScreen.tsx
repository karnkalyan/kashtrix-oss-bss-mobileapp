import React, { useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { StackNavigationProp } from '@react-navigation/stack';
import { RouteProp } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { HomeStackParamList } from '../navigation/types';
import { theme } from '../theme/theme';
import { Header } from '../components/layout/Header';
import { Badge } from '../components/ui/Badge';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useAlert } from '../components/ui/AlertProvider';

type TicketDetailsScreenRouteProp = RouteProp<HomeStackParamList, 'TicketDetails'>;

interface TicketDetailsScreenProps {
  navigation: StackNavigationProp<HomeStackParamList>;
  route: TicketDetailsScreenRouteProp;
}

export const TicketDetailsScreen: React.FC<TicketDetailsScreenProps> = ({ navigation, route }) => {
  const insets = useSafeAreaInsets();
  const { ticketId } = route.params;
  const { user } = useAuth();
  const { showAlert } = useAlert();
  const [ticket, setTicket] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [chatInput, setChatInput] = useState('');

  const loadTicket = async () => {
    setLoading(true);
    try {
      const result = await apiRequest<any>(`/tickets/${ticketId}`);
      setTicket(result);
    } catch (error) {
      showAlert('Ticket Error', error instanceof Error ? error.message : 'Unable to load ticket.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTicket();
  }, [ticketId]);

  const handleSendMessage = async () => {
    if (!chatInput.trim()) return;
    setSending(true);
    try {
      const comment = await apiRequest<any>(`/tickets/${ticketId}/comments`, {
        method: 'POST',
        body: JSON.stringify({ content: chatInput.trim(), isInternal: false }),
      });
      setTicket((prev: any) => ({ ...prev, comments: [...(prev?.comments || []), comment], updatedAt: new Date().toISOString() }));
      setChatInput('');
    } catch (error) {
      showAlert('Reply Failed', error instanceof Error ? error.message : 'Unable to send reply.');
    } finally {
      setSending(false);
    }
  };

  const conversation = ticket ? [
    {
      id: 'description',
      userId: ticket.createdById,
      content: ticket.description,
      createdAt: ticket.createdAt,
      user: ticket.createdBy,
    },
    ...(ticket.comments || []),
  ] : [];

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Header title={`Ticket ${ticket?.ticketNumber || ticketId}`} showBack={true} onBackPress={() => navigation.goBack()} />

      {loading ? (
        <View style={styles.center}><ActivityIndicator color={theme.colors.primary} /></View>
      ) : !ticket ? (
        <View style={styles.center}><Text style={styles.emptyText}>Ticket not found.</Text></View>
      ) : (
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <View style={[styles.ticketHeaderCard, theme.shadows.soft]}>
            <View style={styles.titleRow}>
              <Text style={styles.titleText}>{ticket.title}</Text>
              <Badge label={ticket.status || 'OPEN'} variant={String(ticket.status).toUpperCase() === 'RESOLVED' ? 'success' : 'warning'} />
            </View>
            <Text style={styles.metaText}>
              Opened {ticket.createdAt ? new Date(ticket.createdAt).toLocaleString() : 'N/A'} - Updated {ticket.updatedAt ? new Date(ticket.updatedAt).toLocaleString() : 'N/A'}
            </Text>
            {!!ticket.description && <Text style={styles.descriptionText}>{ticket.description}</Text>}
          </View>

          <View style={[styles.sectionCard, theme.shadows.soft]}>
            <Text style={styles.sectionTitle}>Assigned Support</Text>
            <View style={styles.engineerContainer}>
              <View style={styles.engineerAvatarBg}>
                <MaterialIcons name="person" size={24} color={theme.colors.primary} />
              </View>
              <View style={styles.engineerInfo}>
                <Text style={styles.engineerName}>{ticket.assignedTo?.name || 'Support Team'}</Text>
                <Text style={styles.engineerRole}>{ticket.assignedTo ? 'Assigned specialist' : 'Awaiting assignment'}</Text>
              </View>
            </View>
          </View>

          <View style={styles.chatSection}>
            <Text style={styles.sectionTitle}>Conversation</Text>
            <View style={styles.chatContainer}>
              {conversation.map((msg: any) => {
                const isMine = msg.userId === user?.id || msg.id === 'description';
                return (
                  <View key={String(msg.id)} style={[styles.messageBubble, isMine ? styles.userBubble : styles.agentBubble]}>
                    <View style={styles.messageHeader}>
                      <Text style={styles.senderName}>{isMine ? 'You' : (msg.user?.name || 'Kisan Support')}</Text>
                      <Text style={styles.messageTime}>{msg.createdAt ? new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}</Text>
                    </View>
                    <Text style={[styles.messageText, isMine ? styles.userText : styles.agentText]}>{msg.content}</Text>
                  </View>
                );
              })}
            </View>
          </View>
        </ScrollView>
      )}

      <View style={[styles.inputBox, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <TextInput
          style={styles.chatTextInput}
          placeholder="Reply to this ticket..."
          placeholderTextColor={theme.colors.outlineVariant}
          value={chatInput}
          onChangeText={setChatInput}
          multiline
        />
        <TouchableOpacity style={[styles.sendBtn, sending && styles.disabled]} onPress={handleSendMessage} activeOpacity={0.8} disabled={sending}>
          {sending ? <ActivityIndicator color={theme.colors.white} size="small" /> : <MaterialIcons name="send" size={20} color={theme.colors.white} />}
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scrollContent: { paddingHorizontal: theme.spacing.containerPadding, paddingBottom: 180 },
  ticketHeaderCard: { backgroundColor: theme.colors.white, borderRadius: theme.radius.xxl, padding: 20, marginTop: 8, borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.4)' },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 },
  titleText: { ...theme.typography.titleMd, color: theme.colors.textPrimary, fontWeight: '700', flex: 1 },
  metaText: { ...theme.typography.bodySm, fontSize: 11, color: theme.colors.outline, marginTop: 8 },
  descriptionText: { ...theme.typography.bodySm, color: theme.colors.textSecondary, lineHeight: 20, marginTop: 14 },
  sectionCard: { backgroundColor: theme.colors.white, borderRadius: theme.radius.xxl, padding: 20, marginTop: theme.spacing.gutter, borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.4)' },
  sectionTitle: { ...theme.typography.titleMd, fontSize: 14, color: theme.colors.textPrimary, fontWeight: '700', marginBottom: 14 },
  engineerContainer: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  engineerAvatarBg: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(16, 185, 129, 0.05)', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(16, 185, 129, 0.15)' },
  engineerInfo: { flex: 1 },
  engineerName: { ...theme.typography.bodyLg, fontWeight: '600', color: theme.colors.textPrimary },
  engineerRole: { ...theme.typography.bodySm, color: theme.colors.textSecondary, fontSize: 12 },
  chatSection: { marginTop: theme.spacing.gutter },
  chatContainer: { gap: 12 },
  messageBubble: { borderRadius: theme.radius.xl, padding: 14, maxWidth: '85%', borderWidth: 1 },
  userBubble: { alignSelf: 'flex-end', backgroundColor: 'rgba(16, 185, 129, 0.05)', borderColor: 'rgba(16, 185, 129, 0.15)', borderBottomRightRadius: 2 },
  agentBubble: { alignSelf: 'flex-start', backgroundColor: theme.colors.white, borderColor: theme.colors.surfaceContainerLow, borderBottomLeftRadius: 2 },
  messageHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 4, gap: 12 },
  senderName: { ...theme.typography.labelCaps, fontSize: 8, color: theme.colors.outline, fontWeight: '700' },
  messageTime: { ...theme.typography.bodySm, fontSize: 9, color: theme.colors.outline },
  messageText: { ...theme.typography.bodySm, lineHeight: 18 },
  userText: { color: theme.colors.textPrimary },
  agentText: { color: theme.colors.textSecondary },
  inputBox: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: theme.colors.white, borderTopWidth: 1, borderTopColor: theme.colors.surfaceContainerLow, padding: 12, flexDirection: 'row', gap: 12, alignItems: 'center' },
  chatTextInput: { flex: 1, backgroundColor: theme.colors.background, borderRadius: theme.radius.xl, paddingHorizontal: 16, paddingVertical: 10, minHeight: 44, maxHeight: 100, ...theme.typography.bodySm, color: theme.colors.textPrimary },
  sendBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: theme.colors.primary, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.6 },
  emptyText: { ...theme.typography.bodySm, color: theme.colors.textSecondary },
});
