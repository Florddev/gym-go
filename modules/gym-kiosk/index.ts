import { Platform } from 'react-native';

import GymKiosk from './src/GymKioskModule';

export * from './src/GymKiosk.types';
export default GymKiosk;

/** Locking, the rest service and the overlay are Android-only. */
export const isKioskSupported = Platform.OS === 'android';
