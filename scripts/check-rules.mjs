// Checks for the pure rules: stalled exercises (src/progression.js) and
// the Wrapped numbers (src/wrappedStats.js), against scenarios worked
// out by hand. Run with: npm run check
const load = (file) => import(new URL(`../src/${file}`, import.meta.url).href);

const { buildWrapped, getWrappedYear } = await load("wrappedStats.js");
const { getBestSet, getStallState } = await load("progression.js");

let failed = 0;
const check = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed += 1;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}: ${JSON.stringify(got)}${ok ? "" : `  (wanted ${JSON.stringify(want)})`}`);
};

// ---- Stall scenarios (same 19 as before) ----
const perf = (list) => list.map(([weight, reps, rir = 0], i) => ({ date: new Date(2026, 8, 1 + i * 3).toISOString(), best: getBestSet([{ weight, reps, rir }]) }));
const stallCases = [
  [[[100, 6], [100, 7], [100, 8], [102.5, 6], [102.5, 7]], 0, false],
  [[[100, 8], [100, 8], [100, 8], [100, 8]], 3, true],
  [[[100, 8], [100, 8], [100, 8]], 2, false],
  [[[100, 7], [100, 8], [100, 8], [100, 8], [100, 8]], 3, true],
  [[[100, 8], [95, 8], [97.5, 8], [100, 8]], 3, true],
  [[[100, 8], [95, 8], [97.5, 8], [100, 8], [100, 9]], 0, false],
  [[[100, 8], [102.5, 5], [100, 8], [102.5, 5], [100, 8]], 3, true],
  [[[100, 8], [102.5, 5]], 0, false],
  [[[100, 8], [102.5, 5], [102.5, 6]], 0, false],
  [[[70, 8, 0], [70, 8, 1]], 0, false],
  [[[100, 8], [110, 3], [105, 6]], 0, false],
  [[[0, 12], [0, 12], [0, 11], [0, 12]], 3, true],
  [[[0, 12], [0, 12], [0, 13]], 0, false],
  [[[0, 12], [0, 12], [0, 12], [0, 12], [10, 8]], 0, false],
  [[[41, 10], [43, 10]], 0, false],
  [[[41, 10], [41, 10], [41, 9], [41, 10]], 3, true],
  [[[100, 8], [97.5, 8], [95, 8], [92.5, 8], [90, 8]], 4, true],
  [[[100, 8]], 0, false],
  [[], 0, false],
];
let stallOk = 0;
for (const [list, streak, stalled] of stallCases) {
  const s = getStallState(perf(list));
  if (s.sessionsWithoutProgress === streak && s.stalled === stalled) stallOk += 1;
}
check("stall scenarios passing", stallOk, stallCases.length);
check("progressCount 100x6,7,8,102.5x6,7", getStallState(perf([[100, 6], [100, 7], [100, 8], [102.5, 6], [102.5, 7]])).progressCount, 4);

// ---- Wrapped window ----
check("1 Dec", getWrappedYear(new Date(2026, 11, 1)), 2026);
check("10 Dec", getWrappedYear(new Date(2026, 11, 10)), 2026);
check("15 Dec", getWrappedYear(new Date(2026, 11, 15)), 2026);
check("31 Dec", getWrappedYear(new Date(2026, 11, 31)), 2026);
check("1 Jan", getWrappedYear(new Date(2027, 0, 1)), 2026);
check("2 Jan", getWrappedYear(new Date(2027, 0, 2)), null);
check("30 Nov", getWrappedYear(new Date(2026, 10, 30)), null);

// ---- A small year ----
const days = [{ id: 1, name: "Upper A" }, { id: 2, name: "Lower A" }];
const exercises = [
  { id: 1, workoutDayId: 1, name: "Flat Chest Press" },
  { id: 2, workoutDayId: 1, name: "Lat Pulldown" },
  { id: 3, workoutDayId: 1, name: "Preacher Curl", alternativeGroup: "g" },
  { id: 4, workoutDayId: 2, name: "Hack Squat" },
  { id: 5, workoutDayId: 2, name: "Calf Raises" },
  { id: 6, workoutDayId: 1, name: "Close Grip Row", optional: true },
];
const sessions = [];
const sets = [];
let setId = 1;
const add = (id, dayId, y, m, d, hour, minutes, order, skipped, lifts) => {
  const started = new Date(y, m, d, hour, 0);
  const done = new Date(started.getTime() + minutes * 60000);
  sessions.push({ id, workoutDayId: dayId, date: done.toISOString(), startedAt: started.toISOString(), completedAt: done.toISOString(), durationSeconds: minutes * 60, skippedExerciseIds: skipped, exerciseOrderKeys: order });
  for (const [exerciseId, weight, reps, rir = 0, note] of lifts) {
    sets.push({ id: setId++, sessionId: id, exerciseId, setNumber: 1, setType: "working", weight, reps, rir, ...(note ? { note } : {}) });
  }
};
// 2026: Mondays 7 Sep, 14 Sep, 21 Sep, 28 Sep (Upper A, 06:00) + Tue 8 Sep, Tue 6 Oct (Lower A, 18:00)
add(1, 1, 2026, 8, 7, 6, 60, ["exercise:2", "exercise:1", "group:g"], [6], [[2, 70, 8], [1, 100, 6], [3, 30, 8, 1]]);
add(2, 2, 2026, 8, 8, 18, 45, ["exercise:4", "exercise:5"], [], [[4, 140, 6], [5, 100, 10]]);
add(3, 1, 2026, 8, 14, 6, 60, ["exercise:2", "exercise:1", "group:g"], [6], [[2, 70, 8], [1, 100, 7], [3, 30, 8, 1]]);
add(4, 1, 2026, 8, 21, 6, 90, ["exercise:1", "exercise:2", "group:g"], [6], [[2, 70, 8], [1, 100, 8, 0, "felt strong"], [3, 30, 7, 1]]);
add(5, 1, 2026, 8, 28, 6, 60, ["exercise:2", "exercise:1", "group:g"], [], [[2, 70, 8], [1, 102.5, 6], [3, 30, 8, 1]]);
add(6, 2, 2026, 9, 6, 18, 45, ["exercise:4", "exercise:5"], [], [[4, 145, 5], [5, 100, 10]]);
// Another year: must be ignored.
add(7, 1, 2025, 5, 2, 6, 200, ["exercise:1"], [], [[1, 300, 20]]);

const historySessions = sessions.map((s) => ({ ...s, progressSummary: { comparableCount: s.id === 5 ? 3 : s.id === 3 ? 3 : 0, overallPercentage: s.id === 5 ? 0.83 : s.id === 3 ? 1.4 : null } }));

const w = buildWrapped({ year: 2026, days, exercises, sessions, sets, historySessions });

check("workouts", w.totals.workouts, 6);
check("seconds", w.totals.seconds, (60 + 45 + 60 + 90 + 60 + 45) * 60);
check("sets", w.totals.sets, 16);
// reps: s1 8+6+8=22, s2 16, s3 8+7+8=23, s4 8+8+7=23, s5 8+6+8=22, s6 15
check("reps", w.totals.reps, 22 + 16 + 23 + 23 + 22 + 15);
// volume: pulldown 70*8*4=2240; chest 600+700+800+615=2715; curl 240+240+210+240=930; squat 840+725=1565; calves 1000+1000=2000
check("volume", w.totals.volume, 2240 + 2715 + 930 + 1565 + 2000);
check("comparison", w.totals.comparison, { count: 7.3, label: "family cars" });
check("longest", [w.totals.longest.seconds, w.totals.longest.dayName], [5400, "Upper A"]);
check("favourite", [w.favourite.name, w.favourite.sessions], ["Flat Chest Press", 4]);
check("favourite top3 length", w.favourite.top.length, 5);
check("opener", w.opener, { name: "Lat Pulldown", count: 3, sessions: 6 });
check("top muscle sets (3-way tie)", w.muscles[0].sets, 4);
check("heaviest", [w.heaviest.name, w.heaviest.weight, w.heaviest.reps], ["Hack Squat", 145, 5]);
// chest: 100x6 -> 102.5x6: weight up in range => +2.5%
check("most improved", [w.mostImproved.name, Number(w.mostImproved.percentage.toFixed(2))], ["Flat Chest Press", 2.5]);
// pulldown 70x8 -> 70x8 = 0%; curl 30x8@1 -> 30x8@1 = 0%. Lowest (first found) is one of them, not chest.
check("least improved is not the winner", w.leastImproved.name !== "Flat Chest Press" && w.leastImproved.percentage === 0, true);
// bests: chest 100x6,7,8,102.5x6 = 3; squat 140x6 -> 145x5 (weight up, 5 reps in range) = 1; others 0
check("personal bests", w.personalBests, { count: 4, topName: "Flat Chest Press", topCount: 3 });
check("best workout", [w.bestWorkout.dayName, w.bestWorkout.percentage], ["Upper A", 1.4]);
check("most skipped", w.mostSkipped, { name: "Close Grip Row", count: 3 });
check("by weekday (Mon first)", w.habits.byWeekday, [4, 2, 0, 0, 0, 0, 0]);
check("favourite weekday", [w.habits.favouriteWeekday, w.habits.favouriteWeekdayCount], [0, 4]);
check("time of day", w.habits.timeOfDay, { label: "Early bird", typicalStart: 360 });
// weeks: 7 Sep, 14 Sep, 21 Sep, 28 Sep, (5 Oct week has Tue 6 Oct) => 5 in a row
check("streak", [w.habits.streakWeeks, w.habits.weeksTrained], [5, 5]);
check("busiest month", [w.habits.busiestMonth, w.habits.busiestMonthCount], [8, 5]);
// failure: everything except the 4 curl sets (rir 1)
check("effort", [w.effort.failureSets, w.effort.notes, Number(w.effort.averageRIR.toFixed(2))], [12, 1, 0.25]);
check("lifter type", w.lifterType.title, "The Grinder");
check("too few workouts", buildWrapped({ year: 2025, days, exercises, sessions, sets, historySessions }), null);

console.log(failed ? `${failed} FAILED` : "all passed");
process.exit(failed ? 1 : 0);
