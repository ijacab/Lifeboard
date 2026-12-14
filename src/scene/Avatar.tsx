import { useLight } from "../iso/primitives";
import { iso, type P3 } from "../iso/projection";
import { lookColours, type Look } from "../data/look";
import type { AvatarPose } from "./avatarSpot";
import { SceneText } from "./text";

const INK = "#2C2433";
const BLUSH = "#E58FA3";
const CREAM = "#FBF7EF";

/** The body: a soft egg, about 1.5 units tall, its base at the origin. */
const EGG = "M0,-1.5 C0.47,-1.5 0.47,-0.62 0.43,-0.16 Q0.41,0 0.26,0 L-0.26,0 Q-0.41,0 -0.43,-0.16 C-0.47,-0.62 -0.47,-1.5 0,-1.5 Z";
const LOWER = "M-0.455,-0.72 C-0.46,-0.45 -0.44,-0.3 -0.43,-0.16 Q-0.41,0 -0.26,0 L0.26,0 Q0.41,0 0.43,-0.16 C0.44,-0.3 0.46,-0.45 0.455,-0.72 Z";
const HEM = "M-0.42,-0.13 L0.42,-0.13 Q0.41,0 0.26,0 L-0.26,0 Q-0.41,0 -0.42,-0.13 Z";

type Tint = (c: string) => string;
type Colours = ReturnType<typeof lookColours>;

/** Hair on top of the head, by style: a bun, a crown of curls, a tuft for short hair. */
function crown(c: Colours, t: Tint, top = -1.5) {
  if (c.style === "bun") return <circle cx={0} cy={top - 0.06} r={0.15} fill={t(c.hair)} />;
  if (c.style === "curls")
    return (
      <>
        {[-0.3, -0.15, 0, 0.15, 0.3].map((x) => (
          <circle key={x} cx={x} cy={top + 0.04 + Math.abs(x) * 0.5} r={0.13} fill={t(c.hair)} />
        ))}
      </>
    );
  if (c.style === "short") return <path d={`M-0.06,${top + 0.04} q0.02,-0.16 0.16,-0.18 q-0.06,0.1 -0.02,0.2 Z`} fill={t(c.hair)} />;
  return null;
}

function Face({ t, cy, asleep }: { t: Tint; cy: number; asleep?: boolean }) {
  return (
    <>
      {asleep ? (
        <path d={`M-0.19,${cy + 0.04} q0.05,0.05 0.1,0 M0.09,${cy + 0.04} q0.05,0.05 0.1,0`} fill="none" stroke={t(INK)} strokeWidth={0.035} strokeLinecap="round" />
      ) : (
        <>
          <circle cx={-0.14} cy={cy + 0.04} r={0.05} fill={t(INK)} />
          <circle cx={0.14} cy={cy + 0.04} r={0.05} fill={t(INK)} />
        </>
      )}
      <ellipse cx={-0.24} cy={cy + 0.14} rx={0.07} ry={0.045} fill={t(BLUSH)} opacity={0.6} />
      <ellipse cx={0.24} cy={cy + 0.14} rx={0.07} ry={0.045} fill={t(BLUSH)} opacity={0.6} />
      {!asleep && <path d={`M-0.05,${cy + 0.14} q0.05,0.05 0.1,0`} fill="none" stroke={t(INK)} strokeWidth={0.03} strokeLinecap="round" />}
    </>
  );
}

/** The mochi, front or back. Short hair leaves the sides of the head bare; the others fall to the shoulders. */
function Mochi({ c, t, back }: { c: Colours; t: Tint; back?: boolean }) {
  const short = c.style === "short";
  const cy = -0.98;
  return (
    <>
      {c.style === "bun" && crown(c, t)}
      <path d={EGG} fill={t(short && !back ? c.skin : c.hair)} />
      {short && <path d="M-0.43,-1.0 C-0.47,-1.62 0.47,-1.62 0.43,-1.0 C0.3,-1.2 -0.3,-1.2 -0.43,-1.0 Z" fill={t(c.hair)} />}
      {c.style !== "bun" && crown(c, t)}
      <path d={LOWER} fill={t(c.top)} />
      <path d={HEM} fill={t(c.topDark)} />
      {!back && (
        <>
          {!short && <ellipse cx={0} cy={cy} rx={0.36} ry={0.31} fill={t(c.skin)} />}
          <path d={`M-0.37,${cy} A0.37,0.32 0 0 1 0.37,${cy} C0.25,${cy - 0.17} -0.05,${cy - 0.22} -0.37,${cy} Z`} fill={t(c.hair)} />
          <Face t={t} cy={cy} />
        </>
      )}
    </>
  );
}

/** Asleep: just the head on the pillow, the rest under the duvet, and a few z's. */
function Sleeper({ c, t }: { c: Colours; t: Tint }) {
  const cy = -0.2;
  return (
    <g transform="rotate(-14)">
      <ellipse cx={0} cy={cy} rx={0.42} ry={0.36} fill={t(c.hair)} />
      {c.style === "curls" && crown(c, t, cy - 0.38)}
      <ellipse cx={0.02} cy={cy + 0.05} rx={0.32} ry={0.27} fill={t(c.skin)} />
      <path d={`M-0.33,${cy + 0.02} A0.33,0.28 0 0 1 0.35,${cy + 0.02} C0.22,${cy - 0.13} -0.05,${cy - 0.18} -0.33,${cy + 0.02} Z`} fill={t(c.hair)} />
      <Face t={t} cy={cy + 0.03} asleep />
      <path d="M0.45,-0.7 h0.14 l-0.14,0.16 h0.14 M0.68,-0.98 h0.1 l-0.1,0.12 h0.1" fill="none" stroke={CREAM} strokeWidth={0.04} strokeLinecap="round" strokeLinejoin="round" opacity={0.9} className="soft" />
    </g>
  );
}

/**
 * Someone in the flat, drawn flat at a world point, like the cat: you at the desk, on the sofa or
 * asleep, or a neighbour standing and waving with their name over them.
 */
export function Avatar({ at, look, pose, name, me }: { at: P3; look: Look; pose: AvatarPose; name?: string; me?: boolean }) {
  const tint = useLight().at(at, [0.4, 0.6, 0.7]);
  const [x, y] = iso(at);
  const c = lookColours(look);
  const label = name ? name.slice(0, 18) : "";
  return (
    <g className={`avatar avatar-${pose}${me ? " avatar-me" : ""}`} transform={`translate(${x} ${y})`} aria-hidden="true">
      {pose === "sleep" && <Sleeper c={c} t={tint} />}
      {pose === "stand" && (
        <>
          <ellipse cx={0} cy={0.02} rx={0.42} ry={0.1} fill="#000" opacity={0.18} className="soft" />
          <g transform="rotate(-4)">
            <Mochi c={c} t={tint} />
          </g>
          <path d="M0.52,-1.3 q0.08,0.1 0,0.22 M0.64,-1.38 q0.12,0.16 0,0.36" fill="none" stroke={CREAM} strokeWidth={0.045} strokeLinecap="round" opacity={0.9} className="soft" />
        </>
      )}
      {pose === "sit" && (
        <>
          <Mochi c={c} t={tint} />
          {/* a mug of tea, held in front */}
          <rect x={-0.12} y={-0.43} width={0.24} height={0.26} rx={0.05} fill={tint("#C8735B")} />
          <path d="M0.12,-0.37 q0.09,0 0.09,0.07 q0,0.07 -0.09,0.07" fill="none" stroke={tint("#C8735B")} strokeWidth={0.04} className="soft" />
        </>
      )}
      {pose === "desk" && (
        <>
          <g transform="rotate(7)">
            <Mochi c={c} t={tint} back />
          </g>
          {/* busy: a little bubble of typing dots */}
          <g transform="translate(0.55 -1.9)">
            <rect x={-0.3} y={-0.16} width={0.6} height={0.32} rx={0.16} fill={CREAM} opacity={0.95} />
            {[-0.14, 0, 0.14].map((d) => (
              <circle key={d} cx={d} cy={0} r={0.045} fill="#5B6FA6" />
            ))}
          </g>
        </>
      )}
      {label && (
        <g transform="translate(0 -2.05)">
          <rect x={-(0.13 * label.length + 0.3) / 2} y={-0.2} width={0.13 * label.length + 0.3} height={0.4} rx={0.2} fill="#2E2230" opacity={0.85} />
          <SceneText x={0} y={0.09} size={0.26} weight={700} anchor="middle" fill={CREAM}>
            {label}
          </SceneText>
        </g>
      )}
    </g>
  );
}
