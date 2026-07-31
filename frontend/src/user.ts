import AsyncStorage from '@react-native-async-storage/async-storage';

const UID_KEY = 'fitroai_user_id';
const SESSION_KEY = 'fitroai_session_id';

function makeId(): string {
  return 'u_' + Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export async function getUserId(): Promise<string> {
  let uid = await AsyncStorage.getItem(UID_KEY);
  if (!uid) {
    uid = makeId();
    await AsyncStorage.setItem(UID_KEY, uid);
  }
  return uid;
}

export async function getSessionId(): Promise<string> {
  let s = await AsyncStorage.getItem(SESSION_KEY);
  if (!s) {
    s = 's_' + Math.random().toString(36).slice(2) + Date.now().toString(36);
    await AsyncStorage.setItem(SESSION_KEY, s);
  }
  return s;
}

export async function resetSession(): Promise<string> {
  const s = 's_' + Math.random().toString(36).slice(2) + Date.now().toString(36);
  await AsyncStorage.setItem(SESSION_KEY, s);
  return s;
}

export async function setOnboarded(v: boolean) {
  await AsyncStorage.setItem('fitroai_onboarded', v ? '1' : '0');
}

export async function isOnboarded(): Promise<boolean> {
  const v = await AsyncStorage.getItem('fitroai_onboarded');
  return v === '1';
}

export async function setSubscribed(v: boolean) {
  await AsyncStorage.setItem('fitroai_subscribed', v ? '1' : '0');
}

export async function isSubscribed(): Promise<boolean> {
  const v = await AsyncStorage.getItem('fitroai_subscribed');
  return v === '1';
}
