import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  Pressable,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import colors, { ThemeColors } from '@/constants/colors';
import { SeatData } from './VoiceRoomSeat';

interface Props {
  visible: boolean;
  onClose: () => void;
  seat: SeatData | null;
  isHost: boolean;
  isCurrentUser: boolean;
  onMuteToggle: (seat: SeatData) => void;
  onKickSeat: (seat: SeatData) => void;
  onLockToggle: (seat: SeatData) => void;
  onOpenGift: (seat: SeatData) => void;
  onRequestSeat?: (seat: SeatData) => void;
  onInviteToSeat?: (seat: SeatData) => void;
  palette?: ThemeColors;
}

export const VoiceRoomControlsModal: React.FC<Props> = ({
  visible,
  onClose,
  seat,
  isHost,
  isCurrentUser,
  onMuteToggle,
  onKickSeat,
  onLockToggle,
  onOpenGift,
  onRequestSeat,
  onInviteToSeat,
  palette = colors.dark,
}) => {
  if (!seat) return null;

  const isOccupied = !!seat.userId;
  const isHostSeat = seat.index === 0;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable
          style={[styles.modalContent, { backgroundColor: '#1E1B2E', borderColor: palette.border }]}
          onPress={(e) => e.stopPropagation()}
        >
          {/* Seat Header */}
          <View style={styles.header}>
            {isOccupied ? (
              <Image
                source={{
                  uri:
                    seat.avatarUrl ||
                    `https://ui-avatars.com/api/?name=${encodeURIComponent(seat.displayName || seat.username || 'Seat')}&background=EC4899&color=fff&bold=true`,
                }}
                style={styles.avatar}
              />
            ) : (
              <View style={styles.emptyIconCircle}>
                <Ionicons
                  name={seat.isLocked ? 'lock-closed' : 'mic'}
                  size={24}
                  color={palette.mutedForeground}
                />
              </View>
            )}

            <View style={styles.headerInfo}>
              <Text style={styles.title}>
                {isHostSeat
                  ? '👑 Host'
                  : isOccupied
                  ? seat.displayName || seat.username || 'User'
                  : `Seat #${seat.index}`}
              </Text>
              <Text style={styles.subtext}>
                {isOccupied
                  ? seat.isMuted
                    ? 'Microphone: Muted'
                    : 'Microphone: Active'
                  : seat.isLocked
                  ? 'Seat is Locked'
                  : 'Empty Seat'}
              </Text>
            </View>

            <Pressable onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color="#fff" />
            </Pressable>
          </View>

          {/* Action Options */}
          <View style={styles.actionsList}>
            {/* If Occupied: Send Gift option (always available) */}
            {isOccupied && (
              <Pressable
                style={styles.actionBtn}
                onPress={() => {
                  onClose();
                  onOpenGift(seat);
                }}
              >
                <View style={[styles.iconCircle, { backgroundColor: 'rgba(236,72,153,0.2)' }]}>
                  <Ionicons name="gift" size={18} color="#EC4899" />
                </View>
                <Text style={styles.actionLabel}>Send Gift</Text>
              </Pressable>
            )}

            {/* Empty seat: Non-host user can request to take this seat */}
            {!isOccupied && !seat.isLocked && !isHost && (
              <Pressable
                style={styles.actionBtn}
                onPress={() => {
                  onClose();
                  onRequestSeat?.(seat);
                }}
              >
                <View style={[styles.iconCircle, { backgroundColor: 'rgba(16,185,129,0.2)' }]}>
                  <Ionicons name="hand-right" size={18} color="#10B981" />
                </View>
                <Text style={styles.actionLabel}>Take / Request Seat</Text>
              </Pressable>
            )}

            {/* Host Controls for Occupied Seat (cannot kick/mute self on seat 0) */}
            {isHost && isOccupied && !isCurrentUser && (
              <>
                <Pressable
                  style={styles.actionBtn}
                  onPress={() => {
                    onClose();
                    onMuteToggle(seat);
                  }}
                >
                  <View style={[styles.iconCircle, { backgroundColor: 'rgba(234,179,8,0.2)' }]}>
                    <Ionicons
                      name={seat.isMuted ? 'mic' : 'mic-off'}
                      size={18}
                      color="#EAB308"
                    />
                  </View>
                  <Text style={styles.actionLabel}>
                    {seat.isMuted ? 'Unmute Mic' : 'Mute Mic'}
                  </Text>
                </Pressable>

                <Pressable
                  style={styles.actionBtn}
                  onPress={() => {
                    onClose();
                    onKickSeat(seat);
                  }}
                >
                  <View style={[styles.iconCircle, { backgroundColor: 'rgba(239,68,68,0.2)' }]}>
                    <Ionicons name="exit-outline" size={18} color="#EF4444" />
                  </View>
                  <Text style={[styles.actionLabel, { color: '#EF4444' }]}>
                    Kick from Seat
                  </Text>
                </Pressable>
              </>
            )}

            {/* Host Controls for Empty Seat (Invite Viewer) */}
            {isHost && !isOccupied && !isHostSeat && !seat.isLocked && (
              <Pressable
                style={styles.actionBtn}
                onPress={() => {
                  onClose();
                  onInviteToSeat?.(seat);
                }}
              >
                <View style={[styles.iconCircle, { backgroundColor: 'rgba(236,72,153,0.2)' }]}>
                  <Ionicons name="person-add" size={18} color="#EC4899" />
                </View>
                <Text style={styles.actionLabel}>Invite Viewer</Text>
              </Pressable>
            )}

            {/* Host Controls for Empty Seat (Lock/Unlock) */}
            {isHost && !isOccupied && !isHostSeat && (
              <Pressable
                style={styles.actionBtn}
                onPress={() => {
                  onClose();
                  onLockToggle(seat);
                }}
              >
                <View style={[styles.iconCircle, { backgroundColor: 'rgba(99,102,241,0.2)' }]}>
                  <Ionicons
                    name={seat.isLocked ? 'lock-open' : 'lock-closed'}
                    size={18}
                    color="#6366F1"
                  />
                </View>
                <Text style={styles.actionLabel}>
                  {seat.isLocked ? 'Unlock Seat' : 'Lock Seat'}
                </Text>
              </Pressable>
            )}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    marginRight: 12,
  },
  emptyIconCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: 'rgba(255,255,255,0.06)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  headerInfo: {
    flex: 1,
  },
  title: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '700',
  },
  subtext: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 12,
    marginTop: 2,
  },
  closeBtn: {
    padding: 4,
  },
  actionsList: {
    gap: 8,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.04)',
    gap: 12,
  },
  iconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionLabel: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
  },
});

export default VoiceRoomControlsModal;
