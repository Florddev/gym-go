/** Result of `ActivityManager.getLockTaskModeState()`. */
export type PinState =
  /** Not pinned. */
  | 'none'
  /** Screen pinning — the user can still escape with back + overview. */
  | 'pinned'
  /** Full lock task (device owner) — only the app can release it. */
  | 'locked';

export type PermissionKind =
  | 'notifications'
  | 'exactAlarm'
  | 'fullScreenIntent'
  | 'overlay'
  | 'dnd'
  | 'screenPinning';

export type PermissionStatus = {
  notifications: boolean;
  exactAlarm: boolean;
  fullScreenIntent: boolean;
  overlay: boolean;
  dnd: boolean;
};

export type GymKioskEvents = {
  /** Emitted when the pinning state changes — notably when the user escapes it. */
  onPinStateChanged: (event: { state: PinState }) => void;
  /** The rest alarm fired. */
  onRestFinished: () => void;
  /** Rest was extended from the notification. */
  onRestAdjusted: (event: { endsAt: number }) => void;
  /** Rest was skipped from the notification. */
  onRestSkipped: () => void;
};
