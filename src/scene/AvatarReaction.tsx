import { lookColours, type Look } from "../data/look";
import { iso, type P3 } from "../iso/projection";
import { useLight } from "../iso/primitives";
import { Avatar } from "./Avatar";
import type { AvatarPose } from "./avatarSpot";
import { seeded } from "./seeded";
import type { ReactionKind } from "./reactions";

const SPARK = "M0,-0.15 L0.04,-0.04 L0.15,0 L0.04,0.04 L0,0.15 L-0.04,0.04 L-0.15,0 L-0.04,-0.04 Z";
const HEART = "M0,0.06 c-0.1,-0.12 -0.24,-0.02 -0.15,0.1 l0.15,0.15 l0.15,-0.15 c0.09,-0.12 -0.05,-0.22 -0.15,-0.1 Z";
const COLOURS = ["#F2B84B", "#E58FA3", "#7FB6D9", "#9BCB8B", "#FBF7EF", "#C9A0DC"];

/** Offsets for a piece flying out: a point on a ring, so the burst is even but not regular. */
function burst(i: number, n: number, reach: number, salt: number): { dx: number; dy: number } {
  const a = (i / n) * Math.PI * 2 + seeded(i, salt) * 0.6;
  const r = reach * (0.7 + seeded(i, salt + 1) * 0.6);
  return { dx: Math.cos(a) * r, dy: Math.sin(a) * r * 0.8 };
}

function style(vars: Record<string, string | number>): React.CSSProperties {
  return vars as React.CSSProperties;
}

/** Little stars bursting out around the head. */
function Sparkles({ n, reach, still }: { n: number; reach: number; still: boolean }) {
  return (
    <g transform="translate(0 -1.1) scale(1.5)">
      {Array.from({ length: n }, (_, i) => {
        const { dx, dy } = burst(i, n, reach, 11);
        return (
          <path
            key={i}
            className={still ? "react-twinkle" : "react-spark"}
            d={SPARK}
            fill={COLOURS[i % 2 === 0 ? 0 : 4]}
            transform={still ? `translate(${dx} ${dy})` : undefined}
            style={still ? { animationDelay: `${i * 0.08}s` } : style({ "--dx": `${dx}px`, "--dy": `${dy}px`, animationDelay: `${i * 0.04}s` })}
          />
        );
      })}
    </g>
  );
}

/** Confetti thrown up and drifting down, and a few hearts rising. */
function Party({ still }: { still: boolean }) {
  const n = 16;
  return (
    <g transform="translate(0 -1.3)">
      {Array.from({ length: n }, (_, i) => {
        const { dx, dy } = burst(i, n, 1.5, 3);
        const fixed = still ? { transform: `translate(${dx} ${dy})` } : undefined;
        return (
          <rect
            key={i}
            className={still ? "react-twinkle" : "react-confetti"}
            x={-0.08}
            y={-0.12}
            width={0.16}
            height={0.24}
            rx={0.02}
            fill={COLOURS[i % COLOURS.length]}
            transform={fixed?.transform}
            style={still ? { animationDelay: `${i * 0.06}s` } : style({ "--dx": `${dx}px`, "--dy": `${0.9 + seeded(i, 8) * 0.8}px`, "--spin": `${seeded(i, 9) * 540 - 270}deg`, animationDelay: `${0.25 + i * 0.07}s` })}
          />
        );
      })}
      {[-0.7, -0.25, 0.25, 0.7].map((x, i) => (
        <g key={x} transform={`translate(${x} ${still ? -0.6 - (i % 2) * 0.3 : -0.2}) scale(1.4)`}>
          <path className={still ? "react-twinkle" : "react-heart"} d={HEART} fill="#E58FA3" style={{ animationDelay: `${0.6 + i * 0.35}s` }} />
        </g>
      ))}
    </g>
  );
}

/** Asleep: three z's float up from the pillow instead. */
function Puff() {
  return (
    <g transform="translate(0.5 -0.7)">
      {[0, 1, 2].map((i) => (
        <g key={i} className="react-z" style={{ animationDelay: `${i * 0.35}s` }}>
          <path d="M0,0 h0.16 l-0.16,0.18 h0.16" fill="none" stroke="#2C2433" strokeWidth={0.09} strokeLinecap="round" strokeLinejoin="round" opacity={0.35} transform={`scale(${0.8 + i * 0.25})`} />
          <path d="M0,0 h0.16 l-0.16,0.18 h0.16" fill="none" stroke="#FBF7EF" strokeWidth={0.045} strokeLinecap="round" strokeLinejoin="round" transform={`scale(${0.8 + i * 0.25})`} />
        </g>
      ))}
    </g>
  );
}

/** Both arms thrown up, for the all-clear. */
function Arms({ at, look }: { at: P3; look: Look }) {
  const c = lookColours(look);
  const tint = useLight().at(at, [0.4, 0.6, 0.7]);
  return (
    <g className="react-arms" stroke={tint(c.top)} strokeWidth={0.13} strokeLinecap="round" fill="none">
      <path d="M-0.4,-0.7 Q-0.62,-1.0 -0.58,-1.4" />
      <path d="M0.4,-0.7 Q0.62,-1.0 0.58,-1.4" />
      <circle cx={-0.58} cy={-1.45} r={0.08} fill={tint(c.skin)} stroke="none" />
      <circle cx={0.58} cy={-1.45} r={0.08} fill={tint(c.skin)} stroke="none" />
    </g>
  );
}

/**
 * What your avatar does when you tick a task or clear the list, drawn over the world (not inside
 * it, so it never redraws the flat). Hopping: a second avatar at the same spot jumps while the
 * still one is hidden. `still` (reduced motion or a slow device): only sparkles, nothing moves.
 */
export function AvatarReaction({ at, look, pose, kind, still }: { at: P3; look: Look; pose: AvatarPose; kind: ReactionKind; still: boolean }) {
  const [x, y] = iso(at);
  const body = kind === "celebrate" ? "react-celebrate" : "react-hop";
  return (
    <g className={`pixel-live react react-on-${kind}${still ? " is-still" : ""}`} aria-hidden="true">
      {kind !== "puff" && !still && (
        <g className={body} style={{ transformOrigin: `${x}px ${y}px` }}>
          <g className={kind === "celebrate" ? "react-turn" : undefined} style={{ transformOrigin: `${x}px ${y}px` }}>
            <Avatar at={at} look={look} pose={pose} />
            {kind === "celebrate" && (
              <g transform={`translate(${x} ${y})`}>
                <Arms at={at} look={look} />
              </g>
            )}
          </g>
        </g>
      )}
      <g transform={`translate(${x} ${y})`}>
        {kind === "hop" && <Sparkles n={6} reach={0.9} still={still} />}
        {kind === "celebrate" && <Party still={still} />}
        {kind === "puff" && <Puff />}
      </g>
    </g>
  );
}
