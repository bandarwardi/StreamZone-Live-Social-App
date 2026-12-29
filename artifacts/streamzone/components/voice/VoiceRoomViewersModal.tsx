import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  Pressable,
  ScrollView,
  Image,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import colors, { ThemeColors } from '@/constants/colors';
import { socketService } from '@/services/socketService';

interface Props {
  visible: boolean;
  onClose: () => void;
  seatIndex: number;
  roomId: string;
  onInvite: (user: any, seatIndex: number) => void;
  palette?: ThemeColors;
}

export const VoiceRoomViewersModal: React.FC<Props> = ({
  visible,
  onClose,
  seatIndex,
  roomId,
  onInvite,
  palette = colors.dark,
}) => {
  const [viewers, setViewers] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [invitedUserIds, setInvitedUserIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!visible) return;
    setIsLoading(true);
    socketService
      .getVoiceRoomViewers(roomId)
      .then((res) => {
        setViewers(res || []);
      })
      .catch(() => setViewers([]))
      .finally(() => setIsLoading(false));
  }, [visible, roomId]);

  const handleInviteUser = (viewer: any) => {
    onInvite(viewer, seatIndex);
    setInvitedUserIds((prev) => new Set(prev).add(viewer.userId || viewer._id));
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={styles.modalContent} onPress={(e) => e.stopPropagation()}>
          {/* Header */}
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>Invite to Seat #{seatIndex}</Text>
              <Text style={styles.subtitle}>Choose an audience member to invite</Text>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color="#fff" />
            </Pressable>
          </View>

          {/* Body */}
          {isLoading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator color="#EC4899" size="large" />
            </View>
          ) : viewers.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Ionicons name="people-outline" size={40} color="rgba(255,255,255,0.4)" />
              <Text style={styles.emptyText}>No audience members in this room yet</Text>
            </View>
          ) : (
            <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
              {viewers.map((viewer) => {
                const uid = viewer.userId || viewer._id;
                const isInvited = invitedUserIds.has(uid);
                return (
                  <View key={uid} style={styles.viewerRow}>
                    <Image
                      source={{
                        uri:
                          viewer.avatarUrl ||
                          `https://ui-avatars.com/api/?name=${encodeURIComponent(viewer.displayName || viewer.username || 'User')}&background=EC4899&color=fff&bold=true`,
                      }}
                      style={styles.avatar}
                    />
                    <View style={styles.viewerInfo}>
                      <Text numberOfLines={1} style={styles.viewerName}>
                        {viewer.displayName || viewer.username || 'User'}
                      </Text>
                      <Text numberOfLines={1} style={styles.viewerUsername}>
                        @{viewer.username || 'user'}
                      </Text>
                    </View>
                    <Pressable
                      disabled={isInvited}
                      onPress={() => handleInviteUser(viewer)}
                      style={[styles.inviteBtn, isInvited && styles.invitedBtn]}
                    >
                      <Text style={[styles.inviteBtnText, isInvited && styles.invitedBtnText]}>
                        {isInvited ? 'Invited' : 'Invite'}
                      </Text>
                    </Pressable>
                  </View>
                );
              })}
            </ScrollView>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#1E1B2E',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '60%',
    padding: 16,
    borderTopWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  title: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  subtitle: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 12,
    marginTop: 2,
  },
  closeBtn: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 16,
    padding: 6,
  },
  loadingContainer: {
    height: 180,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyContainer: {
    height: 180,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },
  emptyText: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 13,
  },
  list: {
    maxHeight: 300,
  },
  viewerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#333',
  },
  viewerInfo: {
    flex: 1,
    marginLeft: 12,
  },
  viewerName: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  viewerUsername: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 11,
  },
  inviteBtn: {
    backgroundColor: '#EC4899',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  invitedBtn: {
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  inviteBtnText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  },
  invitedBtnText: {
    color: 'rgba(255,255,255,0.4)',
  },
});

export default VoiceRoomViewersModal;
