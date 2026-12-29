import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  Pressable,
  ScrollView,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import colors, { ThemeColors } from '@/constants/colors';
import { Avatar } from '../StreamZoneApp';

export interface SeatRequestItem {
  _id: string;
  user: {
    _id: string;
    displayName: string;
    username: string;
    avatarUrl?: string;
    currentLevel?: number;
  };
  seatIndex: number;
  createdAt: string;
}

interface Props {
  visible: boolean;
  onClose: () => void;
  requests: SeatRequestItem[];
  onAccept: (request: SeatRequestItem) => void;
  onReject: (request: SeatRequestItem) => void;
  palette?: ThemeColors;
}

export const VoiceRoomRequestsModal: React.FC<Props> = ({
  visible,
  onClose,
  requests,
  onAccept,
  onReject,
  palette = colors.dark,
}) => {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable
          style={[styles.modalSheet, { backgroundColor: '#1A1826' }]}
          onPress={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <Ionicons name="hand-right" size={20} color="#10B981" />
              <Text style={styles.title}>Seat Requests ({requests.length})</Text>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color="#fff" />
            </Pressable>
          </View>

          {/* List of requests */}
          <ScrollView contentContainerStyle={styles.listContent}>
            {requests.length === 0 ? (
              <View style={styles.emptyState}>
                <Ionicons name="people-outline" size={40} color={palette.mutedForeground} />
                <Text style={[styles.emptyText, { color: palette.mutedForeground }]}>
                  No pending seat requests
                </Text>
              </View>
            ) : (
              requests.map((item) => (
                <View key={item._id} style={styles.requestCard}>
                  <Avatar uri={item.user.avatarUrl} size={42} />
                  <View style={styles.userInfo}>
                    <Text numberOfLines={1} style={styles.displayName}>
                      {item.user.displayName || item.user.username}
                    </Text>
                    <Text style={styles.seatTarget}>
                      {item.seatIndex >= 0
                        ? `Requested Seat #${item.seatIndex}`
                        : 'Requested any seat'}
                    </Text>
                  </View>

                  <View style={styles.actionButtons}>
                    <Pressable
                      style={[styles.btn, styles.rejectBtn]}
                      onPress={() => onReject(item)}
                    >
                      <Ionicons name="close" size={16} color="#EF4444" />
                    </Pressable>

                    <Pressable
                      style={[styles.btn, styles.acceptBtn]}
                      onPress={() => onAccept(item)}
                    >
                      <Ionicons name="checkmark" size={16} color="#fff" />
                      <Text style={styles.acceptText}>Accept</Text>
                    </Pressable>
                  </View>
                </View>
              ))
            )}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '60%',
    paddingBottom: 28,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  closeBtn: {
    padding: 6,
  },
  listContent: {
    padding: 16,
    gap: 12,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    gap: 8,
  },
  emptyText: {
    fontSize: 13,
  },
  requestCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 14,
    padding: 10,
    gap: 10,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  userInfo: {
    flex: 1,
  },
  displayName: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  seatTarget: {
    color: '#10B981',
    fontSize: 11,
    marginTop: 2,
  },
  actionButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  btn: {
    borderRadius: 18,
    paddingVertical: 6,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rejectBtn: {
    backgroundColor: 'rgba(239,68,68,0.15)',
    paddingHorizontal: 8,
  },
  acceptBtn: {
    backgroundColor: '#10B981',
    gap: 4,
  },
  acceptText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  },
});

export default VoiceRoomRequestsModal;
