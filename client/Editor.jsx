import React, { useRef, useEffect, useState } from "react";
import { X } from "lucide-react";
import { readingError, slots, today } from "../glucose";
import { api } from "./api";

export function Editor({ entry, close, saved }) {
  const dialog = useRef();
  const [error, warn] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    dialog.current.showModal();
  }, []);
  const { id, remove } = entry;
  async function submit(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    const record = {
      day: data.day,
      slot: Number(data.slot),
      value: data.value === "" ? "" : Number(data.value),
    };
    const message = !remove && readingError(record);
    if (message) return warn(message);
    setBusy(true);
    try {
      await api(
        id ? "readings/" + id : "readings",
        remove ? "DELETE" : id ? "PUT" : "POST",
        remove ? undefined : record,
      );
      saved(remove ? null : record.day);
    } catch (e) {
      warn(e.message);
      setBusy(false);
    }
  }
  return (
    <dialog ref={dialog} onCancel={close} aria-labelledby="title">
      <form onSubmit={submit} noValidate>
        <div className="row">
          <h2 id="title">
            {remove ? "Delete reading?" : id ? "Edit reading" : "Add reading"}
          </h2>
          <button type="button" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {remove ? (
          <p>
            Remove {entry.value} mg/dl for {slots[entry.slot]} on {entry.day}?
            This cannot be undone.
          </p>
        ) : (
          <>
            <label>
              Date
              <input
                type="date"
                name="day"
                max={today()}
                defaultValue={entry.day}
              />
            </label>
            <label>
              Time slot
              <select name="slot" defaultValue={entry.slot}>
                {slots.map((s, i) => (
                  <option key={s} value={i}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Glucose (mg/dl)
              <input
                name="value"
                type="number"
                inputMode="numeric"
                placeholder="40 – 600"
                defaultValue={entry.value}
              />
            </label>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <button disabled={busy} className={remove ? "danger" : "primary"}>
          {remove ? "Delete reading" : id ? "Save changes" : "Save reading"}
        </button>
      </form>
    </dialog>
  );
}
