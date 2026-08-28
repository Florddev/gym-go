import { NativeModule, requireNativeModule } from 'expo';

import type { GymKioskEvents, PermissionKind, PermissionStatus, PinState } from './GymKiosk.types';

declare class GymKioskModule extends NativeModule<GymKioskEvents> {
  isPinningAvailable(): boolean;
  getPinState(): PinState;
  /** Enters lock task mode. Must be called while the activity is resumed. */
  startPinning(): Promise<PinState>;
  stopPinning(): Promise<PinState>;

  setImmersive(enabled: boolean): void;
  setKeepAwake(enabled: boolean): void;
  /** Returns false when notification-policy access has not been granted. */
  setDoNotDisturb(enabled: boolean): boolean;

  /** `endsAt` is an absolute epoch timestamp in ms — never a duration. */
  startRestTimer(endsAt: number, label: string, showBubble: boolean): void;
  adjustRestTimer(deltaSec: number): void;
  cancelRestTimer(): void;

  getPermissionStatus(): PermissionStatus;
  openPermissionSettings(kind: PermissionKind): boolean;
}

export default requireNativeModule<GymKioskModule>('GymKiosk');
