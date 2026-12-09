import { useId } from "react";

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * A time of day as two (or three) drop-downs, so it follows the 12/24-hour setting; the browser's
 * own time input follows the device's locale instead. Minutes go in fives, plus whatever was set.
 * With `optional`, the hour list starts with a "—" for no time.
 */
export function TimeField({
  label,
  value,
  onChange,
  clock,
  optional = false,
  invalid = false,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  clock: "12" | "24";
  optional?: boolean;
  invalid?: boolean;
}) {
  const id = useId();
  const [h, m] = value ? value.split(":").map(Number) : [NaN, NaN];
  const set = (hh: number, mm: number) => onChange(`${pad(hh)}:${pad(mm)}`);
  const minutes = Array.from({ length: 12 }, (_, i) => i * 5);
  if (!isNaN(m) && !minutes.includes(m)) minutes.push(m), minutes.sort((a, b) => a - b);
  const twelve = clock === "12";
  const pm = h >= 12;
  const hours = twelve ? [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] : Array.from({ length: 24 }, (_, i) => i);
  const shownHour = isNaN(h) ? "" : String(twelve ? h % 12 : h);
  return (
    <span className={`time-field${invalid ? " invalid" : ""}`} role="group" aria-labelledby={id}>
      <span id={id} className="time-field-label">
        {label}
      </span>
      <span className="time-field-inputs">
        <select
          aria-label={`${label}, hour`}
          value={shownHour}
          onChange={(e) => {
            if (e.target.value === "") return onChange("");
            const v = Number(e.target.value);
            set(twelve ? (v % 12) + (pm ? 12 : 0) : v, isNaN(m) ? 0 : m);
          }}
        >
          {optional && <option value="">—</option>}
          {hours.map((x) => (
            <option key={x} value={String(twelve ? x % 12 : x)}>
              {twelve ? x : pad(x)}
            </option>
          ))}
        </select>
        <span aria-hidden="true">:</span>
        <select aria-label={`${label}, minutes`} value={isNaN(m) ? "" : String(m)} disabled={isNaN(h)} onChange={(e) => set(h, Number(e.target.value))}>
          {isNaN(m) && <option value="">—</option>}
          {minutes.map((x) => (
            <option key={x} value={String(x)}>
              {pad(x)}
            </option>
          ))}
        </select>
        {twelve && (
          <select aria-label={`${label}, am or pm`} value={pm ? "pm" : "am"} disabled={isNaN(h)} onChange={(e) => set((h % 12) + (e.target.value === "pm" ? 12 : 0), isNaN(m) ? 0 : m)}>
            <option value="am">am</option>
            <option value="pm">pm</option>
          </select>
        )}
      </span>
    </span>
  );
}
