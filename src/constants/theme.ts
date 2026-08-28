/**
 * GymGo design tokens.
 *
 * Dark-first on purpose: the session screens are read from ~2 m away, in a gym,
 * often under harsh light. Everything here optimises for contrast and glanceability.
 */

export const Colors = {
  /** Page background. */
  bg: '#0B0E14',
  /** Cards, list rows. */
  surface: '#141A24',
  /** Raised elements inside a surface (inputs, steppers). */
  surfaceAlt: '#1D2635',
  border: '#263141',

  text: '#F2F5F9',
  textMuted: '#94A3B8',
  textFaint: '#5A6B82',

  /** Primary action / "effort" state. */
  accent: '#22D3A7',
  onAccent: '#04231C',
  /** Rest state — deliberately a different hue so the phase is readable at a glance. */
  rest: '#4C9AFF',
  onRest: '#04182F',

  danger: '#F0616D',
  warn: '#F5B544',
  success: '#22D3A7',

  /** Full-bleed backgrounds for the two session phases. */
  effortBg: '#0F1A16',
  restBg: '#0D1522',
} as const;

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const Radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  pill: 999,
} as const;

export const FontSize = {
  caption: 12,
  small: 14,
  body: 16,
  title: 20,
  heading: 26,
  display: 44,
  /** Rest countdown / rep counter — must be legible across the room. */
  hero: 88,
} as const;

/** Minimum touch target; session controls are used with chalky, tired hands. */
export const HitSize = 56;

export const MuscleGroups = [
  'pectoraux',
  'dos',
  'épaules',
  'biceps',
  'triceps',
  'avant-bras',
  'quadriceps',
  'ischios',
  'fessiers',
  'mollets',
  'abdominaux',
  'cardio',
] as const;

export type MuscleGroup = (typeof MuscleGroups)[number];

export const Equipments = [
  'barre',
  'haltères',
  'machine',
  'poulie',
  'poids du corps',
  'kettlebell',
  'élastique',
  'autre',
] as const;

export type Equipment = (typeof Equipments)[number];

export const MuscleGroupColors: Record<MuscleGroup, string> = {
  pectoraux: '#F0616D',
  dos: '#4C9AFF',
  épaules: '#F5B544',
  biceps: '#A78BFA',
  triceps: '#C084FC',
  'avant-bras': '#818CF8',
  quadriceps: '#22D3A7',
  ischios: '#2DD4BF',
  fessiers: '#34D399',
  mollets: '#6EE7B7',
  abdominaux: '#FB923C',
  cardio: '#F472B6',
};
