import { eq } from 'drizzle-orm';

import { db } from './client';
import { exercises, settings } from './schema';
import { SEED_EXERCISES } from './seed-exercises';

const SEED_KEY = 'exercise_seed_version';
/** Bump when SEED_EXERCISES gains entries so existing installs get topped up. */
const SEED_VERSION = '1';

/**
 * Idempotent: runs at most once per seed version, and never re-adds a library
 * exercise the user deleted (the version gate, not the name conflict, is what
 * guarantees that).
 */
export function seedExerciseLibrary(): number {
  const current = db.select().from(settings).where(eq(settings.key, SEED_KEY)).get();
  if (current?.value === SEED_VERSION) return 0;

  let inserted = 0;
  db.transaction((tx) => {
    // Chunked to stay well under SQLite's bound-parameter limit.
    for (let i = 0; i < SEED_EXERCISES.length; i += 50) {
      const chunk = SEED_EXERCISES.slice(i, i + 50).map((e) => ({
        name: e.name,
        muscleGroup: e.muscleGroup,
        equipment: e.equipment,
        isCustom: false,
      }));
      const res = tx.insert(exercises).values(chunk).onConflictDoNothing().run();
      inserted += res.changes ?? 0;
    }

    tx.insert(settings)
      .values({ key: SEED_KEY, value: SEED_VERSION })
      .onConflictDoUpdate({ target: settings.key, set: { value: SEED_VERSION } })
      .run();
  });

  return inserted;
}
