import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Image,
  Modal,
  Animated,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { IncomingPkInvite } from '@/store/useStreamStore';
import { Avatar } from './StreamZoneApp';

interface Props {
  invite: IncomingPkInvite | null;
  onAccept: () => void | Promise<void>;
  onDecline: () => void | Promise<void>;
  onExpire: () => void;
}

export function PKInviteDialog({ invite, onAccept, onDecline, onExpire }: Props) {
  const [countdown, setCountdown] = useState(30);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const expireRef = useRef(onExpire);

  useEffect(() => {
    expireRef.current = onExpire;
  }, [onExpire]);

  useEffect(() => {
    if (!invite) return;
    const expiresAt = invite.expiresAt ? new Date(invite.expiresAt).getTime() : Date.now() + 30_000;
    const serverOffset = invite.serverTime ? new Date(invite.serverTime).getTime() - Date.now() : 0;
    let handled = false;
    const updateCountdown = () => {
      const next = Math.max(0, Math.ceil((expiresAt - (Date.now() + serverOffset)) / 1000));
      setCountdown(next);
      if (next === 0 && !handled) {
        handled = true;
        expireRef.current();
      }
    };
    updateCountdown();
    const timer = setInterval(updateCountdown, 1000);
    return () => clearInterval(timer);
  }, [invite?.battleId, invite?.expiresAt, invite?.serverTime]);

  if (!invite) return null;

  const respond = async (action: () => void | Promise<void>) => {
    if (busyRef.current || countdown <= 0) return;
    busyRef.current = true; setBusy(true);
    try { await action(); } finally { busyRef.current = false; setBusy(false); }
  };

  const challenger = invite.fromUser || {};

  return (
    <Modal visible={!!invite} transparent animationType="fade" onRequestClose={() => void respond(onDecline)}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <LinearGradient
            colors={['#1e102d', '#2c123d']}
            style={styles.cardGradient}
          >
            {/* Top Flame Badge */}
            <View style={styles.badgeContainer}>
              <LinearGradient
                colors={['#f43f5e', '#a855f7']}
                style={styles.flameBadge}
              >
                <Ionicons name="flame" size={18} color="#fff" />
                <Text style={styles.flameText}>PK CHALLENGE</Text>
              </LinearGradient>
            </View>

            {/* Challenger Avatar */}
            <View style={styles.avatarWrapper}>
              <Avatar uri={challenger.avatarUrl} size={90} ring />
              <View style={styles.vsCircle}>
                <Text style={styles.vsCircleText}>VS</Text>
              </View>
            </View>

            {/* Challenger Name & Message */}
            <Text style={styles.challengerName} numberOfLines={1}>
              {challenger.displayName || challenger.username || 'Broadcaster'}
            </Text>
            <Text style={styles.challengePrompt}>
              challenged you to a PK battle!
            </Text>

            {/* Countdown timer */}
            <View style={styles.timerRow}>
              <Ionicons name="time-outline" size={16} color="#f59e0b" style={{ marginRight: 4 }} />
              <Text style={styles.timerText}>
                Expires in <Text style={{ color: '#f59e0b', fontWeight: '900' }}>{countdown}s</Text>
              </Text>
            </View>

            {/* Action Buttons */}
            <View style={styles.buttonRow}>
              <Pressable disabled={busy} onPress={() => void respond(onDecline)} style={styles.declineButton}>
                <Ionicons name="close-circle" size={18} color="#94a3b8" style={{ marginRight: 6 }} />
                <Text style={styles.declineText}>Decline</Text>
              </Pressable>

              <Pressable disabled={busy} onPress={() => void respond(onAccept)} style={styles.acceptButton}>
                <LinearGradient
                  colors={['#10b981', '#059669']}
                  style={styles.acceptGradient}
                >
                  <Ionicons name="checkmark-circle" size={18} color="#ffffff" style={{ marginRight: 6 }} />
                  <Text style={styles.acceptText}>{busy ? 'Please wait…' : 'Accept Battle'}</Text>
                </LinearGradient>
              </Pressable>
            </View>
          </LinearGradient>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    zIndex: 100,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'rgba(244, 63, 94, 0.4)',
    elevation: 10,
    shadowColor: '#f43f5e',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 10,
  },
  cardGradient: {
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 20,
    alignItems: 'center',
  },
  badgeContainer: {
    marginBottom: 16,
  },
  flameBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  flameText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '900',
    marginLeft: 4,
    letterSpacing: 1,
  },
  avatarWrapper: {
    position: 'relative',
    marginBottom: 12,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 3,
    borderColor: '#f43f5e',
  },
  vsCircle: {
    position: 'absolute',
    bottom: -4,
    right: -4,
    backgroundColor: '#f43f5e',
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  vsCircleText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '900',
    fontStyle: 'italic',
  },
  challengerName: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 4,
    textAlign: 'center',
  },
  challengePrompt: {
    color: '#cbd5e1',
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 12,
    paddingHorizontal: 12,
  },
  timerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.3)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    marginBottom: 20,
  },
  timerText: {
    color: '#cbd5e1',
    fontSize: 12,
    fontWeight: '600',
  },
  buttonRow: {
    flexDirection: 'row',
    width: '100%',
    justifyContent: 'space-between',
    gap: 12,
  },
  declineButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.1)',
    paddingVertical: 12,
    borderRadius: 16,
  },
  declineText: {
    color: '#cbd5e1',
    fontWeight: '700',
    fontSize: 14,
  },
  acceptButton: {
    flex: 1.3,
    borderRadius: 16,
    overflow: 'hidden',
  },
  acceptGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 8,
  },
  acceptText: {
    color: '#ffffff',
    fontWeight: '800',
    fontSize: 14,
  },
});
