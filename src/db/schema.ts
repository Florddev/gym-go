import { relations, sql } from 'drizzle-orm';
import { index, integer, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

/** Kinds of planned set. A warmup does not deserve a 3-minute rest. */
export const SET_KINDS = ['warmup', 'work', 'failure'] as const;
export type SetKind = (typeof SET_KINDS)[number];

export const SESSION_STATUSES = ['active', 'completed', 'aborted'] as const;
export type SessionStatus = (typeof SESSION_STATUSES)[number];

const timestamp = (name: string) => integer(name, { mode: 'timestamp_ms' });

// ---------------------------------------------------------------------------
// Exercise library
// ---------------------------------------------------------------------------

export const exercises = sqliteTable(
  'exercises',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    name: text('name').notNull(),
    muscleGroup: text('muscle_group').notNull(),
    equipment: text('equipment').notNull().default('autre'),
    /** false for the bundled library, true for user-created entries. */
    isCustom: integer('is_custom', { mode: 'boolean' }).notNull().default(false),
    instructions: text('instructions'),
    mediaUri: text('media_uri'),
    createdAt: timestamp('created_at')
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
  },
  (t) => [uniqueIndex('exercises_name_unique').on(t.name), index('exercises_muscle_idx').on(t.muscleGroup)],
);

// ---------------------------------------------------------------------------
// Programs → workouts → exercises → planned sets
// ---------------------------------------------------------------------------

export const programs = sqliteTable('programs', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  description: text('description'),
  /** Per-program kiosk toggle: "gym" mode locks the phone, "home" mode does not. */
  lockEnabled: integer('lock_enabled', { mode: 'boolean' }).notNull().default(true),
  createdAt: timestamp('created_at')
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
  archivedAt: timestamp('archived_at'),
});

export const workouts = sqliteTable(
  'workouts',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    programId: integer('program_id')
      .notNull()
      .references(() => programs.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    orderIndex: integer('order_index').notNull().default(0),
    /** Fallback rest used when an exercise does not override it. */
    defaultRestSec: integer('default_rest_sec').notNull().default(90),
    notes: text('notes'),
  },
  (t) => [index('workouts_program_idx').on(t.programId, t.orderIndex)],
);

export const workoutExercises = sqliteTable(
  'workout_exercises',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    workoutId: integer('workout_id')
      .notNull()
      .references(() => workouts.id, { onDelete: 'cascade' }),
    exerciseId: integer('exercise_id')
      .notNull()
      .references(() => exercises.id, { onDelete: 'restrict' }),
    orderIndex: integer('order_index').notNull().default(0),
    /** null → inherit workouts.defaultRestSec. */
    restSec: integer('rest_sec'),
    /** Exercises sharing a group letter ("A", "B"…) run as a superset: no rest between them. */
    supersetGroup: text('superset_group'),
    notes: text('notes'),
  },
  (t) => [index('workout_exercises_workout_idx').on(t.workoutId, t.orderIndex)],
);

/**
 * One row per set — not a `setCount` column. This is what makes pyramids
 * ("12/10/8") and per-set rest overrides expressible at all.
 */
export const plannedSets = sqliteTable(
  'planned_sets',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    workoutExerciseId: integer('workout_exercise_id')
      .notNull()
      .references(() => workoutExercises.id, { onDelete: 'cascade' }),
    orderIndex: integer('order_index').notNull().default(0),
    targetReps: integer('target_reps').notNull().default(10),
    targetWeight: real('target_weight'),
    kind: text('kind').notNull().default('work').$type<SetKind>(),
    /** null → inherit the exercise's rest. */
    restSecOverride: integer('rest_sec_override'),
  },
  (t) => [index('planned_sets_exercise_idx').on(t.workoutExerciseId, t.orderIndex)],
);

// ---------------------------------------------------------------------------
// Session history
// ---------------------------------------------------------------------------

export const sessions = sqliteTable(
  'sessions',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    workoutId: integer('workout_id').references(() => workouts.id, { onDelete: 'set null' }),
    /** Denormalised so history survives the workout being renamed or deleted. */
    workoutName: text('workout_name').notNull(),
    programName: text('program_name'),
    startedAt: timestamp('started_at').notNull(),
    endedAt: timestamp('ended_at'),
    status: text('status').notNull().default('active').$type<SessionStatus>(),
    /** Serialised engine snapshot — the crash/kill resume point. */
    state: text('state'),
  },
  (t) => [index('sessions_started_idx').on(t.startedAt), index('sessions_status_idx').on(t.status)],
);

export const sessionSets = sqliteTable(
  'session_sets',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    sessionId: integer('session_id')
      .notNull()
      .references(() => sessions.id, { onDelete: 'cascade' }),
    exerciseId: integer('exercise_id').references(() => exercises.id, { onDelete: 'set null' }),
    /** Denormalised for the same reason as sessions.workoutName. */
    exerciseName: text('exercise_name').notNull(),
    workoutExerciseId: integer('workout_exercise_id'),
    plannedSetId: integer('planned_set_id'),
    orderIndex: integer('order_index').notNull().default(0),
    kind: text('kind').notNull().default('work').$type<SetKind>(),
    targetReps: integer('target_reps'),
    actualReps: integer('actual_reps'),
    actualWeight: real('actual_weight'),
    /** Rate of perceived exertion, 6–10. Optional. */
    rpe: real('rpe'),
    completedAt: timestamp('completed_at'),
    restTakenSec: integer('rest_taken_sec'),
  },
  (t) => [
    index('session_sets_session_idx').on(t.sessionId, t.orderIndex),
    index('session_sets_exercise_idx').on(t.exerciseId, t.completedAt),
  ],
);

// ---------------------------------------------------------------------------
// Key/value settings
// ---------------------------------------------------------------------------

export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});

// ---------------------------------------------------------------------------
// Relations (for drizzle's relational query API)
// ---------------------------------------------------------------------------

export const programsRelations = relations(programs, ({ many }) => ({
  workouts: many(workouts),
}));

export const workoutsRelations = relations(workouts, ({ one, many }) => ({
  program: one(programs, { fields: [workouts.programId], references: [programs.id] }),
  exercises: many(workoutExercises),
}));

export const workoutExercisesRelations = relations(workoutExercises, ({ one, many }) => ({
  workout: one(workouts, { fields: [workoutExercises.workoutId], references: [workouts.id] }),
  exercise: one(exercises, { fields: [workoutExercises.exerciseId], references: [exercises.id] }),
  sets: many(plannedSets),
}));

export const plannedSetsRelations = relations(plannedSets, ({ one }) => ({
  workoutExercise: one(workoutExercises, {
    fields: [plannedSets.workoutExerciseId],
    references: [workoutExercises.id],
  }),
}));

export const sessionsRelations = relations(sessions, ({ many }) => ({
  sets: many(sessionSets),
}));

export const sessionSetsRelations = relations(sessionSets, ({ one }) => ({
  session: one(sessions, { fields: [sessionSets.sessionId], references: [sessions.id] }),
  exercise: one(exercises, { fields: [sessionSets.exerciseId], references: [exercises.id] }),
}));

export type Exercise = typeof exercises.$inferSelect;
export type Program = typeof programs.$inferSelect;
export type Workout = typeof workouts.$inferSelect;
export type WorkoutExercise = typeof workoutExercises.$inferSelect;
export type PlannedSet = typeof plannedSets.$inferSelect;
export type Session = typeof sessions.$inferSelect;
export type SessionSet = typeof sessionSets.$inferSelect;
