// ============================================================
// MUSCLE GROUPS
// ============================================================

// Exercises may carry an explicit `muscleGroup` id (set in the exercise
// editor). When they don't, the group is guessed from the name, so
// exercises created before this field existed, and the program
// templates, need no migration.

export const MUSCLE_GROUPS = [
  { id: "chest", label: "Chest" },
  { id: "back", label: "Back" },
  { id: "shoulders", label: "Shoulders" },
  { id: "biceps", label: "Biceps" },
  { id: "triceps", label: "Triceps" },
  { id: "quads", label: "Quads" },
  { id: "hamstrings", label: "Hamstrings" },
  { id: "glutes", label: "Glutes" },
  { id: "adductors", label: "Adductors" },
  { id: "calves", label: "Calves" },
  { id: "abs", label: "Abs" },
  { id: "other", label: "Other" },
];

// First match wins, so the order matters: "Hamstring Curl" must reach
// hamstrings before the biceps "curl" rule, "Calf Raises" calves before
// the shoulders "raise" rule, "Leg Press" quads before the chest "press"
// rule, and so on.
const NAME_RULES = [
  ["abs", /\babs?\b|crunch|plank|sit-?up|leg raise|oblique/],
  ["calves", /calf|calves/],
  ["adductors", /adduct/],
  ["triceps", /tricep|push-?down|skull|jm press|\bdips?\b|overhead ext/],
  ["glutes", /abduct|glute|hip thrust|kickback|bridge/],
  ["hamstrings", /hamstring|leg curl|rdl|romanian|deadlift|good morning/],
  ["quads", /leg ext|squat|leg press|lunge|quad|step-?up/],
  ["triceps", /extension/],
  ["biceps", /bicep|curl/],
  ["shoulders", /shoulder|lateral|delt|overhead press|\bohp\b|raise|face pull/],
  ["back", /\blats?\b|pull-?down|row|pull-?up|chin-?up|shrug/],
  ["chest", /chest|bench|incline|decline|fly|\bpec|push-?up|press/],
];

export function inferMuscleGroup(name) {
  const text = String(name ?? "")
    .trim()
    .toLowerCase();

  for (const [id, pattern] of NAME_RULES) {
    if (pattern.test(text)) {
      return id;
    }
  }

  return "other";
}

// The explicit choice if there is a valid one, otherwise the guess.
export function getMuscleGroup(exercise) {
  const explicit =
    exercise?.muscleGroup;

  if (
    explicit &&
    MUSCLE_GROUPS.some(
      (group) => group.id === explicit
    )
  ) {
    return explicit;
  }

  return inferMuscleGroup(
    exercise?.name
  );
}

export function getMuscleGroupLabel(id) {
  return (
    MUSCLE_GROUPS.find(
      (group) => group.id === id
    )?.label || "Other"
  );
}
