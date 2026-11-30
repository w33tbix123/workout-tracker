import {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  DownloadSimple,
  Export,
  X,
} from "@phosphor-icons/react";

// ============================================================
// WRAPPED: the story slides
// ============================================================

// Full-screen, tap-through recap of one year, built from the object
// buildWrapped() returns (src/wrappedStats.js). One stat per slide; a
// slide is left out when its stat is missing. The last slide can be
// shared as a picture.

const WEEKDAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const NUMBER_FORMAT =
  new Intl.NumberFormat("en-GB", {
    maximumFractionDigits: 1,
  });

const DAY_MONTH_FORMAT =
  new Intl.DateTimeFormat("en-ZA", {
    day: "numeric",
    month: "short",
  });

function formatNumber(value) {
  return NUMBER_FORMAT.format(
    value
  );
}

function formatWhole(value) {
  return NUMBER_FORMAT.format(
    Math.round(value)
  );
}

function formatDayMonth(dateString) {
  return DAY_MONTH_FORMAT.format(
    new Date(dateString)
  );
}

// "42 h 15 min", or "45 min" under an hour.
function formatTraining(seconds) {
  const minutes = Math.round(
    seconds / 60
  );

  const hours = Math.floor(
    minutes / 60
  );

  if (hours === 0) {
    return `${minutes} min`;
  }

  return `${formatWhole(
    hours
  )} h ${minutes % 60} min`;
}

// Tonnes once the kilograms get unwieldy.
function splitWeight(kilograms) {
  if (kilograms >= 20000) {
    return {
      value: kilograms / 1000,
      unit: "tonnes",
      format: (value) =>
        formatNumber(
          Math.round(value * 10) /
            10
        ),
    };
  }

  return {
    value: kilograms,
    unit: "kg",
    format: formatWhole,
  };
}

function formatWeight(kilograms) {
  const weight =
    splitWeight(kilograms);

  return `${weight.format(
    weight.value
  )} ${weight.unit}`;
}

function formatClock(minutes) {
  const hours = Math.floor(
    minutes / 60
  );

  return `${String(hours).padStart(
    2,
    "0"
  )}:${String(
    minutes % 60
  ).padStart(2, "0")}`;
}

function formatLift(best) {
  return `${best.weight} kg × ${best.reps}`;
}

function formatChange(percentage) {
  return `${
    percentage > 0 ? "+" : ""
  }${percentage.toFixed(1)}%`;
}

function prefersReducedMotion() {
  return (
    typeof window !==
      "undefined" &&
    window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches
  );
}

// A number that counts up to its value when its slide appears.
function CountUp({
  value,
  format = formatWhole,
}) {
  const [
    shown,
    setShown,
  ] = useState(() =>
    prefersReducedMotion()
      ? value
      : 0
  );

  useEffect(() => {
    if (prefersReducedMotion()) {
      return undefined;
    }

    const duration = 900;

    const start =
      performance.now();

    let frame;

    function tick(now) {
      const progress = Math.min(
        1,
        (now - start) / duration
      );

      // Ease-out, so it settles onto the final number.
      setShown(
        value *
          (1 -
            Math.pow(
              1 - progress,
              3
            ))
      );

      if (progress < 1) {
        frame =
          requestAnimationFrame(
            tick
          );
      }
    }

    frame =
      requestAnimationFrame(tick);

    return () =>
      cancelAnimationFrame(frame);
  }, [value]);

  return format(shown);
}

// ---- Slides ---------------------------------------------------------

// Each slide is { key, tone, content }. Tones only pick the slide's
// colour: coral, green, blue or yellow, the app's own palette.
function buildSlides(data) {
  const slides = [];

  const {
    totals,
    habits,
    effort,
  } = data;

  slides.push({
    key: "intro",
    tone: "coral",
    content: (
      <>
        <img
          className="wrapped-logo"
          src={`${import.meta.env.BASE_URL}pwa-192x192.png`}
          alt=""
        />

        <p className="wrapped-hero text">
          Your {data.year} Wrapped
        </p>

        <p className="wrapped-caption">
          Every workout you logged this year, added up.
        </p>

        <p className="wrapped-hint">
          Tap to continue
        </p>
      </>
    ),
  });

  slides.push({
    key: "workouts",
    tone: "coral",
    content: (
      <>
        <p className="wrapped-kicker">
          You showed up for
        </p>

        <p className="wrapped-hero">
          <CountUp
            value={
              totals.workouts
            }
          />
        </p>

        <p className="wrapped-unit">
          workouts
        </p>

        <p className="wrapped-caption">
          Spread across{" "}
          {habits.weeksTrained}{" "}
          {habits.weeksTrained ===
          1
            ? "week"
            : "weeks"}
          {totals.seconds > 0
            ? `, with ${formatTraining(
                totals.seconds
              )} of training on the clock.`
            : "."}
        </p>

        {totals.longest && (
          <p className="wrapped-detail">
            Longest session:{" "}
            {formatTraining(
              totals.longest
                .seconds
            )}
            ,{" "}
            {
              totals.longest
                .dayName
            }{" "}
            on{" "}
            {formatDayMonth(
              totals.longest.date
            )}
            .
          </p>
        )}
      </>
    ),
  });

  if (totals.volume > 0) {
    const weight = splitWeight(
      totals.volume
    );

    slides.push({
      key: "volume",
      tone: "blue",
      content: (
        <>
          <p className="wrapped-kicker">
            Altogether you lifted
          </p>

          <p className="wrapped-hero">
            <CountUp
              value={weight.value}
              format={
                weight.format
              }
            />
          </p>

          <p className="wrapped-unit">
            {weight.unit}
          </p>

          {totals.comparison && (
            <p className="wrapped-caption">
              That is about{" "}
              {formatNumber(
                totals.comparison
                  .count
              )}{" "}
              {
                totals.comparison
                  .label
              }
              .
            </p>
          )}

          <p className="wrapped-detail">
            {formatWhole(
              totals.sets
            )}{" "}
            sets and{" "}
            {formatWhole(
              totals.reps
            )}{" "}
            reps across{" "}
            {totals.exercises}{" "}
            exercises.
          </p>
        </>
      ),
    });
  }

  slides.push({
    key: "favourite",
    tone: "green",
    content: (
      <>
        <p className="wrapped-kicker">
          Your favourite exercise
        </p>

        <p className="wrapped-hero text">
          {data.favourite.name}
        </p>

        <p className="wrapped-caption">
          It was in{" "}
          {data.favourite.sessions}{" "}
          of your{" "}
          {totals.workouts}{" "}
          workouts.
        </p>

        {data.favourite.top
          .length > 1 && (
          <ol className="wrapped-list">
            {data.favourite.top.map(
              (entry, index) => (
                <li
                  key={entry.name}
                >
                  <span className="wrapped-list-rank">
                    {index + 1}
                  </span>

                  <span className="wrapped-list-name">
                    {entry.name}
                  </span>

                  <span className="wrapped-list-value">
                    {
                      entry.sessions
                    }
                  </span>
                </li>
              )
            )}
          </ol>
        )}
      </>
    ),
  });

  if (data.opener) {
    slides.push({
      key: "opener",
      tone: "yellow",
      content: (
        <>
          <p className="wrapped-kicker">
            Your opening move
          </p>

          <p className="wrapped-hero text">
            {data.opener.name}
          </p>

          <p className="wrapped-caption">
            You started{" "}
            {data.opener.count} of{" "}
            {data.opener.sessions}{" "}
            workouts with it.
          </p>
        </>
      ),
    });
  }

  if (data.muscles.length) {
    const topMuscles =
      data.muscles.slice(0, 4);

    slides.push({
      key: "muscles",
      tone: "coral",
      content: (
        <>
          <p className="wrapped-kicker">
            Your most trained muscle
          </p>

          <p className="wrapped-hero text">
            {topMuscles[0].label}
          </p>

          <p className="wrapped-caption">
            {formatWhole(
              topMuscles[0].sets
            )}{" "}
            sets,{" "}
            {Math.round(
              topMuscles[0].share *
                100
            )}
            % of everything you did.
          </p>

          <div className="wrapped-bars">
            {topMuscles.map(
              (muscle) => (
                <div
                  className="wrapped-bar-row"
                  key={muscle.id}
                >
                  <span>
                    {muscle.label}
                  </span>

                  <div className="wrapped-bar-track">
                    <div
                      className="wrapped-bar-fill"
                      style={{
                        width: `${
                          (muscle.share /
                            topMuscles[0]
                              .share) *
                          100
                        }%`,
                      }}
                    />
                  </div>

                  <span className="wrapped-bar-value">
                    {Math.round(
                      muscle.share *
                        100
                    )}
                    %
                  </span>
                </div>
              )
            )}
          </div>
        </>
      ),
    });
  }

  if (data.heaviest) {
    slides.push({
      key: "heaviest",
      tone: "blue",
      content: (
        <>
          <p className="wrapped-kicker">
            Your heaviest lift
          </p>

          <p className="wrapped-hero">
            <CountUp
              value={
                data.heaviest.weight
              }
              format={formatNumber}
            />
          </p>

          <p className="wrapped-unit">
            kg
          </p>

          <p className="wrapped-caption">
            For {data.heaviest.reps}{" "}
            {data.heaviest.reps ===
            1
              ? "rep"
              : "reps"}{" "}
            on{" "}
            {data.heaviest.name},{" "}
            {formatDayMonth(
              data.heaviest.date
            )}
            .
          </p>
        </>
      ),
    });
  }

  if (data.mostImproved) {
    slides.push({
      key: "most-improved",
      tone: "green",
      content: (
        <>
          <p className="wrapped-kicker">
            Your most improved
            exercise
          </p>

          <p className="wrapped-hero text">
            {
              data.mostImproved
                .name
            }
          </p>

          <p className="wrapped-unit">
            {formatChange(
              data.mostImproved
                .percentage
            )}
          </p>

          <p className="wrapped-caption">
            From{" "}
            {formatLift(
              data.mostImproved
                .from
            )}{" "}
            to{" "}
            {formatLift(
              data.mostImproved.to
            )}
            {data.mostImproved
              .dayName
              ? ` on ${data.mostImproved.dayName}`
              : ""}
            .
          </p>
        </>
      ),
    });
  }

  if (data.leastImproved) {
    slides.push({
      key: "least-improved",
      tone: "yellow",
      content: (
        <>
          <p className="wrapped-kicker">
            Your most stubborn
            exercise
          </p>

          <p className="wrapped-hero text">
            {
              data.leastImproved
                .name
            }
          </p>

          <p className="wrapped-unit">
            {formatChange(
              data.leastImproved
                .percentage
            )}
          </p>

          <p className="wrapped-caption">
            {formatLift(
              data.leastImproved
                .from
            )}{" "}
            at the start,{" "}
            {formatLift(
              data.leastImproved.to
            )}{" "}
            now, over{" "}
            {
              data.leastImproved
                .sessions
            }
            {data.leastImproved
              .dayName
              ? ` ${data.leastImproved.dayName}`
              : ""}{" "}
            sessions. One to go
            after next year.
          </p>
        </>
      ),
    });
  }

  if (data.personalBests) {
    slides.push({
      key: "bests",
      tone: "green",
      content: (
        <>
          <p className="wrapped-kicker">
            You set a new best
          </p>

          <p className="wrapped-hero">
            <CountUp
              value={
                data.personalBests
                  .count
              }
            />
          </p>

          <p className="wrapped-unit">
            {data.personalBests
              .count === 1
              ? "time"
              : "times"}
          </p>

          <p className="wrapped-caption">
            {
              data.personalBests
                .topName
            }{" "}
            led the way with{" "}
            {
              data.personalBests
                .topCount
            }
            .
          </p>
        </>
      ),
    });
  }

  if (data.bestWorkout) {
    slides.push({
      key: "best-workout",
      tone: "coral",
      content: (
        <>
          <p className="wrapped-kicker">
            Your best workout
          </p>

          <p className="wrapped-hero">
            {formatChange(
              data.bestWorkout
                .percentage
            )}
          </p>

          <p className="wrapped-caption">
            {
              data.bestWorkout
                .dayName
            }{" "}
            on{" "}
            {formatDayMonth(
              data.bestWorkout.date
            )}
            , your biggest jump on
            the session before.
          </p>
        </>
      ),
    });
  }

  const busiestDay = Math.max(
    ...habits.byWeekday
  );

  slides.push({
    key: "day",
    tone: "blue",
    content: (
      <>
        <p className="wrapped-kicker">
          Your training day
        </p>

        <p className="wrapped-hero text">
          {
            WEEKDAYS[
              habits
                .favouriteWeekday
            ]
          }
        </p>

        <div
          className="wrapped-week"
          aria-hidden
        >
          {habits.byWeekday.map(
            (count, index) => (
              <div
                className={`wrapped-week-day ${
                  index ===
                  habits.favouriteWeekday
                    ? "top"
                    : ""
                }`}
                key={
                  WEEKDAYS[index]
                }
              >
                <div className="wrapped-week-track">
                  <div
                    className="wrapped-week-fill"
                    style={{
                      height: `${
                        (count /
                          busiestDay) *
                        100
                      }%`,
                    }}
                  />
                </div>

                <span>
                  {WEEKDAYS[
                    index
                  ].charAt(0)}
                </span>
              </div>
            )
          )}
        </div>

        <p className="wrapped-caption">
          {
            habits.favouriteWeekdayCount
          }{" "}
          of your workouts landed
          on a{" "}
          {
            WEEKDAYS[
              habits
                .favouriteWeekday
            ]
          }
          .
        </p>

        {habits.timeOfDay && (
          <p className="wrapped-detail">
            {
              habits.timeOfDay
                .label
            }
            : you usually start
            around{" "}
            {formatClock(
              habits.timeOfDay
                .typicalStart
            )}
            .
          </p>
        )}
      </>
    ),
  });

  slides.push({
    key: "streak",
    tone: "green",
    content: (
      <>
        <p className="wrapped-kicker">
          Your longest streak
        </p>

        <p className="wrapped-hero">
          <CountUp
            value={
              habits.streakWeeks
            }
          />
        </p>

        <p className="wrapped-unit">
          {habits.streakWeeks ===
          1
            ? "week"
            : "weeks in a row"}
        </p>

        <p className="wrapped-caption">
          {
            MONTHS[
              habits.busiestMonth
            ]
          }{" "}
          was your busiest month,
          with{" "}
          {
            habits.busiestMonthCount
          }{" "}
          workouts.
        </p>
      </>
    ),
  });

  slides.push({
    key: "effort",
    tone: "coral",
    content: (
      <>
        <p className="wrapped-kicker">
          How hard you pushed
        </p>

        <p className="wrapped-hero">
          <CountUp
            value={Math.round(
              effort.failureShare *
                100
            )}
          />
          %
        </p>

        <p className="wrapped-unit">
          of sets to failure
        </p>

        <p className="wrapped-caption">
          {formatWhole(
            effort.failureSets
          )}{" "}
          sets with nothing left in
          the tank. Your average
          was{" "}
          {effort.averageRIR.toFixed(
            1
          )}{" "}
          reps in reserve.
        </p>

        {effort.notes > 0 && (
          <p className="wrapped-detail">
            You left{" "}
            {effort.notes}{" "}
            {effort.notes === 1
              ? "note"
              : "notes"}{" "}
            for your future self.
          </p>
        )}
      </>
    ),
  });

  if (data.mostSkipped) {
    slides.push({
      key: "skipped",
      tone: "yellow",
      content: (
        <>
          <p className="wrapped-kicker">
            The one you dodged
          </p>

          <p className="wrapped-hero text">
            {
              data.mostSkipped
                .name
            }
          </p>

          <p className="wrapped-caption">
            Skipped{" "}
            {
              data.mostSkipped
                .count
            }{" "}
            times. It noticed.
          </p>
        </>
      ),
    });
  }

  slides.push({
    key: "type",
    tone: "coral",
    content: (
      <>
        <p className="wrapped-kicker">
          Your lifter type
        </p>

        <p className="wrapped-hero text">
          {data.lifterType.title}
        </p>

        <p className="wrapped-caption">
          {data.lifterType.reason}
        </p>
      </>
    ),
  });

  return slides;
}

// The rows on the summary slide and in the shared picture.
function buildSummaryRows(data) {
  return [
    {
      label: "Workouts",
      value: formatWhole(
        data.totals.workouts
      ),
    },

    data.totals.volume > 0 && {
      label: "Weight lifted",
      value: formatWeight(
        data.totals.volume
      ),
    },

    {
      label: "Favourite exercise",
      value: data.favourite.name,
    },

    data.heaviest && {
      label: "Heaviest lift",
      value: `${formatLift(
        data.heaviest
      )}, ${data.heaviest.name}`,
    },

    data.mostImproved && {
      label: "Most improved",
      value: `${
        data.mostImproved.name
      } ${formatChange(
        data.mostImproved
          .percentage
      )}`,
    },

    {
      label: "Longest streak",
      value: `${
        data.habits.streakWeeks
      } ${
        data.habits
          .streakWeeks === 1
          ? "week"
          : "weeks"
      }`,
    },
  ].filter(Boolean);
}

// ---- Shared picture -----------------------------------------------------

const IMAGE_FONT =
  '-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif';

function loadImage(source) {
  return new Promise(
    (resolve) => {
      const image = new Image();

      image.onload = () =>
        resolve(image);

      // The picture is still worth sharing without the logo.
      image.onerror = () =>
        resolve(null);

      image.src = source;
    }
  );
}

// Shrinks the text until it fits the width.
function fitFont(
  context,
  text,
  weight,
  size,
  maxWidth
) {
  let current = size;

  context.font = `${weight} ${current}px ${IMAGE_FONT}`;

  while (
    current > 28 &&
    context.measureText(text)
      .width > maxWidth
  ) {
    current -= 2;

    context.font = `${weight} ${current}px ${IMAGE_FONT}`;
  }

  return current;
}

// Draws the summary as a 1080 × 1920 picture (story-shaped, so it fits
// a WhatsApp or Instagram status) and returns it as a PNG file.
async function renderWrappedImage(
  data
) {
  const width = 1080;

  const height = 1920;

  const margin = 90;

  const canvas =
    document.createElement(
      "canvas"
    );

  canvas.width = width;

  canvas.height = height;

  const context =
    canvas.getContext("2d");

  context.fillStyle = "#08080b";

  context.fillRect(
    0,
    0,
    width,
    height
  );

  const glow =
    context.createRadialGradient(
      width * 0.9,
      0,
      0,
      width * 0.9,
      0,
      height * 0.55
    );

  glow.addColorStop(
    0,
    "rgba(239, 130, 120, 0.34)"
  );

  glow.addColorStop(
    1,
    "rgba(239, 130, 120, 0)"
  );

  context.fillStyle = glow;

  context.fillRect(
    0,
    0,
    width,
    height
  );

  const logo = await loadImage(
    `${import.meta.env.BASE_URL}pwa-512x512.png`
  );

  if (logo) {
    context.drawImage(
      logo,
      margin,
      140,
      150,
      150
    );
  }

  context.textBaseline =
    "alphabetic";

  context.fillStyle = "#f6f6f8";

  context.font = `800 104px ${IMAGE_FONT}`;

  context.fillText(
    `${data.year} Wrapped`,
    margin,
    430
  );

  context.fillStyle = "#8e9099";

  context.font = `600 40px ${IMAGE_FONT}`;

  context.fillText(
    "WBX Workout Planner",
    margin,
    496
  );

  let y = 640;

  for (const row of buildSummaryRows(
    data
  )) {
    context.fillStyle = "#8e9099";

    context.font = `600 38px ${IMAGE_FONT}`;

    context.fillText(
      row.label,
      margin,
      y
    );

    context.fillStyle = "#f6f6f8";

    fitFont(
      context,
      row.value,
      800,
      66,
      width - margin * 2
    );

    context.fillText(
      row.value,
      margin,
      y + 76
    );

    y += 170;
  }

  context.fillStyle = "#8e9099";

  context.font = `600 38px ${IMAGE_FONT}`;

  context.fillText(
    "Lifter type",
    margin,
    height - 250
  );

  context.fillStyle = "#ef8278";

  fitFont(
    context,
    data.lifterType.title,
    800,
    96,
    width - margin * 2
  );

  context.fillText(
    data.lifterType.title,
    margin,
    height - 150
  );

  const blob = await new Promise(
    (resolve) =>
      canvas.toBlob(
        resolve,
        "image/png"
      )
  );

  if (!blob) {
    return null;
  }

  return new File(
    [blob],
    `wbx-wrapped-${data.year}.png`,
    {
      type: "image/png",
    }
  );
}

function canShareFile(file) {
  return (
    !!file &&
    typeof navigator.share ===
      "function" &&
    typeof navigator.canShare ===
      "function" &&
    navigator.canShare({
      files: [file],
    })
  );
}

function downloadFile(file) {
  const url =
    URL.createObjectURL(file);

  const link =
    document.createElement("a");

  link.href = url;

  link.download = file.name;

  document.body.appendChild(link);

  link.click();

  document.body.removeChild(link);

  URL.revokeObjectURL(url);
}

// ---- The story --------------------------------------------------------------

export function WrappedStory({
  data,
  onClose,
}) {
  const slides = useMemo(
    () => [
      ...buildSlides(data),
      {
        key: "summary",
        tone: "coral",
        content: null,
      },
    ],
    [data]
  );

  const [
    index,
    setIndex,
  ] = useState(0);

  // Drawn as soon as the story opens, so that tapping Share can open
  // the share sheet straight away (iPhone only allows it right after a
  // tap).
  const [
    shareFile,
    setShareFile,
  ] = useState(null);

  const lastIndex =
    slides.length - 1;

  useEffect(() => {
    let cancelled = false;

    renderWrappedImage(data)
      .then((file) => {
        if (!cancelled) {
          setShareFile(file);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [data]);

  // The page behind must not scroll, and the keyboard works too.
  useEffect(() => {
    const previousOverflow =
      document.body.style
        .overflow;

    document.body.style.overflow =
      "hidden";

    function onKeyDown(event) {
      if (
        event.key === "Escape"
      ) {
        onClose();
      }

      if (
        event.key ===
        "ArrowRight"
      ) {
        setIndex((current) =>
          Math.min(
            lastIndex,
            current + 1
          )
        );
      }

      if (
        event.key === "ArrowLeft"
      ) {
        setIndex((current) =>
          Math.max(
            0,
            current - 1
          )
        );
      }
    }

    document.addEventListener(
      "keydown",
      onKeyDown
    );

    return () => {
      document.body.style.overflow =
        previousOverflow;

      document.removeEventListener(
        "keydown",
        onKeyDown
      );
    };
  }, [lastIndex, onClose]);

  async function share() {
    if (!shareFile) {
      return;
    }

    if (
      !canShareFile(shareFile)
    ) {
      downloadFile(shareFile);

      return;
    }

    try {
      await navigator.share({
        files: [shareFile],
        title: `My ${data.year} Wrapped`,
      });
    } catch (error) {
      // Closing the share sheet is not an error.
      if (
        error?.name !==
        "AbortError"
      ) {
        downloadFile(shareFile);
      }
    }
  }

  const slide = slides[index];

  const sharing =
    canShareFile(shareFile);

  return (
    <div
      className="wrapped-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={`${data.year} Wrapped`}
    >
      <div
        className={`wrapped-stage tone-${slide.tone}`}
      >
        <div
          className="wrapped-progress"
          aria-hidden
        >
          {slides.map(
            (item, position) => (
              <span
                key={item.key}
                className={
                  position <= index
                    ? "seen"
                    : ""
                }
              />
            )
          )}
        </div>

        <button
          className="wrapped-close"
          aria-label="Close Wrapped"
          onClick={onClose}
        >
          <X
            size={20}
            weight="bold"
            aria-hidden
          />
        </button>

        <button
          className="wrapped-zone previous"
          aria-label="Previous slide"
          disabled={index === 0}
          onClick={() =>
            setIndex(index - 1)
          }
        />

        <button
          className="wrapped-zone next"
          aria-label="Next slide"
          disabled={
            index === lastIndex
          }
          onClick={() =>
            setIndex(index + 1)
          }
        />

        <div
          className="wrapped-slide"
          key={slide.key}
          aria-live="polite"
        >
          {slide.key ===
          "summary" ? (
            <>
              <p className="wrapped-kicker">
                Your {data.year} in
                numbers
              </p>

              <dl className="wrapped-summary">
                {buildSummaryRows(
                  data
                ).map((row) => (
                  <div
                    key={row.label}
                  >
                    <dt>
                      {row.label}
                    </dt>

                    <dd>
                      {row.value}
                    </dd>
                  </div>
                ))}

                <div className="type">
                  <dt>
                    Lifter type
                  </dt>

                  <dd>
                    {
                      data.lifterType
                        .title
                    }
                  </dd>
                </div>
              </dl>

              <div className="wrapped-actions">
                <button
                  className="wrapped-share-button"
                  disabled={
                    !shareFile
                  }
                  onClick={share}
                >
                  {sharing ? (
                    <Export
                      size={18}
                      weight="bold"
                      aria-hidden
                    />
                  ) : (
                    <DownloadSimple
                      size={18}
                      weight="bold"
                      aria-hidden
                    />
                  )}

                  {sharing
                    ? "Share"
                    : "Save picture"}
                </button>

                <button
                  className="wrapped-done-button"
                  onClick={onClose}
                >
                  Done
                </button>
              </div>
            </>
          ) : (
            slide.content
          )}
        </div>
      </div>
    </div>
  );
}
