import { Platform } from 'react-native';
import { auth } from './firebase';

export type PayoutCredentials = { reauthToken?: string; password?: string };
export type PayoutChallenge = { kind: 'password' } | { kind: 'firebase-password'; email: string } | { kind: 'phone'; verificationId: string };
export type PayoutReauthStart = { kind: 'ready'; credentials: PayoutCredentials } | PayoutChallenge;
let webPhoneVerifier: any;

export async function beginPayoutReauth(): Promise<PayoutReauthStart> {
  if (Platform.OS === 'web') {
    const current = auth.currentUser;
    if (!current) return { kind: 'password' };
    const providers = current.providerData.map(item => item.providerId);
    if (providers.includes('google.com')) {
      const { GoogleAuthProvider, reauthenticateWithPopup } = await import('firebase/auth');
      await reauthenticateWithPopup(current, new GoogleAuthProvider());
      return { kind: 'ready', credentials: { reauthToken: await current.getIdToken(true) } };
    }
    if (providers.includes('password')) return { kind: 'firebase-password', email: current.email ?? '' };
    if (providers.includes('phone')) {
      const phone = current.phoneNumber;
      if (!phone || typeof document === 'undefined') throw new Error('Phone re-verification is not available in this browser.');
      const { RecaptchaVerifier, signInWithPhoneNumber } = await import('firebase/auth');
      let element = document.getElementById('payout-reauth-recaptcha');
      if (!element) { element = document.createElement('div'); element.id = 'payout-reauth-recaptcha'; document.body.appendChild(element); }
      webPhoneVerifier?.clear?.();
      webPhoneVerifier = new RecaptchaVerifier(auth, 'payout-reauth-recaptcha', { size: 'invisible' });
      const confirmation = await signInWithPhoneNumber(auth, phone, webPhoneVerifier);
      return { kind: 'phone', verificationId: confirmation.verificationId };
    }
    throw new Error('This sign-in method cannot re-verify payout details.');
  }

  const native = require('./nativeAuth') as typeof import('./nativeAuth');
  const current = native.getNativeAuth().currentUser;
  if (!current) return { kind: 'password' };
  const providers = (current.providerData ?? []).map((item: { providerId: string }) => item.providerId);
  if (providers.includes('google.com')) {
    const google = native.getGoogleSignin();
    google.configure({ webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID });
    await google.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const response = await google.signIn();
    const idToken = response.data?.idToken;
    if (!idToken) throw new Error('Google did not return a verification token.');
    await native.nativeReauthenticateWithCredential(native.nativeGoogleCredential(idToken));
    return { kind: 'ready', credentials: { reauthToken: await native.getNativeAuth().currentUser!.getIdToken(true) } };
  }
  if (providers.includes('phone')) {
    const phone = current.phoneNumber;
    if (!phone) throw new Error('Add a verified phone number before changing payout details.');
    const verificationId = await native.nativeRequestPhoneLinkCode(phone);
    return { kind: 'phone', verificationId };
  }
  if (providers.includes('password')) return { kind: 'firebase-password', email: current.email ?? '' };
  throw new Error('This sign-in method cannot re-verify payout changes on this device.');
}

export async function completePayoutPhoneReauth(verificationId: string, code: string): Promise<PayoutCredentials> {
  if (!/^\d{4,8}$/.test(code.trim())) throw new Error('Enter the verification code from the SMS.');
  if (Platform.OS === 'web') {
    const current = auth.currentUser;
    if (!current) throw new Error('Sign in again before changing payout details.');
    const { PhoneAuthProvider, reauthenticateWithCredential } = await import('firebase/auth');
    await reauthenticateWithCredential(current, PhoneAuthProvider.credential(verificationId, code.trim()));
    webPhoneVerifier?.clear?.(); webPhoneVerifier = undefined;
    return { reauthToken: await auth.currentUser!.getIdToken(true) };
  }
  const native = require('./nativeAuth') as typeof import('./nativeAuth');
  const current = native.getNativeAuth().currentUser;
  if (!current) throw new Error('Sign in again before changing payout details.');
  await native.nativeReauthenticateWithCredential(native.nativePhoneCredential(verificationId, code.trim()));
  return { reauthToken: await native.getNativeAuth().currentUser!.getIdToken(true) };
}

export async function completePayoutPasswordReauth(password: string): Promise<PayoutCredentials> {
  if (!password || password.length > 256) throw new Error('Enter your account password.');
  if (Platform.OS === 'web' && auth.currentUser) {
    const current = auth.currentUser;
    if (!current.email) throw new Error('The account has no password email address.');
    const { EmailAuthProvider, reauthenticateWithCredential } = await import('firebase/auth');
    await reauthenticateWithCredential(current, EmailAuthProvider.credential(current.email, password));
    return { reauthToken: await auth.currentUser!.getIdToken(true) };
  }
  if (Platform.OS !== 'web') {
    const native = require('./nativeAuth') as typeof import('./nativeAuth');
    const current = native.getNativeAuth().currentUser;
    if (current?.providerData?.some((item: { providerId: string }) => item.providerId === 'password')) {
      if (!current.email) throw new Error('The account has no password email address.');
      await native.nativeReauthenticateWithCredential(native.nativeEmailCredential(current.email, password));
      return { reauthToken: await native.getNativeAuth().currentUser!.getIdToken(true) };
    }
  }
  return { password };
}
