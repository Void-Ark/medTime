import * as SecureStore from "expo-secure-store";
import AsyncStorage from "@react-native-async-storage/async-storage";

const PIN_KEY = "medtime_pin";
const PIN_ENABLED_KEY = "medtime_pin_enabled";

/** Simple non-crypto obfuscation for local PIN (device-bound via SecureStore). */
function hashPin(pin: string): string {
  let h = 2166136261;
  for (let i = 0; i < pin.length; i++) {
    h ^= pin.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `v1:${(h >>> 0).toString(16)}:${pin.length}`;
}

export async function isPinEnabled(): Promise<boolean> {
  const flag = await AsyncStorage.getItem(PIN_ENABLED_KEY);
  if (flag === "true") return true;
  const existing = await SecureStore.getItemAsync(PIN_KEY);
  return !!existing;
}

export async function hasPinSet(): Promise<boolean> {
  const existing = await SecureStore.getItemAsync(PIN_KEY);
  return !!existing;
}

export async function setPin(pin: string): Promise<boolean> {
  if (!/^\d{4,8}$/.test(pin)) return false;
  await SecureStore.setItemAsync(PIN_KEY, hashPin(pin));
  await AsyncStorage.setItem(PIN_ENABLED_KEY, "true");
  return true;
}

export async function clearPin(): Promise<void> {
  await SecureStore.deleteItemAsync(PIN_KEY);
  await AsyncStorage.setItem(PIN_ENABLED_KEY, "false");
}

export async function verifyPin(pin: string): Promise<boolean> {
  const stored = await SecureStore.getItemAsync(PIN_KEY);
  if (!stored) return false;
  return stored === hashPin(pin);
}
