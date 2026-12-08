import type { Sky } from "../data/weather";

function seeded(i: number, salt: number): number {
  const v = Math.sin(i * 91.17 + salt * 17.31) * 24634.6345;
  return v - Math.floor(v);
}

/** Rain, snow, fog and lightning laid over the whole view in screen space. */
export function Precipitation({ sky, dark, lowPower = false }: { sky: Sky; dark: number; lowPower?: boolean }) {
  const wet = sky === "rain" || sky === "drizzle" || sky === "storm";
  const n = Math.round((sky === "drizzle" ? 70 : sky === "snow" ? 110 : 150) * (lowPower ? 0.4 : 1));
  return (
    <div className="precip" aria-hidden="true">
      {(wet || sky === "snow") && (
        <svg viewBox="0 -100 100 200" preserveAspectRatio="none" className={wet ? "rain" : "snow"}>
          <g className="fall">
          {[0, 1].map((copy) => (
            <g key={copy} transform={`translate(0 ${copy * -100})`}>
              {Array.from({ length: n }, (_, i) => {
                const x = seeded(i, 1) * 104 - 2;
                const y = seeded(i, 2) * 100;
                return wet ? (
                  <line key={i} x1={x} y1={y} x2={x - 0.6} y2={y + (sky === "drizzle" ? 1.6 : 3)} />
                ) : (
                  <circle key={i} cx={x} cy={y} r={0.25 + seeded(i, 3) * 0.35} />
                );
              })}
            </g>
          ))}
          </g>
        </svg>
      )}
      {sky === "fog" && <div className="fog" style={{ opacity: 0.55 - dark * 0.25 }} />}
      {sky === "storm" && <div className="flash" />}
    </div>
  );
}
