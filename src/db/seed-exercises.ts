import type { Equipment, MuscleGroup } from '@/constants/theme';

export type SeedExercise = {
  name: string;
  muscleGroup: MuscleGroup;
  equipment: Equipment;
};

/**
 * Bundled exercise library. Inserted once, on first launch.
 * Creating a program from an empty database is a dead end, so this ships with the app.
 */
export const SEED_EXERCISES: SeedExercise[] = [
  // Pectoraux
  { name: 'Développé couché barre', muscleGroup: 'pectoraux', equipment: 'barre' },
  { name: 'Développé couché haltères', muscleGroup: 'pectoraux', equipment: 'haltères' },
  { name: 'Développé incliné barre', muscleGroup: 'pectoraux', equipment: 'barre' },
  { name: 'Développé incliné haltères', muscleGroup: 'pectoraux', equipment: 'haltères' },
  { name: 'Développé décliné barre', muscleGroup: 'pectoraux', equipment: 'barre' },
  { name: 'Développé machine convergente', muscleGroup: 'pectoraux', equipment: 'machine' },
  { name: 'Écarté haltères', muscleGroup: 'pectoraux', equipment: 'haltères' },
  { name: 'Écarté poulie vis-à-vis', muscleGroup: 'pectoraux', equipment: 'poulie' },
  { name: 'Pec-deck', muscleGroup: 'pectoraux', equipment: 'machine' },
  { name: 'Pompes', muscleGroup: 'pectoraux', equipment: 'poids du corps' },
  { name: 'Pompes surélevées', muscleGroup: 'pectoraux', equipment: 'poids du corps' },
  { name: 'Dips pectoraux', muscleGroup: 'pectoraux', equipment: 'poids du corps' },
  { name: 'Pull-over haltère', muscleGroup: 'pectoraux', equipment: 'haltères' },

  // Dos
  { name: 'Tractions pronation', muscleGroup: 'dos', equipment: 'poids du corps' },
  { name: 'Tractions supination', muscleGroup: 'dos', equipment: 'poids du corps' },
  { name: 'Tractions assistées machine', muscleGroup: 'dos', equipment: 'machine' },
  { name: 'Tirage vertical poulie haute', muscleGroup: 'dos', equipment: 'poulie' },
  { name: 'Tirage vertical prise serrée', muscleGroup: 'dos', equipment: 'poulie' },
  { name: 'Tirage horizontal poulie basse', muscleGroup: 'dos', equipment: 'poulie' },
  { name: 'Rowing barre', muscleGroup: 'dos', equipment: 'barre' },
  { name: 'Rowing haltère unilatéral', muscleGroup: 'dos', equipment: 'haltères' },
  { name: 'Rowing T-bar', muscleGroup: 'dos', equipment: 'barre' },
  { name: 'Rowing machine', muscleGroup: 'dos', equipment: 'machine' },
  { name: 'Soulevé de terre', muscleGroup: 'dos', equipment: 'barre' },
  { name: 'Soulevé de terre roumain', muscleGroup: 'dos', equipment: 'barre' },
  { name: 'Pull-over poulie haute', muscleGroup: 'dos', equipment: 'poulie' },
  { name: 'Shrugs barre', muscleGroup: 'dos', equipment: 'barre' },
  { name: 'Shrugs haltères', muscleGroup: 'dos', equipment: 'haltères' },
  { name: 'Extension lombaire au banc', muscleGroup: 'dos', equipment: 'poids du corps' },

  // Épaules
  { name: 'Développé militaire barre', muscleGroup: 'épaules', equipment: 'barre' },
  { name: 'Développé haltères assis', muscleGroup: 'épaules', equipment: 'haltères' },
  { name: 'Développé Arnold', muscleGroup: 'épaules', equipment: 'haltères' },
  { name: 'Développé épaules machine', muscleGroup: 'épaules', equipment: 'machine' },
  { name: 'Élévations latérales haltères', muscleGroup: 'épaules', equipment: 'haltères' },
  { name: 'Élévations latérales poulie', muscleGroup: 'épaules', equipment: 'poulie' },
  { name: 'Élévations frontales', muscleGroup: 'épaules', equipment: 'haltères' },
  { name: 'Oiseau haltères', muscleGroup: 'épaules', equipment: 'haltères' },
  { name: 'Reverse pec-deck', muscleGroup: 'épaules', equipment: 'machine' },
  { name: 'Face pull', muscleGroup: 'épaules', equipment: 'poulie' },
  { name: 'Rowing menton', muscleGroup: 'épaules', equipment: 'barre' },

  // Biceps
  { name: 'Curl barre EZ', muscleGroup: 'biceps', equipment: 'barre' },
  { name: 'Curl barre droite', muscleGroup: 'biceps', equipment: 'barre' },
  { name: 'Curl haltères', muscleGroup: 'biceps', equipment: 'haltères' },
  { name: 'Curl marteau', muscleGroup: 'biceps', equipment: 'haltères' },
  { name: 'Curl incliné', muscleGroup: 'biceps', equipment: 'haltères' },
  { name: 'Curl pupitre', muscleGroup: 'biceps', equipment: 'barre' },
  { name: 'Curl poulie basse', muscleGroup: 'biceps', equipment: 'poulie' },
  { name: 'Curl concentration', muscleGroup: 'biceps', equipment: 'haltères' },
  { name: 'Curl araignée', muscleGroup: 'biceps', equipment: 'haltères' },

  // Triceps
  { name: 'Barre au front', muscleGroup: 'triceps', equipment: 'barre' },
  { name: 'Extension poulie haute corde', muscleGroup: 'triceps', equipment: 'poulie' },
  { name: 'Extension poulie haute barre', muscleGroup: 'triceps', equipment: 'poulie' },
  { name: 'Dips barres parallèles', muscleGroup: 'triceps', equipment: 'poids du corps' },
  { name: 'Dips entre deux bancs', muscleGroup: 'triceps', equipment: 'poids du corps' },
  { name: 'Extension nuque haltère', muscleGroup: 'triceps', equipment: 'haltères' },
  { name: 'Kickback haltère', muscleGroup: 'triceps', equipment: 'haltères' },
  { name: 'Développé couché prise serrée', muscleGroup: 'triceps', equipment: 'barre' },

  // Avant-bras
  { name: 'Curl poignets barre', muscleGroup: 'avant-bras', equipment: 'barre' },
  { name: 'Curl poignets inversé', muscleGroup: 'avant-bras', equipment: 'barre' },
  { name: "Marche du fermier", muscleGroup: 'avant-bras', equipment: 'haltères' },

  // Quadriceps
  { name: 'Squat barre', muscleGroup: 'quadriceps', equipment: 'barre' },
  { name: 'Front squat', muscleGroup: 'quadriceps', equipment: 'barre' },
  { name: 'Squat gobelet', muscleGroup: 'quadriceps', equipment: 'kettlebell' },
  { name: 'Presse à cuisses', muscleGroup: 'quadriceps', equipment: 'machine' },
  { name: 'Hack squat', muscleGroup: 'quadriceps', equipment: 'machine' },
  { name: 'Leg extension', muscleGroup: 'quadriceps', equipment: 'machine' },
  { name: 'Fentes marchées', muscleGroup: 'quadriceps', equipment: 'haltères' },
  { name: 'Fentes bulgares', muscleGroup: 'quadriceps', equipment: 'haltères' },
  { name: 'Montées sur banc', muscleGroup: 'quadriceps', equipment: 'haltères' },
  { name: 'Sissy squat', muscleGroup: 'quadriceps', equipment: 'poids du corps' },

  // Ischios
  { name: 'Leg curl allongé', muscleGroup: 'ischios', equipment: 'machine' },
  { name: 'Leg curl assis', muscleGroup: 'ischios', equipment: 'machine' },
  { name: 'Soulevé de terre jambes tendues', muscleGroup: 'ischios', equipment: 'barre' },
  { name: 'Good morning', muscleGroup: 'ischios', equipment: 'barre' },
  { name: 'Nordic curl', muscleGroup: 'ischios', equipment: 'poids du corps' },

  // Fessiers
  { name: 'Hip thrust barre', muscleGroup: 'fessiers', equipment: 'barre' },
  { name: 'Hip thrust machine', muscleGroup: 'fessiers', equipment: 'machine' },
  { name: 'Abduction machine', muscleGroup: 'fessiers', equipment: 'machine' },
  { name: 'Kickback poulie', muscleGroup: 'fessiers', equipment: 'poulie' },
  { name: 'Pont fessier au sol', muscleGroup: 'fessiers', equipment: 'poids du corps' },

  // Mollets
  { name: 'Mollets debout machine', muscleGroup: 'mollets', equipment: 'machine' },
  { name: 'Mollets assis machine', muscleGroup: 'mollets', equipment: 'machine' },
  { name: 'Mollets à la presse', muscleGroup: 'mollets', equipment: 'machine' },
  { name: 'Mollets une jambe haltère', muscleGroup: 'mollets', equipment: 'haltères' },

  // Abdominaux
  { name: 'Crunch au sol', muscleGroup: 'abdominaux', equipment: 'poids du corps' },
  { name: 'Crunch poulie haute', muscleGroup: 'abdominaux', equipment: 'poulie' },
  { name: 'Relevé de jambes suspendu', muscleGroup: 'abdominaux', equipment: 'poids du corps' },
  { name: 'Relevé de jambes au banc', muscleGroup: 'abdominaux', equipment: 'poids du corps' },
  { name: 'Gainage planche', muscleGroup: 'abdominaux', equipment: 'poids du corps' },
  { name: 'Gainage latéral', muscleGroup: 'abdominaux', equipment: 'poids du corps' },
  { name: 'Russian twist', muscleGroup: 'abdominaux', equipment: 'haltères' },
  { name: 'Roue abdominale', muscleGroup: 'abdominaux', equipment: 'autre' },
  { name: 'Mountain climbers', muscleGroup: 'abdominaux', equipment: 'poids du corps' },
  { name: 'Hollow hold', muscleGroup: 'abdominaux', equipment: 'poids du corps' },

  // Cardio
  { name: 'Tapis de course', muscleGroup: 'cardio', equipment: 'machine' },
  { name: 'Vélo elliptique', muscleGroup: 'cardio', equipment: 'machine' },
  { name: 'Rameur', muscleGroup: 'cardio', equipment: 'machine' },
  { name: 'Vélo assis', muscleGroup: 'cardio', equipment: 'machine' },
  { name: 'Assault bike', muscleGroup: 'cardio', equipment: 'machine' },
  { name: 'Corde à sauter', muscleGroup: 'cardio', equipment: 'autre' },
  { name: 'Marche inclinée', muscleGroup: 'cardio', equipment: 'machine' },
];
