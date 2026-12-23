import React, { useState, useEffect } from "react";
import {
  ArrowUpRight,
  ArrowDownRight,
  Activity,
  ListChecks,
  Pencil,
  Trash2,
  Plus,
  Sunrise,
  Coffee,
  Sun,
  Moon,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { slots, today } from "../glucose";
import { api } from "./api";
import { Editor } from "./Editor";
import { Trend } from "./Trend";

const periods = {
  daily: "Daily",
  mtd: "Month to date",
  previous: "Previous month",
};
const icons = [Sunrise, Coffee, Sun, Moon];
const dateLabel = (d) =>
  new Date(d).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
const shift = (day, n) =>
  new Date(Date.parse(day) + 86400000 * n).toISOString().slice(0, 10);
function Stats({ report }) {
  return (
    <div className="stats">
      {[
        ["Average", report.average?.toFixed(1), Activity],
        ["Highest", report.highest, ArrowUpRight],
        ["Lowest", report.lowest, ArrowDownRight],
        ["Readings", report.count, ListChecks],
      ].map(([name, value, Icon], i) => (
        <section key={name}>
          <div>
            <Icon />
            {name}
          </div>
          <strong>{value ?? "–"}</strong>
          <small>
            {i === 3
              ? report.dates[0] === report.dates[1]
                ? "/ 4"
                : "total"
              : "mg/dl"}
          </small>
        </section>
      ))}
    </div>
  );
}
export function Journal() {
  const [day, select] = useState(today),
    [period, choose] = useState("daily"),
    [entry, edit] = useState(null),
    [report, setReport] = useState(null),
    [error, warn] = useState(""),
    [version, reload] = useState(0);
  const daily = period === "daily";
  useEffect(() => {
    let active = true;
    setReport(null);
    warn("");
    api("reports?day=" + day + "&period=" + period)
      .then((r) => {
        if (active) setReport(r);
      })
      .catch((e) => {
        if (active) warn(e.message);
      });
    return () => {
      active = false;
    };
  }, [period, day, version]);
  const firstMissing = slots.findIndex(
    (_, i) => !report?.rows.some((r) => r.slot === i),
  );
  function saved(newDay) {
    edit(null);
    if (newDay) {
      select(newDay);
      choose("daily");
    }
    reload((v) => v + 1);
  }
  return (
    <main className="wrap">
      <div className="row headline">
        <div>
          <h1>Glucose journal</h1>
          <p>Log your readings and explore trends over time.</p>
        </div>
        <button
          className="primary"
          onClick={() =>
            edit({ day, slot: daily && firstMissing >= 0 ? firstMissing : 0 })
          }
        >
          <Plus />
          Add reading
        </button>
      </div>
      <div className="row controls">
        <nav>
          {Object.entries(periods).map(([key, label]) => (
            <button
              key={key}
              aria-pressed={key === period}
              onClick={() => choose(key)}
            >
              {label}
            </button>
          ))}
        </nav>
        <div className="date">
          <button
            aria-label="Previous day"
            disabled={day <= "0001-02-01"}
            onClick={() => select(shift(day, -1))}
          >
            <ChevronLeft />
          </button>
          <input
            aria-label="Report date"
            type="date"
            value={day}
            max={today()}
            min="0001-02-01"
            onChange={(e) => {
              if (e.target.value && e.target.validity.valid)
                select(e.target.value);
            }}
          />
          <button
            aria-label="Next day"
            disabled={day >= today()}
            onClick={() => select(shift(day, 1))}
          >
            <ChevronRight />
          </button>
        </div>
      </div>
      {error ? (
        <p role="alert">
          {error}
          <button onClick={() => reload(version + 1)}>Retry</button>
        </p>
      ) : !report ? (
        <p>Loading readings…</p>
      ) : (
        <>
          <Stats report={report} />
          {!report.count && (
            <section className="empty">
              No readings for this period yet. Add a reading or choose another
              date.
            </section>
          )}
          <div className="panels">
            {report.count > 0 && (
              <Trend
                rows={report.rows}
                daily={daily}
                label={[...new Set(report.dates)].map(dateLabel).join(" – ")}
              />
            )}
            {(daily || report.count > 0) && (
              <section className="list">
                <div className="row">
                  <h2>{daily ? "Daily readings" : "Reading history"}</h2>
                  <small>mg/dl</small>
                </div>
                <div className="scroll">
                  {(daily
                    ? slots.map(
                        (_, slot) =>
                          report.rows.find((r) => r.slot === slot) || {
                            day,
                            slot,
                          },
                      )
                    : [...report.rows].reverse()
                  ).map((r) => {
                    const Icon = icons[r.slot];
                    return (
                      <div className="reading" key={r.day + r.slot}>
                        <i className={"s" + r.slot}>
                          <Icon />
                        </i>
                        <div>
                          {slots[r.slot]}
                          {!daily && <small>{dateLabel(r.day)}</small>}
                        </div>
                        {r.id ? (
                          <>
                            <b>{r.value}</b>
                            <button
                              aria-label={"Edit " + slots[r.slot]}
                              onClick={() => edit(r)}
                            >
                              <Pencil />
                            </button>
                            <button
                              aria-label={"Delete " + slots[r.slot]}
                              onClick={() => edit({ ...r, remove: true })}
                            >
                              <Trash2 />
                            </button>
                          </>
                        ) : (
                          <button className="link" onClick={() => edit(r)}>
                            <Plus />
                            Add
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}
          </div>
        </>
      )}
      {entry && <Editor entry={entry} close={() => edit(null)} saved={saved} />}
    </main>
  );
}
