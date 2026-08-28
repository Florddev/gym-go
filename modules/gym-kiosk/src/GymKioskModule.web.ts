import { NativeModule, registerWebModule } from 'expo';

import type { GymKioskEvents, PermissionStatus, PinState } from './GymKiosk.types';

/**
 * Inert stand-in so the app still bundles and runs on web during development.
 * Every locking capability is Android-only by nature.
 */
class GymKioskWebModule extends NativeModule<GymKioskEvents> {
  isPinningAvailable(): boolean {
    return false;
  }
  getPinState(): PinState {
    return 'none';
  }
  async startPinning(): Promise<PinState> {
    return 'none';
  }
  async stopPinning(): Promise<PinState> {
    return 'none';
  }
  setImmersive(): void {}
  setKeepAwake(): void {}
  setDoNotDisturb(): boolean {
    return false;
  }
  startRestTimer(): void {}
  adjustRestTimer(): void {}
  cancelRestTimer(): void {}
  getPermissionStatus(): PermissionStatus {
    return {
      notifications: false,
      exactAlarm: false,
      fullScreenIntent: false,
      overlay: false,
      dnd: false,
    };
  }
  openPermissionSettings(): boolean {
    return false;
  }
}

export default registerWebModule(GymKioskWebModule, 'GymKiosk');
