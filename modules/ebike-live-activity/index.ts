import { requireOptionalNativeModule } from 'expo-modules-core';
import { Platform } from 'react-native';
import type { LiveActivityPayload } from './types';

export type { LiveActivityPayload } from './types';

interface NativeActivity {
  isSupported(): boolean;
  start(payload: LiveActivityPayload): Promise<string | null>;
  update(payload: LiveActivityPayload): Promise<boolean>;
  end(payload: LiveActivityPayload | null): Promise<boolean>;
}

const native = Platform.OS === 'ios' ? requireOptionalNativeModule<NativeActivity>('EBikeLiveActivity') : null;

export function isLiveActivitySupported() {
  try { return native?.isSupported() ?? false; } catch { return false; }
}

export async function startRideLiveActivity(payload: LiveActivityPayload) {
  try { return await native?.start(payload) ?? null; } catch { return null; }
}

export async function updateRideLiveActivity(payload: LiveActivityPayload) {
  try { return await native?.update(payload) ?? false; } catch { return false; }
}

export async function endRideLiveActivity(payload?: LiveActivityPayload) {
  try { return await native?.end(payload ?? null) ?? false; } catch { return false; }
}
