import { io, Socket } from 'socket.io-client';
import { API_URL } from './serverUrl';
import AsyncStorage from '@react-native-async-storage/async-storage';

class SocketService {
  private socket: Socket | null = null;
  private socketCreation: Promise<Socket | null> | null = null;
  private listeners: Map<string, Function[]> = new Map();

  connect = async () => {
    const socket = await this.ensureSocket();
    if (socket) await this.waitForSocket(socket);
  };

  private ensureSocket = async (): Promise<Socket | null> => {
    if (this.socket) return this.socket;
    if (!this.socketCreation) {
      this.socketCreation = (async () => {
        const token = await AsyncStorage.getItem('livewave-access-token');
        if (!token) return null;
        const socket = io(API_URL, {
          auth: { token },
          transports: ['websocket'],
        });
        this.socket = socket;
        socket.on('connect', () => {
          console.log('Socket connected');
          this.dispatch('connect', { id: socket.id });
        });
        socket.on('disconnect', (reason) => {
          console.log('Socket disconnected');
          this.dispatch('disconnect', { id: socket.id, reason });
        });
        socket.on('connect_error', async (err) => {
          console.log('Socket connect error:', err.message);
          if (err.message.includes('jwt expired') || err.message.includes('Unauthorized')) {
            try {
              const { api } = await import('./api');
              await api.get('/users/me');
              const newToken = await AsyncStorage.getItem('livewave-access-token');
              if (newToken && this.socket === socket) {
                socket.auth = { token: newToken };
                socket.connect();
              }
            } catch (e) {
              console.error('Socket token refresh failed', e);
            }
          }
        });
        socket.onAny((event, ...args) => this.dispatch(event, ...args));
        return socket;
      })().finally(() => { this.socketCreation = null; });
    }
    return this.socketCreation;
  };

  private dispatch = (event: string, ...args: any[]) => {
    const callbacks = this.listeners.get(event);
    callbacks?.forEach((cb) => cb(...args));
  };

  getSocketId = () => this.socket?.id ?? null;

  createRequestId = () =>
    `pk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;

  private emitAcknowledgedCommand = async (event: string, payload: Record<string, any>) => {
    await this.ensureConnected();
    const socket = this.socket;
    if (!socket) throw new Error('Sign in to connect to chat.');
    const requestId = payload.requestId || this.createRequestId();
    const send = () => new Promise<any>((resolve, reject) => {
      socket.timeout(8000).emit(event, { ...payload, requestId }, (timeoutError: any, response: any) => {
        if (timeoutError) reject(timeoutError);
        else resolve(response);
      });
    });
    let result: any;
    try {
      result = await send();
    } catch {
      try {
        result = await send();
      } catch {
        return { status: 'unknown', message: 'Response timed out. Retry the same request to check its status.' };
      }
    }
    return result || { status: 'unknown', message: 'The request status is unknown. Retry the same request.' };
  };

  private emitPkCommand = async (event: string, payload: Record<string, any>) => {
    const result = await this.emitAcknowledgedCommand(event, payload);
    if (result.status === 'error' || result.status === 'unknown') throw new Error(result.message || 'PK command failed.');
    return result;
  };

  disconnect = () => {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
  };

  on = (event: string, callback: Function) => {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }
    this.listeners.get(event)?.push(callback);
  };

  off = (event: string, callback: Function) => {
    const callbacks = this.listeners.get(event);
    if (callbacks) {
      this.listeners.set(event, callbacks.filter((cb) => cb !== callback));
    }
  };

  isConnected = () => {
    return !!this.socket?.connected;
  };

  ensureConnected = async () => {
    const socket = await this.ensureSocket();
    if (!socket) throw new Error('Sign in to connect to chat.');
    await this.waitForSocket(socket);
  };

  private waitForSocket = async (socket: Socket) => {
    if (socket.connected) return;

    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => finish(new Error('Chat connection timed out.')), 12000);
      const cleanup = () => {
        clearTimeout(timeout);
        socket.off('connect', onConnect);
        socket.off('connect_error', onConnectError);
      };
      const finish = (error?: Error) => {
        cleanup();
        if (error) reject(error);
        else resolve();
      };
      const onConnect = () => finish();
      const onConnectError = (error: Error) => finish(new Error(error?.message || 'Could not connect to chat.'));

      socket.once('connect', onConnect);
      socket.once('connect_error', onConnectError);
      if (!socket.active) socket.connect();
      if (socket.connected) finish();
    });
  };

  joinRoom = async (broadcastId: string) => {
    await this.ensureConnected();
    this.socket?.emit('joinRoom', { broadcastId });
  };

  leaveRoom = (broadcastId: string) => {
    this.socket?.emit('leaveRoom', { broadcastId });
  };

  sendMessage = async (broadcastId: string, text: string) => {
    await this.ensureConnected();
    this.socket?.emit('sendMessage', { broadcastId, text });
  };

  sendGift = async (broadcastId: string, gift: any, context: {
    requestId: string; expectedRecipientId: string; expectedBattleId: string | null;
    expectedLegacyPkStartedAt: string | null;
  }) => this.emitAcknowledgedCommand('sendGift', { broadcastId, gift, ...context });

  sendReaction = async (broadcastId: string) => {
    await this.ensureConnected();
    this.socket?.emit('sendReaction', { broadcastId });
  };

  joinConversation = async (conversationId: string) => {
    await this.ensureConnected();
    this.socket?.emit('joinConversation', { conversationId });
  };

  leaveConversation = (conversationId: string) => {
    this.socket?.emit('leaveConversation', { conversationId });
  };

  sendDirectMessage = async (payload: {
    conversationId: string;
    type: string;
    text?: string;
    mediaUrl?: string;
    giftData?: any;
    requestId?: string;
  }): Promise<any> => {
    await this.ensureConnected();
    const socket = this.socket;
    if (!socket?.connected) throw new Error('Chat is offline. Try again.');

    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('No response from chat server. Try again.')), 20000);
      socket.emit('sendDirectMessage', payload, (result: any) => {
        clearTimeout(timeout);
        if (result?.status === 'sent' && result.message) {
          resolve(result.message);
          return;
        }
        reject(new Error(result?.message || 'The message could not be sent.'));
      });
    });
  };

  // --- Voice Room Socket Methods ---
  joinVoiceRoom = async (roomId: string) => {
    await this.ensureConnected();
    this.socket?.emit('joinVoiceRoom', { roomId });
  };

  leaveVoiceRoom = (roomId: string) => {
    this.socket?.emit('leaveVoiceRoom', { roomId });
  };

  requestSeat = async (roomId: string, seatIndex = -1) => {
    await this.ensureConnected();
    this.socket?.emit('requestSeat', { roomId, seatIndex });
  };

  cancelSeatRequest = async (roomId: string) => {
    await this.ensureConnected();
    this.socket?.emit('cancelSeatRequest', { roomId });
  };

  acceptSeatRequest = async (
    roomId: string,
    requestId: string,
    targetUserId: string,
    seatIndex: number,
  ) => {
    await this.ensureConnected();
    this.socket?.emit('acceptSeatRequest', {
      roomId,
      requestId,
      targetUserId,
      seatIndex,
    });
  };

  rejectSeatRequest = async (
    roomId: string,
    requestId: string,
    targetUserId: string,
  ) => {
    await this.ensureConnected();
    this.socket?.emit('rejectSeatRequest', {
      roomId,
      requestId,
      targetUserId,
    });
  };

  inviteToSeat = async (
    roomId: string,
    targetUserId: string,
    seatIndex: number,
  ) => {
    await this.ensureConnected();
    this.socket?.emit('inviteToSeat', {
      roomId,
      targetUserId,
      seatIndex,
    });
  };

  acceptSeatInvite = async (roomId: string, seatIndex: number) => {
    await this.ensureConnected();
    this.socket?.emit('acceptSeatInvite', { roomId, seatIndex });
  };

  rejectSeatInvite = async (roomId: string, seatIndex: number) => {
    await this.ensureConnected();
    this.socket?.emit('rejectSeatInvite', { roomId, seatIndex });
  };

  getVoiceRoomViewers = async (roomId: string): Promise<any[]> => {
    await this.ensureConnected();
    return new Promise((resolve) => {
      this.socket?.emit('getVoiceRoomViewers', { roomId }, (response: any) => {
        if (response && response.viewers) {
          resolve(response.viewers);
        } else {
          resolve([]);
        }
      });
      setTimeout(() => resolve([]), 2500);
    });
  };

  leaveSeat = async (roomId: string, seatIndex: number) => {
    await this.ensureConnected();
    this.socket?.emit('leaveSeat', { roomId, seatIndex });
  };

  muteSeat = async (roomId: string, seatIndex: number, isMuted: boolean) => {
    await this.ensureConnected();
    this.socket?.emit('muteSeat', { roomId, seatIndex, isMuted });
  };

  lockSeat = async (roomId: string, seatIndex: number, isLocked: boolean) => {
    await this.ensureConnected();
    this.socket?.emit('lockSeat', { roomId, seatIndex, isLocked });
  };

  kickSeat = async (roomId: string, seatIndex: number) => {
    await this.ensureConnected();
    this.socket?.emit('kickSeat', { roomId, seatIndex });
  };

  sendVoiceRoomGift = async (
    roomId: string,
    gift: any,
    targetSeatIndex: number,
  ) => {
    await this.ensureConnected();
    this.socket?.emit('sendVoiceRoomGift', {
      roomId,
      gift,
      targetSeatIndex,
    });
  };

  sendVoiceRoomMessage = async (roomId: string, text: string) => {
    await this.ensureConnected();
    this.socket?.emit('sendVoiceRoomMessage', { roomId, text });
  };

  endVoiceRoom = async (roomId: string) => {
    await this.ensureConnected();
    this.socket?.emit('endVoiceRoom', { roomId });
  };

  // --- PK Battle Methods ---
  invitePk = async (broadcastId: string, opponentBroadcastId: string, requestId?: string) => {
    return this.emitPkCommand('pkInvite', { broadcastId, opponentBroadcastId, requestId });
  };

  acceptPk = async (broadcastId: string, battleId?: string, requestId?: string) => {
    return this.emitPkCommand('pkAccept', { broadcastId, battleId, requestId });
  };

  declinePk = async (broadcastId: string, battleId?: string, requestId?: string) => {
    return this.emitPkCommand('pkDecline', { broadcastId, battleId, requestId });
  };

  cancelPkInvite = async (broadcastId: string, battleId?: string, requestId?: string) => {
    return this.emitPkCommand('pkCancelInvite', { broadcastId, battleId, requestId });
  };

  endPkEarly = async (broadcastId: string, battleId?: string, requestId?: string) => {
    return this.emitPkCommand('pkEndEarly', { broadcastId, battleId, requestId });
  };
}

export const socketService = new SocketService();
