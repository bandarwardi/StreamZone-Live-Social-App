import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '@/services/api';
import { API_URL } from '@/services/serverUrl';
import { auth } from '@/services/firebase';
import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { Platform } from 'react-native';
import { getFCMToken } from '@/services/pushNotifications';
import { getNativeAuth, getGoogleSignin, nativeGoogleCredential, nativeSignInWithCredential, nativeLinkWithCredential, nativeSignOut } from '@/services/nativeAuth';
import { useStreamStore } from '@/store/useStreamStore';
import { socketService } from '@/services/socketService';

type User = {
  _id: string;
  username: string;
  email: string;
  emailVerified?: boolean;
  phone?: string;
  phoneVerified?: boolean;
  bio?: string;
  avatarUrl?: string;
  coverUrl?: string;
  displayName?: string;
  coins?: number;
  diamonds?: number;
  followerCount?: number;
  followingCount?: number;
  gender?: string;
  birthdate?: string;
  isProfileComplete?: boolean;
};

type AuthContextValue = {
  user: User | null;
  isAuthenticated: boolean;
  isInitializing: boolean;
  firebaseLogin: (idToken: string) => Promise<void>;
  googleLogin: () => Promise<void>;
  linkGoogle: () => Promise<void>;
  completeProfile: (data: any) => Promise<void>;
  updateProfile: (changes: Partial<User>) => Promise<void>;
  uploadAvatar: (uri: string) => Promise<void>;
  uploadCover: (uri: string) => Promise<void>;
  logout: () => Promise<void>;
  deleteAccount: () => Promise<void>;
  refreshProfile: () => Promise<User | null>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

declare var process: any;

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);
  
  // Keep the demo logged in state in sync for now, so components that rely on useStreamStore works
  const setDemoLoggedIn = useStreamStore((state: any) => state.setLoggedIn);

  useEffect(() => {
    let finished = false;
    const finishInit = () => {
      if (!finished) {
        finished = true;
        setIsInitializing(false);
      }
    };

    // Failsafe timer: always finish initialization within 2.5 seconds max
    const failsafe = setTimeout(finishInit, 2500);

    const initAuth = async () => {
      try {
        if (Platform.OS !== 'web') {
          try {
            getGoogleSignin().configure({
              webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
            });
          } catch (e) {
            console.error('GoogleSignin configure error', e);
          }
        }

        const token = await AsyncStorage.getItem('livewave-access-token');
        if (token) {
          try {
            const res = await api.get('/users/me');
            setUser(res.data);
            setDemoLoggedIn(true);
            if (res.data) {
              useStreamStore.getState().setBalances({
                coins: res.data.coins ?? 0,
                diamonds: res.data.diamonds ?? 0,
              });
            }
            socketService.connect().catch((e) => console.error('Socket connect error on startup:', e));

            // Update push token non-blocking
            getFCMToken().then(pushToken => {
              if (pushToken) api.patch('/users/push-token', { token: pushToken }).catch(() => {});
            }).catch(() => {});
          } catch (error) {
            await AsyncStorage.removeItem('livewave-access-token');
            await AsyncStorage.removeItem('livewave-refresh-token');
            setUser(null);
            useStreamStore.getState().setBalances({ coins: 0, diamonds: 0 });
            setDemoLoggedIn(false);
            socketService.disconnect();
          }
        }
      } catch (err) {
        console.error('Auth initialization error:', err);
      } finally {
        clearTimeout(failsafe);
        finishInit();
      }
    };

    initAuth();

    return () => {
      clearTimeout(failsafe);
    };
  }, []);

  const firebaseLogin = async (idToken: string) => {
    try {
      const res = await api.post('/auth/firebase', { token: idToken });
      await AsyncStorage.setItem('livewave-access-token', res.data.accessToken);
      await AsyncStorage.setItem('livewave-refresh-token', res.data.refreshToken);
      const profileRes = await api.get('/users/me');
      setUser(profileRes.data);
      setDemoLoggedIn(true);
      if (profileRes.data) {
        useStreamStore.getState().setBalances({
          coins: profileRes.data.coins ?? 0,
          diamonds: profileRes.data.diamonds ?? 0,
        });
      }
      socketService.connect().catch((e) => console.error('Socket connect error on login:', e));

      // Update push token
      getFCMToken().then(pushToken => {
        if (pushToken) api.patch('/users/push-token', { token: pushToken }).catch(() => {});
      });
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw error;
    }
  };

  const googleLogin = async () => {
    if (Platform.OS === 'web') {
      try {
        const provider = new GoogleAuthProvider();
        const result = await signInWithPopup(auth, provider);
        const firebaseIdToken = await result.user.getIdToken();
        await firebaseLogin(firebaseIdToken);
      } catch (error: any) {
        console.error('Firebase web google login failed', error);
        throw new Error(error.message || 'Firebase popup closed or failed.');
      }
    } else {
      try {
        await getGoogleSignin().hasPlayServices({ showPlayServicesUpdateDialog: true });
        const userInfo = await getGoogleSignin().signIn();
        if (!userInfo.data?.idToken) {
          throw new Error('No ID token present!');
        }
        
        const googleCredential = nativeGoogleCredential(userInfo.data.idToken);
        const userCredential = await nativeSignInWithCredential(googleCredential);
        
        const firebaseIdToken = await userCredential.user.getIdToken();
        await firebaseLogin(firebaseIdToken);
      } catch (error: any) {
        console.error('Firebase native google login failed', error);
        throw new Error(error.message || 'Google sign in failed.');
      }
    }
  };

  const completeProfile = async (data: any) => {
    const { bio, ...rest } = data;
    try {
      const res = await api.put('/auth/complete-profile', data);
      let updatedUser = res.data;
      if (bio !== undefined && !res.data?.bio) {
        try {
          const patchRes = await api.patch('/users/me', { bio });
          updatedUser = patchRes.data;
        } catch {
          // ignore patch error
        }
      }
      setUser(updatedUser);
    } catch (err: any) {
      const msg = err.response?.data?.message;
      const isBioError = typeof msg === 'string' 
        ? msg.includes('bio') 
        : Array.isArray(msg) && msg.some((m: any) => typeof m === 'string' && m.includes('bio'));

      if (isBioError) {
        const res = await api.put('/auth/complete-profile', rest);
        let updatedUser = res.data;
        if (bio !== undefined) {
          try {
            const patchRes = await api.patch('/users/me', { bio });
            updatedUser = patchRes.data;
          } catch (patchErr) {
            console.warn('Failed to patch bio', patchErr);
          }
        }
        setUser(updatedUser);
      } else {
        throw err;
      }
    }
  };

  const updateProfile = async (changes: Partial<User>) => {
    try {
      const res = await api.patch('/users/me', changes);
      setUser(res.data);
    } catch (error) {
      console.error('Failed to update profile', error);
      throw error;
    }
  };

  const uploadAvatar = async (uri: string): Promise<void> => {
    return new Promise(async (resolve) => {
      try {
        const token = await AsyncStorage.getItem('livewave-access-token');
        const xhr = new XMLHttpRequest();
        const apiUrl = API_URL;
        xhr.open('POST', `${apiUrl}/users/me/avatar`);
        if (token) {
          xhr.setRequestHeader('Authorization', `Bearer ${token}`);
        }
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            try {
              const data = JSON.parse(xhr.responseText);
              setUser(data);
              resolve();
            } catch (e) {
              setUser((prev) => prev ? { ...prev, avatarUrl: uri } : null);
              resolve();
            }
          } else {
            console.warn(`Avatar upload status HTTP ${xhr.status}, falling back to local uri`);
            setUser((prev) => prev ? { ...prev, avatarUrl: uri } : null);
            resolve();
          }
        };
        xhr.onerror = () => {
          console.warn('Network error during avatar upload, falling back to local uri');
          setUser((prev) => prev ? { ...prev, avatarUrl: uri } : null);
          resolve();
        };
        const form = new FormData();
        form.append('file', { uri, name: 'avatar.jpg', type: 'image/jpeg' } as any);
        xhr.send(form);
      } catch (e) {
        setUser((prev) => prev ? { ...prev, avatarUrl: uri } : null);
        resolve();
      }
    });
  };

  const uploadCover = async (uri: string): Promise<void> => {
    return new Promise(async (resolve) => {
      try {
        const token = await AsyncStorage.getItem('livewave-access-token');
        const xhr = new XMLHttpRequest();
        const apiUrl = API_URL;
        xhr.open('POST', `${apiUrl}/users/me/cover`);
        if (token) {
          xhr.setRequestHeader('Authorization', `Bearer ${token}`);
        }
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            try {
              const data = JSON.parse(xhr.responseText);
              setUser(data);
              resolve();
            } catch (e) {
              setUser((prev) => prev ? { ...prev, coverUrl: uri } : null);
              resolve();
            }
          } else {
            console.warn(`Cover upload status HTTP ${xhr.status}, falling back to local uri`);
            setUser((prev) => prev ? { ...prev, coverUrl: uri } : null);
            resolve();
          }
        };
        xhr.onerror = () => {
          console.warn('Network error during cover upload, falling back to local uri');
          setUser((prev) => prev ? { ...prev, coverUrl: uri } : null);
          resolve();
        };
        const form = new FormData();
        form.append('file', { uri, name: 'cover.jpg', type: 'image/jpeg' } as any);
        xhr.send(form);
      } catch (e) {
        setUser((prev) => prev ? { ...prev, coverUrl: uri } : null);
        resolve();
      }
    });
  };

  const linkGoogle = async () => {
    if (Platform.OS === 'web') {
      try {
        const provider = new GoogleAuthProvider();
        const result = await signInWithPopup(auth, provider);
        const firebaseIdToken = await result.user.getIdToken();
        
        const res = await api.post('/auth/firebase', { token: firebaseIdToken });
        await AsyncStorage.setItem('livewave-access-token', res.data.accessToken);
        await AsyncStorage.setItem('livewave-refresh-token', res.data.refreshToken);
        const profileRes = await api.get('/users/me');
        setUser(profileRes.data);
      } catch (error: any) {
        console.error('Firebase link google failed', error);
        throw new Error(error.message || 'Firebase popup closed or failed.');
      }
    } else {
      try {
        await getGoogleSignin().hasPlayServices({ showPlayServicesUpdateDialog: true });
        const userInfo = await getGoogleSignin().signIn();
        if (!userInfo.data?.idToken) {
          throw new Error('No ID token present!');
        }
        
        const googleCredential = nativeGoogleCredential(userInfo.data.idToken);
        let firebaseIdToken = '';
        const currentUser = getNativeAuth().currentUser;
        if (currentUser) {
           const userCredential = await nativeLinkWithCredential(googleCredential);
           firebaseIdToken = await userCredential.user.getIdToken();
        } else {
           const userCredential = await nativeSignInWithCredential(googleCredential);
           firebaseIdToken = await userCredential.user.getIdToken();
        }
        
        await firebaseLogin(firebaseIdToken);
      } catch (error: any) {
        console.error('Firebase native link google failed', error);
        throw new Error(error.message || 'Google sign in failed.');
      }
    }
  };

  const endSession = async () => {
    await AsyncStorage.removeItem('livewave-access-token');
    await AsyncStorage.removeItem('livewave-refresh-token');
    setUser(null);
    setDemoLoggedIn(false);
    socketService.disconnect();
    // Balances belong to the account that just left.
    useStreamStore.getState().setBalances({ coins: 0, diamonds: 0 });
  };

  const signOutProviders = async () => {
    if (Platform.OS === 'web') {
      await auth.signOut();
      return;
    }
    await nativeSignOut();
    try {
      await getGoogleSignin().signOut();
    } catch (e) {}
  };

  const logout = async () => {
    try {
      await signOutProviders();
      await api.post('/auth/logout');
    } catch (error) {
      console.error('Logout error', error);
    }
    await endSession();
  };

  const deleteAccount = async () => {
    await api.delete('/auth/account');
    // The account is gone from here on, so a provider error must not look like a failed deletion.
    try {
      await signOutProviders();
    } catch (error) {
      console.error('Sign out after account deletion failed', error);
    }
    await endSession();
  };

  const refreshProfile = async (): Promise<User | null> => {
    try {
      const res = await api.get('/users/me');
      // Signing out while this was loading must not bring the account back.
      if (!(await AsyncStorage.getItem('livewave-access-token'))) return null;
      setUser(res.data);
      if (res.data) {
        useStreamStore.getState().setBalances({
          coins: res.data.coins ?? 0,
          diamonds: res.data.diamonds ?? 0,
        });
      }
      return res.data;
    } catch (e) {
      console.error('Failed to refresh profile', e);
      return null;
    }
  };

  useEffect(() => {
    const currentUserId = user?._id;
    if (!currentUserId) return;
    let active = true;
    const handleWalletChanged = async (event: { userId?: string }) => {
      if (!active || event?.userId !== currentUserId) return;
      try {
        const response = await api.get('/users/me');
        if (!active || String(response.data?._id) !== currentUserId) return;
        setUser(response.data);
        useStreamStore.getState().setBalances({
          coins: response.data.coins ?? 0,
          diamonds: response.data.diamonds ?? 0,
        });
      } catch (error) {
        console.warn('Failed to synchronize wallet after a financial update', error);
      }
    };
    socketService.on('walletChanged', handleWalletChanged);
    return () => {
      active = false;
      socketService.off('walletChanged', handleWalletChanged);
    };
  }, [user?._id]);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isInitializing,
      firebaseLogin,
      googleLogin,
      linkGoogle,
      completeProfile,
      updateProfile,
      uploadAvatar,
      uploadCover,
      logout,
      deleteAccount,
      refreshProfile,
    }),
    [user, isInitializing],
  );

  if (isInitializing) return null;

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  return context as AuthContextValue;
}
