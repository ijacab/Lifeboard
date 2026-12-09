import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { formatTime, hhmmOf } from "../data/dates";
import { toUnit, type HourSlot } from "../data/weather";

const PAD = { left: 30, right: 14, top: 22 };
const TEMP_H = 92;
const GAP = 16;
const RAIN_H = 30;
const AXIS_H = 20;

/** Clean tick values that cover lo..hi. */
function ticks(lo: number, hi: number): number[] {
  const step = hi - lo > 18 ? 10 : 5;
  const a = Math.floor(lo / step) * step;
  const b = Math.ceil(hi / step) * step;
  const out: number[] = [];
  for (let v = a; v <= b; v += step) out.push(v);
  if (out.length < 2) out.push(a + step);
  return out;
}

/**
 * The next day's temperature as a line, with the chance of rain as columns on
 * their own scale underneath (two measures, two small charts, one shared time
 * axis). One crosshair reads out both.
 */
export function TempChart({ hours, now, unit, clock }: { hours: HourSlot[]; now: Date; unit: "c" | "f"; clock: "12" | "24" }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(360);
  const [at, setAt] = useState<number | null>(null);
  const from = now.getTime() - 30 * 60_000;
  const data = hours.filter((h) => h.at >= from).slice(0, 25);
  const enough = data.length >= 4;

  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return;
    setWidth(el.clientWidth);
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, [enough]);
  useEffect(() => setAt(null), [data.length]);
  if (!enough) return null;

  const temps = data.map((h) => toUnit(h.temp, unit));
  const yTicks = ticks(Math.min(...temps), Math.max(...temps));
  const y0 = yTicks[0];
  const y1 = yTicks[yTicks.length - 1];
  const showRain = data.some((h) => h.rainChance >= 20);

  const plotW = width - PAD.left - PAD.right;
  const slot = plotW / (data.length - 1);
  const x = (i: number) => PAD.left + i * slot;
  const y = (t: number) => PAD.top + TEMP_H - ((t - y0) / (y1 - y0)) * TEMP_H;
  const rainTop = PAD.top + TEMP_H + GAP;
  const rainBase = rainTop + RAIN_H;
  const axisY = (showRain ? rainBase : PAD.top + TEMP_H) + 14;
  const height = axisY + AXIS_H - 10;

  const line = temps.map((t, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(t).toFixed(1)}`).join("");
  const area = `${line}L${x(data.length - 1)},${PAD.top + TEMP_H}L${x(0)},${PAD.top + TEMP_H}Z`;
  const hi = temps.indexOf(Math.max(...temps));
  const lo = temps.lastIndexOf(Math.min(...temps));
  const peakRain = data.reduce((m, h, i) => (h.rainChance > data[m].rainChance ? i : m), 0);
  const barW = Math.max(2, Math.min(24, slot - 2));
  const time = (h: HourSlot) => formatTime(hhmmOf(new Date(h.at)), clock);
  const deg = (t: number) => `${Math.round(t)}°`;

  const pick = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const i = Math.round((e.clientX - box.left - PAD.left) / slot);
    setAt(Math.max(0, Math.min(data.length - 1, i)));
  };
  const key = (e: KeyboardEvent<SVGSVGElement>) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    setAt((a) => Math.max(0, Math.min(data.length - 1, (a ?? -step) + step)));
  };

  const cur = at === null ? null : data[at];
  const summary = `Temperature over the next ${data.length - 1} hours: ${deg(temps[0])} now, high ${deg(temps[hi])} at ${time(data[hi])}, low ${deg(temps[lo])} at ${time(data[lo])}.${
    showRain ? ` Rain most likely around ${time(data[peakRain])} (${data[peakRain].rainChance}%).` : ""
  } Use the arrow keys to read each hour.`;

  // direct labels: the high and the low only, and only if they don't sit on top of each other
  const marks = [hi, lo].filter((i, n, all) => all.indexOf(i) === n);
  const labelled = marks.length === 2 && Math.abs(x(hi) - x(lo)) < 34 ? [hi] : marks;

  return (
    <div className="temp-chart" ref={wrap}>
      <svg
        width={width}
        height={height}
        role="img"
        aria-label={summary}
        tabIndex={0}
        onPointerMove={pick}
        onPointerDown={pick}
        onPointerLeave={(e) => e.pointerType === "mouse" && setAt(null)}
        onKeyDown={key}
        onBlur={() => setAt(null)}
      >
        {yTicks.map((t) => (
          <g key={t}>
            <line className="tc-grid" x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} />
            <text className="tc-tick" x={PAD.left - 6} y={y(t)} textAnchor="end" dominantBaseline="middle">
              {t}°
            </text>
          </g>
        ))}
        <path className="tc-area" d={area} />
        <path className="tc-line" d={line} />
        {labelled.map((i) => (
          <g key={i}>
            <circle className="tc-dot" cx={x(i)} cy={y(temps[i])} r={4} />
            <text
              className="tc-label"
              x={Math.max(PAD.left + 10, Math.min(width - PAD.right - 10, x(i)))}
              y={i === hi || y(temps[i]) + 17 > PAD.top + TEMP_H - 2 ? y(temps[i]) - 9 : y(temps[i]) + 17}
              textAnchor="middle"
            >
              {deg(temps[i])}
            </text>
          </g>
        ))}

        {showRain && (
          <g>
            <text className="tc-tick" x={PAD.left - 6} y={rainTop + RAIN_H / 2} textAnchor="end" dominantBaseline="middle">
              Rain
            </text>
            <line className="tc-grid" x1={PAD.left} x2={width - PAD.right} y1={rainBase} y2={rainBase} />
            {data.map((h, i) => {
              const hgt = (h.rainChance / 100) * RAIN_H;
              if (hgt < 1) return null;
              const r = Math.min(4, hgt, barW / 2);
              const l = x(i) - barW / 2;
              const top = rainBase - hgt;
              return (
                <path
                  key={h.at}
                  className="tc-rain"
                  d={`M${l},${rainBase}V${top + r}Q${l},${top} ${l + r},${top}H${l + barW - r}Q${l + barW},${top} ${l + barW},${top + r}V${rainBase}Z`}
                />
              );
            })}
            {data[peakRain].rainChance >= 20 && (
              <text
                className="tc-label"
                x={Math.max(PAD.left + 14, Math.min(width - PAD.right - 14, x(peakRain)))}
                y={rainBase - (data[peakRain].rainChance / 100) * RAIN_H - 5}
                textAnchor="middle"
              >
                {data[peakRain].rainChance}%
              </text>
            )}
          </g>
        )}

        {data.map((h, i) =>
          i % 6 === 0 ? (
            <text key={h.at} className="tc-tick" x={x(i)} y={axisY} textAnchor={i === 0 ? "start" : "middle"} dominantBaseline="hanging">
              {i === 0 ? "Now" : time(h)}
            </text>
          ) : null,
        )}

        {cur && at !== null && (
          <g className="tc-cross" aria-hidden="true">
            <line x1={x(at)} x2={x(at)} y1={PAD.top - 6} y2={showRain ? rainBase : PAD.top + TEMP_H} />
            <circle className="tc-dot" cx={x(at)} cy={y(temps[at])} r={4} />
          </g>
        )}
      </svg>
      {cur && at !== null && (
        <div
          className="tc-tip"
          role="status"
          style={{ left: Math.max(0, Math.min(width - 128, x(at) - 64)) }}
        >
          <strong>{deg(temps[at])}</strong>
          {cur.feels !== undefined && <span> feels {deg(toUnit(cur.feels, unit))}</span>}
          <br />
          <span className="muted">
            {at === 0 ? "Now" : time(cur)}
            {cur.rainChance > 0 ? ` · rain ${cur.rainChance}%` : ""}
          </span>
        </div>
      )}
    </div>
  );
}
