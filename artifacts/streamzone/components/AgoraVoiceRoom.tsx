import React, {
  useEffect,
  useRef,
  useState,
  forwardRef,
  useImperativeHandle,
} from 'react';
import { Platform, PermissionsAndroid } from 'react-native';
import createAgoraRtcEngine, {
  ClientRoleType,
  ChannelProfileType,
  IRtcEngine,
  AudioScenarioType,
} from 'react-native-agora';
import { getVoiceRoomAgoraToken } from '@/services/api';

const appId = process.env.EXPO_PUBLIC_AGORA_APP_ID || 'dummy_agora_app_id';

export interface AgoraVoiceRoomRef {
  setRole: (role: 'publisher' | 'subscriber') => void;
  muteAudio: (muted: boolean) => void;
  toggleMic: () => boolean;
}

interface Props {
  roomId: string;
  isHost?: boolean;
  isOnSeat?: boolean;
  onSpeakingUsersChange?: (speakingUids: number[]) => void;
  onJoinSuccess?: (uid: number) => void;
  onMuteStateChange?: (isMuted: boolean) => void;
}

export const AgoraVoiceRoom = forwardRef<AgoraVoiceRoomRef, Props>(
  (
    {
      roomId,
      isHost,
      isOnSeat,
      onSpeakingUsersChange,
      onJoinSuccess,
      onMuteStateChange,
    },
    ref,
  ) => {
    const engine = useRef<IRtcEngine | null>(null);
    const [joined, setJoined] = useState(false);
    const [isMicMuted, setIsMicMuted] = useState(false);
    const effectiveRole = isHost || isOnSeat ? 'publisher' : 'subscriber';

    useImperativeHandle(ref, () => ({
      setRole: (role: 'publisher' | 'subscriber') => {
        if (!engine.current) return;
        const agoraRole =
          role === 'publisher'
            ? ClientRoleType.ClientRoleBroadcaster
            : ClientRoleType.ClientRoleAudience;
        engine.current.setClientRole(agoraRole);
      },
      muteAudio: (muted: boolean) => {
        if (!engine.current) return;
        engine.current.muteLocalAudioStream(muted);
        setIsMicMuted(muted);
        onMuteStateChange?.(muted);
      },
      toggleMic: () => {
        if (!engine.current) return false;
        const newMuted = !isMicMuted;
        engine.current.muteLocalAudioStream(newMuted);
        setIsMicMuted(newMuted);
        onMuteStateChange?.(newMuted);
        return newMuted;
      },
    }));

    // Update role if isOnSeat or isHost changes
    useEffect(() => {
      if (!engine.current || !joined) return;
      const agoraRole =
        effectiveRole === 'publisher'
          ? ClientRoleType.ClientRoleBroadcaster
          : ClientRoleType.ClientRoleAudience;
      engine.current.setClientRole(agoraRole);
      if (effectiveRole === 'publisher') {
        engine.current.muteLocalAudioStream(isMicMuted);
      }
    }, [effectiveRole, joined]);

    useEffect(() => {
      let isMounted = true;

      const init = async () => {
        try {
          if (Platform.OS === 'android') {
            await PermissionsAndroid.request(
              PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
            );
          }

          engine.current = createAgoraRtcEngine();
          engine.current.initialize({
            appId,
            channelProfile: ChannelProfileType.ChannelProfileLiveBroadcasting,
            audioScenario: AudioScenarioType.AudioScenarioGameStreaming,
          });

          // Audio-only configuration
          engine.current.enableAudio();
          engine.current.disableVideo();

          // Enable voice volume indicator for talking animation (200ms interval)
          engine.current.enableAudioVolumeIndication(200, 3, true);

          engine.current.registerEventHandler({
            onJoinChannelSuccess: (_connection, elapsed) => {
              if (isMounted) {
                setJoined(true);
                onJoinSuccess?.(_connection.localUid ?? 0);
              }
            },
            onAudioVolumeIndication: (_connection, speakers) => {
              if (!isMounted) return;
              // Filter active speakers (volume > 5)
              const activeUids = speakers
                .filter((s) => (s.volume || 0) > 5)
                .map((s) => (s.uid === 0 ? _connection.localUid ?? 0 : s.uid ?? 0));
              onSpeakingUsersChange?.(activeUids);
            },
          });

          // Fetch token
          const data = await getVoiceRoomAgoraToken(roomId);
          if (!isMounted) return;

          const role =
            effectiveRole === 'publisher'
              ? ClientRoleType.ClientRoleBroadcaster
              : ClientRoleType.ClientRoleAudience;

          engine.current.setClientRole(role);
          engine.current.joinChannel(
            data.token,
            data.channelName,
            data.uid ?? 0,
            { clientRoleType: role },
          );
        } catch (err) {
          console.warn('[AgoraVoiceRoom] Init error:', err);
        }
      };

      init();

      return () => {
        isMounted = false;
        try {
          engine.current?.leaveChannel();
          engine.current?.release();
          engine.current = null;
        } catch (e) {
          console.warn('[AgoraVoiceRoom] Cleanup error:', e);
        }
      };
    }, [roomId]);

    return null; // Audio only — no visual rendering needed from Agora itself
  },
);

export default AgoraVoiceRoom;
