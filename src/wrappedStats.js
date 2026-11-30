// ============================================================
// WRAPPED: the end-of-year recap
// ============================================================

// Turns one calendar year of this phone's own history into the numbers
// the Wrapped slides show (src/Wrapped.jsx). Pure functions: plain
// arrays in, a plain object out, nothing stored and nothing sent
// anywhere. Every stat is optional; a slide is skipped when its stat
// is null.

import {
  getBestSet,
  getRIRValue,
  getStallState,
  parseDecimal,
  resolveExerciseProgress,
} from "./progression.js";

import {
  getMuscleGroup,
  getMuscleGroupLabel,
} from "./muscleGroups.js";

// Fewer workouts than this in the year and there is nothing worth
// wrapping yet.
export const WRAPPED_MIN_WORKOUTS = 3;

// "Most improved" and "most stubborn" need a few sessions of an
// exercise before first-vs-latest means anything.
const MIN_SESSIONS_TO_RANK = 3;

const DAY_MS = 86400000;

const WEEK_MS = 7 * DAY_MS;

// The year whose Wrapped is on show today: 15 December to 1 January,
// or null the rest of the year. On 1 January it is still last year's.
export function getWrappedYear(
  now = new Date()
) {
  const month = now.getMonth();

  const day = now.getDate();

  if (month === 11 && day >= 15) {
    return now.getFullYear();
  }

  if (month === 0 && day === 1) {
    return now.getFullYear() - 1;
  }

  return null;
}

// Things to measure the year's total weight against, lightest first.
const WEIGHT_COMPARISONS = [
  { kg: 450, one: "grand piano", many: "grand pianos" },
  { kg: 1300, one: "family car", many: "family cars" },
  { kg: 6000, one: "African elephant", many: "African elephants" },
  { kg: 12000, one: "double-decker bus", many: "double-decker buses" },
  { kg: 140000, one: "blue whale", many: "blue whales" },
  { kg: 204000, one: "Statue of Liberty", many: "Statues of Liberty" },
  { kg: 10100000, one: "Eiffel Tower", many: "Eiffel Towers" },
];

// The biggest thing the total still outweighs at least twice, so the
// answer reads "9 elephants" rather than "0.4 whales".
function compareWeight(totalKg) {
  if (totalKg < WEIGHT_COMPARISONS[0].kg) {
    return null;
  }

  let chosen = WEIGHT_COMPARISONS[0];

  for (const item of WEIGHT_COMPARISONS) {
    if (totalKg / item.kg >= 2) {
      chosen = item;
    }
  }

  const count = totalKg / chosen.kg;

  const rounded =
    count >= 10
      ? Math.round(count)
      : Math.round(count * 10) / 10;

  return {
    count: rounded,
    label:
      rounded === 1
        ? chosen.one
        : chosen.many,
  };
}

function nameKey(name) {
  return String(name ?? "")
    .trim()
    .toLowerCase();
}

// Monday 00:00 (local time) of the week a date falls in.
function weekStart(dateString) {
  const date = new Date(dateString);

  const midnight = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate()
  );

  const daysSinceMonday =
    (midnight.getDay() + 6) % 7;

  midnight.setDate(
    midnight.getDate() -
      daysSinceMonday
  );

  return midnight.getTime();
}

function median(values) {
  if (!values.length) {
    return null;
  }

  const sorted = [...values].sort(
    (a, b) => a - b
  );

  const middle = Math.floor(
    sorted.length / 2
  );

  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] +
        sorted[middle]) /
        2;
}

// Entry with the highest value of `score`, or null for an empty list.
function maxBy(list, score) {
  let best = null;

  let bestScore = -Infinity;

  for (const item of list) {
    const value = score(item);

    if (value > bestScore) {
      best = item;

      bestScore = value;
    }
  }

  return best;
}

const TIME_OF_DAY = [
  { until: 9, id: "early", label: "Early bird" },
  { until: 12, id: "morning", label: "Morning lifter" },
  { until: 17, id: "afternoon", label: "Afternoon lifter" },
  { until: 21, id: "evening", label: "Evening lifter" },
  { until: 24, id: "night", label: "Night owl" },
];

// The label on the last slide: whichever trait stands out most against
// its own threshold, or the all-rounder when none does.
function pickLifterType(traits) {
  const candidates = [
    {
      title: "The Machine",
      reason: `${traits.streakWeeks} weeks in a row without missing one.`,
      strength:
        traits.streakWeeks / 8,
    },
    {
      title: "The Early Bird",
      reason:
        "Most of your workouts were under way before 9 in the morning.",
      strength:
        traits.earlyShare / 0.6,
    },
    {
      title: "The Night Owl",
      reason:
        "Most of your workouts started after 9 at night.",
      strength:
        traits.nightShare / 0.5,
    },
    {
      title: "The Grinder",
      reason: `${Math.round(
        traits.failureShare * 100
      )}% of your sets went all the way to failure.`,
      strength:
        traits.failureShare / 0.6,
    },
    {
      title: "The Record Chaser",
      reason: `You beat your best ${Math.round(
        traits.bestRate * 100
      )}% of the times you repeated an exercise.`,
      strength:
        traits.bestRate / 0.5,
    },
    {
      title: "The Specialist",
      reason: `${traits.topMuscleLabel} took ${Math.round(
        traits.topMuscleShare * 100
      )}% of your sets.`,
      strength:
        traits.topMuscleShare /
        0.3,
    },
    {
      title: "The Marathoner",
      reason: `Your average workout ran ${Math.round(
        traits.averageMinutes
      )} minutes.`,
      strength:
        traits.averageMinutes / 85,
    },
  ].filter(
    (candidate) =>
      Number.isFinite(
        candidate.strength
      ) &&
      candidate.strength >= 1
  );

  const winner = maxBy(
    candidates,
    (candidate) =>
      candidate.strength
  );

  if (winner) {
    return {
      title: winner.title,
      reason: winner.reason,
    };
  }

  return {
    title: "The All-Rounder",
    reason:
      "No single habit defines you. You just keep showing up and doing all of it.",
  };
}

// `historySessions` is App.jsx's History list (each session with its
// progressSummary), reused for "best workout" so that number matches
// what History shows.
export function buildWrapped({
  year,
  days,
  exercises,
  sessions,
  sets,
  historySessions,
}) {
  const yearSessions = sessions
    .filter(
      (session) =>
        new Date(
          session.date
        ).getFullYear() === year
    )
    .sort(
      (a, b) =>
        new Date(a.date) -
        new Date(b.date)
    );

  if (
    yearSessions.length <
    WRAPPED_MIN_WORKOUTS
  ) {
    return null;
  }

  const sessionById = new Map(
    yearSessions.map((session) => [
      session.id,
      session,
    ])
  );

  // Archived exercises included: they were still lifted this year.
  const exerciseById = new Map(
    exercises.map((exercise) => [
      exercise.id,
      exercise,
    ])
  );

  const dayById = new Map(
    days.map((day) => [
      day.id,
      day,
    ])
  );

  // The year's valid sets, each with its numbers already parsed.
  const yearSets = [];

  for (const set of sets) {
    const session =
      sessionById.get(
        set.sessionId
      );

    const exercise =
      exerciseById.get(
        set.exerciseId
      );

    const weight = parseDecimal(
      set.weight
    );

    const reps = parseDecimal(
      set.reps
    );

    if (
      !session ||
      !exercise ||
      weight === null ||
      reps === null ||
      weight < 0 ||
      reps <= 0
    ) {
      continue;
    }

    yearSets.push({
      set,
      session,
      exercise,
      weight,
      reps,
      rir: getRIRValue(set.rir),
      key: nameKey(exercise.name),
    });
  }

  if (!yearSets.length) {
    return null;
  }

  // ---- Totals ---------------------------------------------------

  const durations = yearSessions
    .map((session) =>
      Number(
        session.durationSeconds
      )
    )
    .filter(
      (seconds) =>
        Number.isFinite(seconds) &&
        seconds > 0
    );

  const totalSeconds =
    durations.reduce(
      (total, seconds) =>
        total + seconds,
      0
    );

  const totalReps = yearSets.reduce(
    (total, item) =>
      total + item.reps,
    0
  );

  const totalVolume =
    yearSets.reduce(
      (total, item) =>
        total +
        item.weight * item.reps,
      0
    );

  const longestSession = maxBy(
    yearSessions.filter(
      (session) =>
        Number(
          session.durationSeconds
        ) > 0
    ),
    (session) =>
      Number(
        session.durationSeconds
      )
  );

  // ---- Per exercise (same name on two days counts as one) --------

  // key -> { name, sessionIds, setCount, bySession: sessionId -> sets }
  const byName = new Map();

  for (const item of yearSets) {
    let entry = byName.get(
      item.key
    );

    if (!entry) {
      entry = {
        name: item.exercise.name.trim(),
        archived:
          !!item.exercise.archived,
        setCount: 0,
        bySession: new Map(),
      };

      byName.set(item.key, entry);
    }

    // Prefer the spelling of an exercise still in the program.
    if (
      entry.archived &&
      !item.exercise.archived
    ) {
      entry.name =
        item.exercise.name.trim();

      entry.archived = false;
    }

    entry.setCount += 1;

    const list =
      entry.bySession.get(
        item.session.id
      );

    if (list) {
      list.push(item.set);
    } else {
      entry.bySession.set(
        item.session.id,
        [item.set]
      );
    }
  }

  const exerciseEntries = [
    ...byName.values(),
  ];

  const ranked = [
    ...exerciseEntries,
  ].sort(
    (a, b) =>
      b.bySession.size -
        a.bySession.size ||
      b.setCount - a.setCount ||
      a.name.localeCompare(b.name)
  );

  const favourite = {
    name: ranked[0].name,
    sessions:
      ranked[0].bySession.size,
    top: ranked
      .slice(0, 5)
      .map((entry) => ({
        name: entry.name,
        sessions:
          entry.bySession.size,
      })),
  };

  // ---- Opening move ------------------------------------------------

  // The first exercise in each workout's saved order that was actually
  // performed. Imported baseline sessions have no order and are left
  // out.
  const exerciseIdsBySession =
    new Map();

  for (const item of yearSets) {
    let ids =
      exerciseIdsBySession.get(
        item.session.id
      );

    if (!ids) {
      ids = new Set();

      exerciseIdsBySession.set(
        item.session.id,
        ids
      );
    }

    ids.add(item.exercise.id);
  }

  const openerCounts = new Map();

  let openerSessions = 0;

  for (const session of yearSessions) {
    const performed =
      exerciseIdsBySession.get(
        session.id
      );

    if (!performed) {
      continue;
    }

    let opener = null;

    for (const orderKey of session.exerciseOrderKeys ||
      []) {
      const [kind, value] =
        String(orderKey).split(
          /:(.*)/
        );

      opener =
        [...performed]
          .map((id) =>
            exerciseById.get(id)
          )
          .find((exercise) =>
            kind === "group"
              ? exercise.alternativeGroup ===
                value
              : String(
                  exercise.id
                ) === value
          ) || null;

      if (opener) {
        break;
      }
    }

    if (!opener) {
      continue;
    }

    openerSessions += 1;

    const key = nameKey(
      opener.name
    );

    openerCounts.set(
      key,
      (openerCounts.get(key) ||
        0) + 1
    );
  }

  const openerTop = maxBy(
    [...openerCounts],
    ([, count]) => count
  );

  const opener =
    openerTop && openerTop[1] >= 2
      ? {
          name:
            byName.get(
              openerTop[0]
            )?.name ||
            openerTop[0],
          count: openerTop[1],
          sessions:
            openerSessions,
        }
      : null;

  // ---- Muscle groups -------------------------------------------------

  const muscleSets = new Map();

  for (const item of yearSets) {
    const group = getMuscleGroup(
      item.exercise
    );

    muscleSets.set(
      group,
      (muscleSets.get(group) ||
        0) + 1
    );
  }

  const muscles = [...muscleSets]
    .map(([id, count]) => ({
      id,
      label:
        getMuscleGroupLabel(id),
      sets: count,
      share:
        count / yearSets.length,
    }))
    .sort(
      (a, b) => b.sets - a.sets
    );

  // ---- Heaviest lift ---------------------------------------------------

  const heaviestItem = maxBy(
    yearSets.filter(
      (item) => item.weight > 0
    ),
    (item) =>
      item.weight * 1000 +
      item.reps
  );

  const heaviest = heaviestItem
    ? {
        name: heaviestItem.exercise.name.trim(),
        weight:
          heaviestItem.weight,
        reps: heaviestItem.reps,
        date: heaviestItem.session
          .date,
      }
    : null;

  // ---- Per exercise record: improvement and new bests --------------------

  // Judged per exercise record (so per workout day), the way History and
  // the stall flags are: the same exercise done second on one day and
  // fifth on another is not the same lift, and comparing one day's first
  // session with the other day's latest would invent a change.
  const setsByExerciseId =
    new Map();

  for (const item of yearSets) {
    let bySession =
      setsByExerciseId.get(
        item.exercise.id
      );

    if (!bySession) {
      bySession = new Map();

      setsByExerciseId.set(
        item.exercise.id,
        bySession
      );
    }

    const list = bySession.get(
      item.session.id
    );

    if (list) {
      list.push(item.set);
    } else {
      bySession.set(
        item.session.id,
        [item.set]
      );
    }
  }

  const changes = [];

  let personalBestCount = 0;

  // Times an exercise was done after its first session of the year,
  // i.e. the chances there were to set a new best.
  let bestChances = 0;

  const bestsByName = new Map();

  for (const [
    exerciseId,
    bySession,
  ] of setsByExerciseId) {
    const exercise =
      exerciseById.get(
        exerciseId
      );

    const performances = [
      ...bySession,
    ]
      .map(
        ([
          sessionId,
          sessionSets,
        ]) => ({
          date: sessionById.get(
            sessionId
          ).date,
          best: getBestSet(
            sessionSets
          ),
        })
      )
      .filter(
        (performance) =>
          performance.best
      )
      .sort(
        (a, b) =>
          new Date(a.date) -
          new Date(b.date)
      );

    if (!performances.length) {
      continue;
    }

    const { progressCount } =
      getStallState(performances);

    personalBestCount +=
      progressCount;

    bestChances +=
      performances.length - 1;

    const key = nameKey(
      exercise.name
    );

    bestsByName.set(
      key,
      (bestsByName.get(key) ||
        0) + progressCount
    );

    // First session of the year against the latest.
    if (
      performances.length <
      MIN_SESSIONS_TO_RANK
    ) {
      continue;
    }

    const first = performances[0];

    const latest =
      performances[
        performances.length - 1
      ];

    const result =
      resolveExerciseProgress(
        latest.best,
        first.best
      );

    if (
      result.percentageChange ===
      null
    ) {
      continue;
    }

    changes.push({
      name: exercise.name.trim(),
      dayName:
        dayById.get(
          exercise.workoutDayId
        )?.name || "",
      percentage:
        result.percentageChange,
      status: result.status,
      from: first.best,
      to: latest.best,
      sessions:
        performances.length,
    });
  }

  const topChange = maxBy(
    changes,
    (change) => change.percentage
  );

  const mostImproved =
    topChange?.status ===
    "improved"
      ? topChange
      : null;

  const bottomChange = maxBy(
    changes,
    (change) => -change.percentage
  );

  // Only worth a slide when it is a different exercise from the winner.
  const leastImproved =
    bottomChange &&
    bottomChange !== topChange &&
    bottomChange.name !==
      topChange.name
      ? bottomChange
      : null;

  const topBests = maxBy(
    [...bestsByName],
    ([, count]) => count
  );

  const personalBests =
    personalBestCount > 0
      ? {
          count:
            personalBestCount,
          topName:
            byName.get(
              topBests[0]
            )?.name || "",
          topCount: topBests[1],
        }
      : null;

  // ---- Best workout --------------------------------------------------------

  const bestSession = maxBy(
    (historySessions || []).filter(
      (session) =>
        sessionById.has(
          session.id
        ) &&
        session.progressSummary
          ?.comparableCount > 0 &&
        Number.isFinite(
          session.progressSummary
            .overallPercentage
        )
    ),
    (session) =>
      session.progressSummary
        .overallPercentage
  );

  const bestWorkout =
    bestSession &&
    bestSession.progressSummary
      .overallPercentage > 0.05
      ? {
          dayName:
            dayById.get(
              bestSession.workoutDayId
            )?.name || "Workout",
          date: bestSession.date,
          percentage:
            bestSession
              .progressSummary
              .overallPercentage,
        }
      : null;

  // ---- Most skipped ----------------------------------------------------------

  const skipCounts = new Map();

  for (const session of yearSessions) {
    for (const exerciseId of session.skippedExerciseIds ||
      []) {
      const exercise =
        exerciseById.get(
          exerciseId
        );

      if (!exercise) {
        continue;
      }

      const key = nameKey(
        exercise.name
      );

      const entry =
        skipCounts.get(key) || {
          name: exercise.name.trim(),
          count: 0,
        };

      entry.count += 1;

      skipCounts.set(key, entry);
    }
  }

  const topSkipped = maxBy(
    [...skipCounts.values()],
    (entry) => entry.count
  );

  const mostSkipped =
    topSkipped &&
    topSkipped.count >= 2
      ? topSkipped
      : null;

  // ---- Habits -------------------------------------------------------------------

  // Monday first.
  const byWeekday = [
    0, 0, 0, 0, 0, 0, 0,
  ];

  const byMonth = new Array(
    12
  ).fill(0);

  const startMinutes = [];

  const timeCounts = new Map();

  for (const session of yearSessions) {
    const date = new Date(
      session.date
    );

    byWeekday[
      (date.getDay() + 6) % 7
    ] += 1;

    byMonth[date.getMonth()] += 1;

    if (session.startedAt) {
      const started = new Date(
        session.startedAt
      );

      startMinutes.push(
        started.getHours() * 60 +
          started.getMinutes()
      );

      const slot =
        TIME_OF_DAY.find(
          (item) =>
            started.getHours() <
            item.until
        );

      timeCounts.set(
        slot.id,
        (timeCounts.get(
          slot.id
        ) || 0) + 1
      );
    }
  }

  const favouriteWeekday =
    byWeekday.indexOf(
      Math.max(...byWeekday)
    );

  const busiestMonth =
    byMonth.indexOf(
      Math.max(...byMonth)
    );

  const topTime = maxBy(
    [...timeCounts],
    ([, count]) => count
  );

  const timeOfDay = topTime
    ? {
        label: TIME_OF_DAY.find(
          (item) =>
            item.id === topTime[0]
        ).label,
        // Minutes after midnight of a typical start.
        typicalStart: Math.round(
          median(startMinutes)
        ),
      }
    : null;

  // Longest run of weeks in a row with at least one workout.
  const weeks = [
    ...new Set(
      yearSessions.map(
        (session) =>
          weekStart(session.date)
      )
    ),
  ].sort((a, b) => a - b);

  let streakWeeks = 1;

  let run = 1;

  for (
    let index = 1;
    index < weeks.length;
    index += 1
  ) {
    // Rounded, so a daylight-saving week still counts as one week.
    const gap = Math.round(
      (weeks[index] -
        weeks[index - 1]) /
        WEEK_MS
    );

    run = gap === 1 ? run + 1 : 1;

    streakWeeks = Math.max(
      streakWeeks,
      run
    );
  }

  // ---- Effort ---------------------------------------------------------------------

  const failureSets =
    yearSets.filter(
      (item) => item.rir === 0
    ).length;

  const notes = yearSets.filter(
    (item) =>
      String(
        item.set.note ?? ""
      ).trim() !== ""
  ).length;

  const averageRIR =
    yearSets.reduce(
      (total, item) =>
        total + item.rir,
      0
    ) / yearSets.length;

  // ---- Lifter type ------------------------------------------------------------------

  const timed = startMinutes.length;

  const lifterType =
    pickLifterType({
      streakWeeks,
      earlyShare: timed
        ? (timeCounts.get(
            "early"
          ) || 0) / timed
        : 0,
      nightShare: timed
        ? (timeCounts.get(
            "night"
          ) || 0) / timed
        : 0,
      failureShare:
        failureSets /
        yearSets.length,
      bestRate: bestChances
        ? personalBestCount /
          bestChances
        : 0,
      topMuscleLabel:
        muscles[0].label,
      topMuscleShare:
        muscles[0].share,
      averageMinutes:
        durations.length
          ? totalSeconds /
            durations.length /
            60
          : 0,
    });

  return {
    year,

    totals: {
      workouts:
        yearSessions.length,
      seconds: totalSeconds,
      averageSeconds:
        durations.length
          ? totalSeconds /
            durations.length
          : 0,
      sets: yearSets.length,
      reps: totalReps,
      volume: totalVolume,
      comparison:
        compareWeight(totalVolume),
      exercises:
        exerciseEntries.length,
      firstDate:
        yearSessions[0].date,
      longest: longestSession
        ? {
            seconds: Number(
              longestSession.durationSeconds
            ),
            date: longestSession.date,
            dayName:
              dayById.get(
                longestSession.workoutDayId
              )?.name || "Workout",
          }
        : null,
    },

    favourite,

    opener,

    muscles,

    heaviest,

    mostImproved,

    leastImproved,

    personalBests,

    bestWorkout,

    mostSkipped,

    habits: {
      byWeekday,
      favouriteWeekday,
      favouriteWeekdayCount:
        byWeekday[
          favouriteWeekday
        ],
      timeOfDay,
      streakWeeks,
      weeksTrained: weeks.length,
      busiestMonth,
      busiestMonthCount:
        byMonth[busiestMonth],
    },

    effort: {
      failureSets,
      failureShare:
        failureSets /
        yearSets.length,
      averageRIR,
      notes,
    },

    lifterType,
  };
}

// For looking at Wrapped outside its dates (testing, or showing someone):
// open the site with ?wrapped or ?wrapped=2026 on the end of the address.
export function getWrappedPreviewYear(
  search,
  now = new Date()
) {
  const params =
    new URLSearchParams(
      search || ""
    );

  if (!params.has("wrapped")) {
    return null;
  }

  const year = Number(
    params.get("wrapped")
  );

  return Number.isInteger(year) &&
    year > 2000
    ? year
    : now.getFullYear();
}
