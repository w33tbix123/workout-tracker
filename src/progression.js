// ============================================================
// PROGRESSION RULES
// ============================================================

// The strength and progression maths, shared by App.jsx and the yearly
// Wrapped. Pure functions only: no database, no React. The rules
// themselves are documented in CLAUDE.md section 8; ask before changing
// them.

export function parseDecimal(value) {
  if (
    value === "" ||
    value === null ||
    value === undefined
  ) {
    return null;
  }

  const normalized = String(value)
    .replace(",", ".")
    .trim();

  const number = Number(normalized);

  return Number.isFinite(number)
    ? number
    : null;
}

// Blank RIR always means 0 RIR.
export function getRIRValue(value) {
  const parsed = parseDecimal(value);

  return parsed === null
    ? 0
    : parsed;
}

export function calculateE1RM(
  weight,
  reps,
  rir = 0
) {
  const w = parseDecimal(weight);
  const r = parseDecimal(reps);

  if (
    w === null ||
    r === null ||
    w <= 0 ||
    r <= 0
  ) {
    return 0;
  }

  const rirValue = Math.max(
    0,
    getRIRValue(rir)
  );

  const effectiveReps =
    r + rirValue;

  return (
    w *
    (1 + effectiveReps / 30)
  );
}

export function getProgressStatus(percentageChange) {
  const SAME_THRESHOLD = 0.05;

  if (percentageChange > SAME_THRESHOLD) {
    return "improved";
  }

  if (percentageChange < -SAME_THRESHOLD) {
    return "regressed";
  }

  return "same";
}

// The user trains in a fixed rep range. Any time the weight goes UP while
// the reps stay within the working range, that is always counted as
// progression, regardless of what the RIR-adjusted e1RM estimate says.
export const PROGRESSION_REP_MIN = 5;

export const PROGRESSION_REP_MAX = 8;

// Returns the single best set of a list by RIR-adjusted e1RM,
// carrying the raw weight/reps so progression can be judged by load.
// 0 kg (bodyweight) sets count too: their e1RM is 0, so they are ranked
// by reps + RIR (`effectiveReps`) and only win when nothing is loaded.
export function getBestSet(sets = []) {
  let best = null;

  for (const set of sets) {
    const weight = parseDecimal(set.weight);
    const reps = parseDecimal(set.reps);

    if (
      weight === null ||
      reps === null ||
      weight < 0 ||
      reps <= 0
    ) {
      continue;
    }

    const rir = getRIRValue(set.rir);

    const score = calculateE1RM(
      weight,
      reps,
      rir
    );

    const effectiveReps =
      reps + rir;

    if (
      !best ||
      score > best.score ||
      (score === best.score &&
        effectiveReps >
          best.effectiveReps)
    ) {
      best = {
        weight,
        reps,
        score,
        effectiveReps,
      };
    }
  }

  return best;
}

// Decide how an exercise progressed from one performance to the next.
// `current` and `previous` are best-set objects
// { weight, reps, score, effectiveReps }.
// Rule: weight up + reps within working range => always "improved".
// Bodyweight (0 kg) vs bodyweight is judged by reps + RIR; switching
// between bodyweight and loaded is a new baseline (not comparable).
export function resolveExerciseProgress(
  current,
  previous
) {
  if (!previous) {
    return {
      status: "new",
      percentageChange: null,
      source: "new",
    };
  }

  const currentBodyweight =
    current.weight === 0;

  const previousBodyweight =
    previous.weight === 0;

  if (
    currentBodyweight !==
    previousBodyweight
  ) {
    return {
      status: "new",
      percentageChange: null,
      source: "new",
    };
  }

  if (currentBodyweight) {
    const previousReps =
      previous.effectiveReps ??
      previous.reps;

    const currentReps =
      current.effectiveReps ??
      current.reps;

    const repsPct =
      previousReps > 0
        ? ((currentReps -
            previousReps) /
            previousReps) *
          100
        : 0;

    return {
      status:
        getProgressStatus(repsPct),
      percentageChange: repsPct,
      source: "reps",
    };
  }

  const weightUp =
    current.weight > previous.weight;

  const inRange =
    current.reps >=
      PROGRESSION_REP_MIN &&
    current.reps <=
      PROGRESSION_REP_MAX;

  if (
    weightUp &&
    inRange
  ) {
    const weightPct =
      previous.weight > 0
        ? ((current.weight -
            previous.weight) /
            previous.weight) *
          100
        : 0;

    return {
      status: "improved",
      percentageChange: weightPct,
      source: "weight",
    };
  }

  const pct =
    previous.score > 0
      ? ((current.score -
          previous.score) /
          previous.score) *
        100
      : 0;

  return {
    status:
      getProgressStatus(pct),
    percentageChange: pct,
    source: "e1rm",
  };
}

// An exercise is stalled once this many sessions in a row have failed to
// beat its previous level.
export const STALL_SESSION_COUNT = 3;

// Exercises not performed for this long are left out, so an alternative
// or optional exercise that was dropped doesn't stay flagged forever.
export const STALL_RECENT_DAYS = 60;

// Walks one exercise's performances, oldest first (each
// { date, best } with `best` from getBestSet), and counts the sessions
// since it last set a new level.
//
// A session is progress only if it is "improved" (resolveExerciseProgress,
// the same rule History uses) against EVERY earlier level, not just the
// session before. So dipping and climbing back to where you were is not
// progress, and neither is swapping between two loads you have already
// done (100×8 → 102.5×5 → 100×8). Switching between bodyweight and
// loaded starts a new baseline, as it does everywhere else.
export function getStallState(performances) {
  let levels = [];

  let sessionsWithoutProgress = 0;

  let lastProgress = null;

  // How many times a new level was set after the first baseline.
  let progressCount = 0;

  for (const performance of performances) {
    const best = performance.best;

    if (!best) {
      continue;
    }

    const results = levels.map(
      (level) =>
        resolveExerciseProgress(
          best,
          level.best
        )
    );

    const newBaseline =
      !levels.length ||
      results.some(
        (result) =>
          result.status === "new"
      );

    if (newBaseline) {
      levels = [performance];

      sessionsWithoutProgress = 0;

      lastProgress = performance;

      continue;
    }

    if (
      results.every(
        (result) =>
          result.status ===
          "improved"
      )
    ) {
      levels.push(performance);

      progressCount += 1;

      sessionsWithoutProgress = 0;

      lastProgress = performance;

      continue;
    }

    sessionsWithoutProgress += 1;
  }

  return {
    sessionsWithoutProgress,

    stalled:
      sessionsWithoutProgress >=
      STALL_SESSION_COUNT,

    // The performance to beat, and when it was set.
    level:
      lastProgress?.best || null,

    since:
      lastProgress?.date || null,

    progressCount,
  };
}
