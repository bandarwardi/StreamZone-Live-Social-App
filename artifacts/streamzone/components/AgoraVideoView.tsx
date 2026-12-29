import React, { useEffect, useRef, useState, forwardRef, useImperativeHandle } from 'react';
import { View, StyleSheet, Platform, PermissionsAndroid, Text, Pressable, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import createAgoraRtcEngine, {
  ClientRoleType,
  ChannelProfileType,
  ConnectionStateType,
  IRtcEngine,
  IRtcEngineEx,
  RtcSurfaceView,
  RtcConnection,
} from 'react-native-agora';
import { getAgoraToken, reportVideoPkEvent, VideoPkClientEvent } from '@/services/api';
import { useStreamStore } from '@/store/useStreamStore';

const appId = process.env.EXPO_PUBLIC_AGORA_APP_ID || 'dummy_agora_app_id';

const sameConnection = (
  left?: RtcConnection | null,
  right?: RtcConnection | null,
) =>
  Boolean(
    left &&
      right &&
      left.channelId === right.channelId &&
      left.localUid === right.localUid,
  );

interface Props {
  broadcastId?: string;
  isBroadcaster?: boolean;
  channelName?: string;
  previewMode?: boolean;
  token?: string;
  uid?: number;
  role?: 'publisher' | 'subscriber';
  audioOnly?: boolean;
  // PK Battle Dual Video Props
  pkMode?: boolean;
  secondaryBroadcastId?: string;
  pkBattleId?: string;
  isHostA?: boolean;
  hostAName?: string;
  hostBName?: string;
  hostAAvatar?: string;
  hostBAvatar?: string;
}

export interface AgoraVideoViewRef {
  switchCamera: () => void;
  muteAudio: (muted: boolean) => void;
  toggleMic: () => void;
  toggleCamera: () => void;
  setBeautyEffect: (enabled: boolean, options: any) => void;
  setSpeakerphone: (enabled: boolean) => void;
  toggleSpeaker: () => boolean;
}

const AgoraVideoView = forwardRef<AgoraVideoViewRef, Props>(
  (
    {
      broadcastId,
      isBroadcaster,
      channelName,
      previewMode,
      token,
      uid,
      role,
      audioOnly,
      pkMode,
      secondaryBroadcastId,
      pkBattleId,
      isHostA = true,
      hostAName,
      hostBName,
      hostAAvatar,
      hostBAvatar,
    },
    ref,
  ) => {
    const engine = useRef<IRtcEngine | null>(null);
    const [joined, setJoined] = useState(false);
    const [remoteUid, setRemoteUid] = useState<number | null>(null);
    const [isSwapped, setIsSwapped] = useState(false);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [isMicMuted, setIsMicMuted] = useState(false);
    const [isCameraMuted, setIsCameraMuted] = useState(false);
    const [isSpeakerOn, setIsSpeakerOn] = useState(true);

    // PK Battle Dual-Stream State
    const primaryConnection = useRef<RtcConnection | null>(null);
    const secondaryConnection = useRef<RtcConnection | null>(null);
    const [secondaryRemoteUid, setSecondaryRemoteUid] = useState<number | null>(null);
    const [secondaryJoined, setSecondaryJoined] = useState(false);
    const [secondaryError, setSecondaryError] = useState(false);
    const [secondaryRetry, setSecondaryRetry] = useState(0);
    const secondaryBroadcastIdRef = useRef(secondaryBroadcastId);
    const pkBattleIdRef = useRef(pkBattleId);
    pkBattleIdRef.current = pkBattleId;
    const reportPk = (event: VideoPkClientEvent, battleId: string | null | undefined = pkBattleIdRef.current) => {
      if (battleId && battleId === pkBattleIdRef.current) reportVideoPkEvent(battleId, event);
    };
    const secondaryRequestId = useRef(0);
    const tokenRenewalRequestIds = useRef({ primary: 0, secondary: 0 });
    secondaryBroadcastIdRef.current = secondaryBroadcastId;

    const beautyOptions = useStreamStore((state) => state.beautyOptions);
    const effectiveIsBroadcaster = isBroadcaster || role === 'publisher';

    // Primary Channel Connection
    useEffect(() => {
      let isMounted = true;
      let activeEngine: IRtcEngine | null = null;
      setJoined(false);
      setRemoteUid(null);
      setSecondaryRemoteUid(null);
      setSecondaryJoined(false);
      setErrorMsg(null);

      const init = async () => {
        try {
          if (Platform.OS === 'android') {
            const permissions: Array<(typeof PermissionsAndroid.PERMISSIONS)[keyof typeof PermissionsAndroid.PERMISSIONS]> = [PermissionsAndroid.PERMISSIONS.RECORD_AUDIO];
            if (!audioOnly) {
              permissions.push(PermissionsAndroid.PERMISSIONS.CAMERA);
            }
            await PermissionsAndroid.requestMultiple(permissions);
          }
          if (!isMounted) return;

          const rtcEngine = createAgoraRtcEngine();
          activeEngine = rtcEngine;
          engine.current = rtcEngine;
          rtcEngine.initialize({ appId });

          if (!audioOnly && beautyOptions.enabled) {
            activeEngine.setBeautyEffectOptions(true, {
              lighteningContrastLevel: 1,
              lighteningLevel: beautyOptions.values['Whiten'] || 0.7,
              smoothnessLevel: beautyOptions.values['Smooth Skin'] || 0.5,
              rednessLevel: beautyOptions.values['Rosy'] || 0.1,
              sharpnessLevel: beautyOptions.values['Sharpness'] || 0.1,
            });
          }

          if (previewMode && !audioOnly) {
            activeEngine.enableVideo();
            activeEngine.startPreview();
            if (isMounted) setJoined(true);
            return;
          }

          let tokenToUse = token;
          let uidToUse = uid ?? 0;
          let channelToUse = channelName;

          if (!tokenToUse) {
            if (!broadcastId || !channelName) return;
            const data = await getAgoraToken(broadcastId);
            if (!isMounted || engine.current !== activeEngine) return;
            tokenToUse = data.token;
            uidToUse = data.uid ?? 0;
            channelToUse = data.channelName || channelName;
          }

          if (!tokenToUse || !channelToUse) return;

          const connection: RtcConnection = {
            channelId: channelToUse,
            localUid: uidToUse,
          };
          primaryConnection.current = connection;

          const renewConnectionToken = async (eventConnection: RtcConnection) => {
            const isPrimary = sameConnection(eventConnection, primaryConnection.current);
            const isSecondary = sameConnection(eventConnection, secondaryConnection.current);
            if (!broadcastId || (!isPrimary && !isSecondary)) return;

            const connectionToRenew = isPrimary
              ? primaryConnection.current
              : secondaryConnection.current;
            const renewalBroadcastId = isPrimary
              ? broadcastId
              : secondaryBroadcastIdRef.current;
            if (!connectionToRenew || !renewalBroadcastId) return;

            const renewalKind = isPrimary ? 'primary' : 'secondary';
            const renewalBattleId = pkBattleIdRef.current ?? null;
            const requestId = ++tokenRenewalRequestIds.current[renewalKind];
            try {
              const data = await getAgoraToken(renewalBroadcastId);
              if (
                !isMounted ||
                engine.current !== rtcEngine ||
                requestId !== tokenRenewalRequestIds.current[renewalKind] ||
                !sameConnection(connectionToRenew, isPrimary
                  ? primaryConnection.current
                  : secondaryConnection.current)
              ) {
                return;
              }
              if (!data?.token || data.channelName !== connectionToRenew.channelId ||
                  Number(data.uid) !== connectionToRenew.localUid) {
                throw new Error('Invalid channel token response');
              }

              const result = isPrimary && !secondaryConnection.current
                ? rtcEngine.renewToken(data.token)
                : (rtcEngine as IRtcEngineEx).updateChannelMediaOptionsEx(
                    { token: data.token },
                    connectionToRenew,
                  );
              if (result < 0) {
                throw new Error(`Agora token update failed (${result})`);
              }
              reportPk(isPrimary ? 'primary_token_renewed' : 'secondary_token_renewed', renewalBattleId);
            } catch (error) {
              if (isMounted && requestId === tokenRenewalRequestIds.current[renewalKind]) {
                reportPk(isPrimary ? 'primary_token_renew_failed' : 'secondary_token_renew_failed', renewalBattleId);
              }
            }
          };

          activeEngine.registerEventHandler({
            onJoinChannelSuccess: (eventConnection) => {
              if (!isMounted) return;
              if (sameConnection(eventConnection, primaryConnection.current)) {
                setJoined(true);
              } else if (sameConnection(eventConnection, secondaryConnection.current)) {
                setSecondaryJoined(true);
                reportPk('secondary_connected');
              }
            },
            onRejoinChannelSuccess: (eventConnection) => {
              if (!isMounted) return;
              if (sameConnection(eventConnection, primaryConnection.current)) {
                setJoined(true);
              } else if (sameConnection(eventConnection, secondaryConnection.current)) {
                setSecondaryJoined(true);
              }
            },
            onConnectionStateChanged: (eventConnection, state) => {
              if (!isMounted) return;
              if (sameConnection(eventConnection, primaryConnection.current)) {
                if (state === ConnectionStateType.ConnectionStateConnected) setJoined(true);
                if (state === ConnectionStateType.ConnectionStateFailed) {
                  setJoined(false);
                  setErrorMsg('Failed to connect to the live stream');
                }
              } else if (sameConnection(eventConnection, secondaryConnection.current)) {
                if (state === ConnectionStateType.ConnectionStateConnected) setSecondaryJoined(true);
                if (state === ConnectionStateType.ConnectionStateFailed) {
                  setSecondaryJoined(false);
                  reportPk('secondary_join_failed');
                  setSecondaryRemoteUid(null);
                  setSecondaryError(true);
                } else if (
                  state === ConnectionStateType.ConnectionStateDisconnected ||
                  state === ConnectionStateType.ConnectionStateConnecting ||
                  state === ConnectionStateType.ConnectionStateReconnecting
                ) {
                  setSecondaryJoined(false);
                  setSecondaryRemoteUid(null);
                }
              }
            },
            onTokenPrivilegeWillExpire: (eventConnection) => {
              void renewConnectionToken(eventConnection);
            },
            onUserJoined: (eventConnection, joinedUid) => {
              if (!isMounted) return;
              if (sameConnection(eventConnection, secondaryConnection.current)) {
                setSecondaryError(false);
                setSecondaryRemoteUid(joinedUid);
              } else if (sameConnection(eventConnection, primaryConnection.current)) {
                setRemoteUid(joinedUid);
              }
            },
            onUserOffline: (eventConnection, offlineUid) => {
              if (!isMounted) return;
              if (sameConnection(eventConnection, secondaryConnection.current)) {
                setSecondaryRemoteUid((prev) => (prev === offlineUid ? null : prev));
              } else if (sameConnection(eventConnection, primaryConnection.current)) {
                setRemoteUid((prev) => (prev === offlineUid ? null : prev));
              }
            },
          });

          activeEngine.setChannelProfile(ChannelProfileType.ChannelProfileLiveBroadcasting);
          activeEngine.setClientRole(
            effectiveIsBroadcaster
              ? ClientRoleType.ClientRoleBroadcaster
              : ClientRoleType.ClientRoleAudience,
          );

          if (audioOnly) {
            activeEngine.disableVideo();
          } else {
            activeEngine.enableVideo();
          }
          activeEngine.enableAudio();
          activeEngine.setDefaultAudioRouteToSpeakerphone(true);
          activeEngine.setEnableSpeakerphone(true);

          if (effectiveIsBroadcaster && !audioOnly) {
            activeEngine.startPreview();
          }

          activeEngine.joinChannel(tokenToUse, channelToUse, uidToUse, {
            clientRoleType: effectiveIsBroadcaster
              ? ClientRoleType.ClientRoleBroadcaster
              : ClientRoleType.ClientRoleAudience,
          });
        } catch (e: any) {
          console.warn('Agora initialization failed');
          if (isMounted) setErrorMsg(e.message || 'Failed to initialize audio/video stream');
        }
      };

      init();

      return () => {
        isMounted = false;
        secondaryRequestId.current += 1;
        tokenRenewalRequestIds.current.primary += 1;
        tokenRenewalRequestIds.current.secondary += 1;
        if (activeEngine) {
          try {
            if (secondaryConnection.current) {
              (activeEngine as IRtcEngineEx).leaveChannelEx(secondaryConnection.current);
              secondaryConnection.current = null;
            }
          } catch (e) {}
          primaryConnection.current = null;
          activeEngine.leaveChannel();
          activeEngine.release();
          if (engine.current === activeEngine) engine.current = null;
        }
      };
    }, [broadcastId, isBroadcaster, channelName, previewMode, token, uid, role, audioOnly]);

    // Secondary Channel Management for PK Battles
    useEffect(() => {
      let isCancelled = false;
      const requestId = ++secondaryRequestId.current;
      setSecondaryError(false);
      const activeEngine = engine.current;

      if (!pkMode || !secondaryBroadcastId || !joined || !activeEngine) {
        if (secondaryConnection.current && activeEngine) {
          try {
            (activeEngine as IRtcEngineEx).leaveChannelEx(secondaryConnection.current);
          } catch (e) {}
          secondaryConnection.current = null;
        }
        setSecondaryJoined(false);
        setSecondaryRemoteUid(null);
        return;
      }

      setSecondaryJoined(false);
      setSecondaryRemoteUid(null);
      const connectSecondary = async () => {
        try {
          const data = await getAgoraToken(secondaryBroadcastId);
          if (
            isCancelled ||
            requestId !== secondaryRequestId.current ||
            engine.current !== activeEngine
          ) return;
          if (!data?.token || !data?.channelName) {
            setSecondaryError(true);
            reportPk('secondary_join_failed');
            return;
          }

          const conn: RtcConnection = {
            channelId: data.channelName,
            localUid: data.uid ?? 0,
          };
          secondaryConnection.current = conn;

          const result = (activeEngine as IRtcEngineEx).joinChannelEx(
            data.token,
            conn,
            {
              clientRoleType: ClientRoleType.ClientRoleAudience,
              autoSubscribeAudio: true,
              autoSubscribeVideo: true,
              publishMicrophoneTrack: false,
              publishCameraTrack: false,
            },
          );
          if (result < 0) {
            if (sameConnection(secondaryConnection.current, conn)) {
              secondaryConnection.current = null;
            }
            setSecondaryJoined(false);
            setSecondaryRemoteUid(null);
            setSecondaryError(true);
            reportPk('secondary_join_failed');
          }
        } catch (err) {
          if (!isCancelled && requestId === secondaryRequestId.current) {
            setSecondaryJoined(false);
            setSecondaryRemoteUid(null);
            setSecondaryError(true);
            reportPk('secondary_join_failed');
          }
        }
      };

      connectSecondary();

      return () => {
        isCancelled = true;
        if (requestId === secondaryRequestId.current) secondaryRequestId.current += 1;
        if (secondaryConnection.current && engine.current === activeEngine) {
          try {
            (activeEngine as IRtcEngineEx).leaveChannelEx(secondaryConnection.current);
          } catch (e) {}
          secondaryConnection.current = null;
        }
      };
    }, [pkMode, secondaryBroadcastId, joined, secondaryRetry]);

    useImperativeHandle(ref, () => ({
      switchCamera: () => {
        if (engine.current && !audioOnly) {
          try {
            const res = engine.current.switchCamera();
            console.log('[AgoraVideoView] switchCamera returned:', res);
          } catch (err) {
            console.error('[AgoraVideoView] switchCamera error:', err);
          }
        } else if (!engine.current) {
          console.warn('[AgoraVideoView] switchCamera called but engine.current is null');
        }
      },
      muteAudio: (muted: boolean) => {
        if (engine.current) {
          engine.current.muteLocalAudioStream(muted);
          setIsMicMuted(muted);
        }
      },
      toggleMic: () => {
        if (engine.current) {
          const next = !isMicMuted;
          engine.current.muteLocalAudioStream(next);
          setIsMicMuted(next);
        }
      },
      toggleCamera: () => {
        if (engine.current && !audioOnly) {
          const next = !isCameraMuted;
          engine.current.muteLocalVideoStream(next);
          setIsCameraMuted(next);
        }
      },
      setBeautyEffect: (enabled: boolean, options: any) => {
        if (engine.current && !audioOnly) {
          engine.current.setBeautyEffectOptions(enabled, options);
        }
      },
      setSpeakerphone: (enabled: boolean) => {
        if (engine.current) {
          engine.current.setEnableSpeakerphone(enabled);
          setIsSpeakerOn(enabled);
        }
      },
      toggleSpeaker: () => {
        if (engine.current) {
          const next = !isSpeakerOn;
          engine.current.setEnableSpeakerphone(next);
          setIsSpeakerOn(next);
          return next;
        }
        return true;
      },
    }));

    if (audioOnly) {
      return null;
    }

    // PK Battle Dual Video Streams View
    if (pkMode) {
      const renderStreamA = () => {
        if (isHostA) {
          if (effectiveIsBroadcaster && joined) {
            return <RtcSurfaceView canvas={{ uid: 0 }} style={StyleSheet.absoluteFill} />;
          }
          if (remoteUid && joined) {
            return <RtcSurfaceView canvas={{ uid: remoteUid }} style={StyleSheet.absoluteFill} />;
          }
        } else {
          if (secondaryJoined && secondaryRemoteUid && secondaryConnection.current) {
            return (
              <RtcSurfaceView
                canvas={{ uid: secondaryRemoteUid }}
                connection={secondaryConnection.current}
                style={StyleSheet.absoluteFill}
              />
            );
          }
        }
        return (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: '#181226', justifyContent: 'center', alignItems: 'center' }]}>
            {hostAAvatar ? (
              <Image source={{ uri: hostAAvatar }} style={StyleSheet.absoluteFill} resizeMode="cover" />
            ) : (
              <Ionicons name="person" size={54} color="#6b7280" />
            )}
            {!isHostA && <Pressable style={styles.localVideoNotice} disabled={!secondaryError} onPress={() => setSecondaryRetry(n => n + 1)}>
              <Text style={styles.localVideoText}>{secondaryError ? 'Video unavailable on this device · Retry' : 'Connecting video…'}</Text>
            </Pressable>}
          </View>
        );
      };

      const renderStreamB = () => {
        if (!isHostA) {
          if (effectiveIsBroadcaster && joined) {
            return <RtcSurfaceView canvas={{ uid: 0 }} style={StyleSheet.absoluteFill} />;
          }
          if (remoteUid && joined) {
            return <RtcSurfaceView canvas={{ uid: remoteUid }} style={StyleSheet.absoluteFill} />;
          }
        } else {
          if (secondaryJoined && secondaryRemoteUid && secondaryConnection.current) {
            return (
              <RtcSurfaceView
                canvas={{ uid: secondaryRemoteUid }}
                connection={secondaryConnection.current}
                style={StyleSheet.absoluteFill}
              />
            );
          }
        }
        return (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: '#211226', justifyContent: 'center', alignItems: 'center' }]}>
            {hostBAvatar ? (
              <Image source={{ uri: hostBAvatar }} style={StyleSheet.absoluteFill} resizeMode="cover" />
            ) : (
              <Ionicons name="person" size={54} color="#6b7280" />
            )}
            {isHostA && <Pressable style={styles.localVideoNotice} disabled={!secondaryError} onPress={() => setSecondaryRetry(n => n + 1)}>
              <Text style={styles.localVideoText}>{secondaryError ? 'Video unavailable on this device · Retry' : 'Connecting video…'}</Text>
            </Pressable>}
          </View>
        );
      };

      return (
        <View style={StyleSheet.absoluteFill}>
          {/* Top 52% Dual PK Video Container */}
          <View style={styles.pkDualContainer}>
            {/* Host A (Left) */}
            <View style={styles.pkDualHalf}>
              {renderStreamA()}
              <View style={styles.hostNamePill}>
                <Text style={styles.hostNamePillText} numberOfLines={1}>
                  {hostAName || 'Host A'}
                </Text>
              </View>
            </View>

            {/* Host B (Right) */}
            <View style={[styles.pkDualHalf, { borderLeftWidth: 1.5, borderColor: '#f43f5e' }]}>
              {renderStreamB()}
              <View style={[styles.hostNamePill, { right: 8, left: undefined }]}>
                <Text style={styles.hostNamePillText} numberOfLines={1}>
                  {hostBName || 'Host B'}
                </Text>
              </View>
            </View>
          </View>

          {/* Lower dark background */}
          <View style={styles.pkLowerBackground} />
        </View>
      );
    }

    // Standard Full-Screen Stream View
    return (
      <View style={StyleSheet.absoluteFill}>
        {previewMode && joined ? (
          <RtcSurfaceView canvas={{ uid: 0 }} style={StyleSheet.absoluteFill} />
        ) : remoteUid && joined ? (
          <>
            {/* Main video stream */}
            <RtcSurfaceView
              canvas={{ uid: isSwapped ? 0 : remoteUid }}
              style={StyleSheet.absoluteFill}
            />
            {/* Picture-in-Picture floating view */}
            <Pressable onPress={() => setIsSwapped(!isSwapped)} style={styles.pipContainer}>
              <RtcSurfaceView
                canvas={{ uid: isSwapped ? remoteUid : 0 }}
                style={styles.pipView}
                zOrderMediaOverlay={true}
              />
            </Pressable>
          </>
        ) : effectiveIsBroadcaster && joined ? (
          <RtcSurfaceView canvas={{ uid: 0 }} style={StyleSheet.absoluteFill} />
        ) : errorMsg ? (
          <View
            style={[
              StyleSheet.absoluteFill,
              { backgroundColor: '#111', justifyContent: 'center', alignItems: 'center' },
            ]}
          >
            <Text style={{ color: '#ff4444', textAlign: 'center', padding: 20 }}>{errorMsg}</Text>
          </View>
        ) : (
          <View
            style={[
              StyleSheet.absoluteFill,
              { backgroundColor: '#111', justifyContent: 'center', alignItems: 'center' },
            ]}
          >
            <Text style={{ color: 'white', opacity: 0.7 }}>Initializing camera...</Text>
          </View>
        )}
      </View>
    );
  },
);

const styles = StyleSheet.create({
  pipContainer: {
    position: 'absolute',
    top: 50,
    right: 16,
    width: 110,
    height: 160,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#ffffff',
    backgroundColor: '#000',
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 6,
    zIndex: 100,
  },
  pipView: {
    width: '100%',
    height: '100%',
  },
  pkDualContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '52%',
    flexDirection: 'row',
    backgroundColor: '#000',
  },
  pkDualHalf: {
    flex: 1,
    height: '100%',
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#0f172a',
  },
  localVideoNotice: { position: 'absolute', bottom: 28, alignSelf: 'center', backgroundColor: 'rgba(20,12,35,0.85)', padding: 6, borderRadius: 10 },
  localVideoText: { color: '#fff', fontSize: 10, textAlign: 'center' },
  hostNamePill: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    zIndex: 10,
  },
  hostNamePillText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
  },
  pkLowerBackground: {
    position: 'absolute',
    top: '52%',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#120417',
  },
});

export { AgoraVideoView };
export default AgoraVideoView;
