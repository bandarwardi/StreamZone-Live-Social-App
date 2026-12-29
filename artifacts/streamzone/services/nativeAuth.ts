import { initializeApp, getApps } from '@react-native-firebase/app';
import { getAuth, GoogleAuthProvider, PhoneAuthProvider, EmailAuthProvider, signInWithCredential, signInWithPhoneNumber, signOut as firebaseSignOut, linkWithCredential, reauthenticateWithCredential, verifyPhoneNumber } from '@react-native-firebase/auth';
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import { firebaseConfig } from './firebase';

if (getApps().length === 0) {
  initializeApp({
    ...firebaseConfig,
    appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID as string,
  } as any);
}

export const getNativeAuth = () => getAuth();
export const getGoogleSignin = () => GoogleSignin;
export const nativeGoogleCredential = (idToken: string) => GoogleAuthProvider.credential(idToken);
export const nativeSignInWithCredential = (credential: any) => signInWithCredential(getAuth(), credential);
export const nativeLinkWithCredential = (credential: any) => linkWithCredential(getAuth().currentUser!, credential);
export const nativeReauthenticateWithCredential = (credential: any) => reauthenticateWithCredential(getAuth().currentUser!, credential);
export const nativePhoneCredential = (verificationId: string, code: string) => PhoneAuthProvider.credential(verificationId, code);
export const nativeEmailCredential = (email: string, password: string) => EmailAuthProvider.credential(email, password);
export const nativeRequestPhoneLinkCode = (phone: string): Promise<string> => new Promise((resolve, reject) => {
  const listener = verifyPhoneNumber(getAuth(), phone);
  let settled = false;
  listener.on('state_changed', (snapshot) => {
    if (!settled && (snapshot.state === 'sent' || snapshot.state === 'timeout' || snapshot.state === 'verified')) {
      settled = true;
      resolve(snapshot.verificationId);
    } else if (!settled && snapshot.state === 'error') {
      settled = true;
      reject(snapshot.error || new Error('Could not send the verification code'));
    }
  }, (error) => {
    if (!settled) { settled = true; reject(error); }
  });
});
export const nativeSignInWithPhoneNumber = (phone: string) => signInWithPhoneNumber(getAuth(), phone);
export const nativeSignOut = async () => {
  try {
    await firebaseSignOut(getAuth());
  } catch (e: any) {
    if (e.code !== 'auth/no-current-user') throw e;
  }
};
