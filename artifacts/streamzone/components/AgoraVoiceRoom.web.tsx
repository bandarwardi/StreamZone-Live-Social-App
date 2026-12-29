import React, { forwardRef, useImperativeHandle } from 'react';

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
  (_props, ref) => {
    useImperativeHandle(ref, () => ({
      setRole: () => {},
      muteAudio: () => {},
      toggleMic: () => false,
    }));

    return null;
  },
);

export default AgoraVoiceRoom;
