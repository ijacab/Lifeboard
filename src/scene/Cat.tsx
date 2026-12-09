import { useLight } from "../iso/primitives";
import { iso, type P3 } from "../iso/projection";

export type CatPose = "sleep" | "sit";

const FUR = "#6E6476";
const FUR_DARK = "#4F4658";
const CHEST = "#EDE3D6";

/** The resident cat, drawn flat at a world point. Faces left. */
/** `happy` pops a heart for a moment (a pet); `content` keeps a small one over it (the list is clear). */
export function Cat({ at, pose, happy, content }: { at: P3; pose: CatPose; happy?: boolean; content?: boolean }) {
  const tint = useLight().at(at, [0.4, 0.6, 0.7]);
  const [x, y] = iso(at);
  const fur = tint(FUR);
  const dark = tint(FUR_DARK);
  const chest = tint(CHEST);
  return (
    <g className={`cat cat-${pose}`} transform={`translate(${x} ${y})`} aria-hidden="true">
      <ellipse cx={0} cy={0.02} rx={0.55} ry={0.12} fill="#000" opacity={0.18} className="soft" />
      {pose === "sleep" ? (
        <g className="cat-breathe">
          <path d="M-0.5,0 C-0.55,-0.42 0.45,-0.5 0.52,-0.08 C0.56,0.04 -0.46,0.06 -0.5,0 Z" fill={fur} />
          <path d="M0.5,-0.05 C0.6,0.05 0.2,0.1 -0.3,0.04" fill="none" stroke={dark} strokeWidth={0.1} strokeLinecap="round" />
          <circle cx={-0.38} cy={-0.16} r={0.2} fill={fur} />
          <path d="M-0.52,-0.26 L-0.5,-0.42 L-0.4,-0.31 Z M-0.33,-0.33 L-0.24,-0.45 L-0.22,-0.3 Z" fill={dark} />
          <path d="M-0.47,-0.15 q0.04,0.03 0.08,0 M-0.33,-0.15 q0.04,0.03 0.08,0" fill="none" stroke={dark} strokeWidth={0.025} strokeLinecap="round" />
          <path d="M-0.05,-0.38 q0.1,0.05 0.05,0.15 M0.18,-0.36 q0.1,0.05 0.05,0.15" fill="none" stroke={dark} strokeWidth={0.05} strokeLinecap="round" opacity={0.7} />
        </g>
      ) : (
        <g>
          <path className="cat-tail" d="M0.18,-0.04 C0.5,-0.02 0.5,-0.3 0.36,-0.42" fill="none" stroke={dark} strokeWidth={0.09} strokeLinecap="round" />
          <path d="M-0.22,0 C-0.3,-0.35 -0.18,-0.62 0.02,-0.62 C0.2,-0.6 0.3,-0.3 0.24,0 Z" fill={fur} />
          <path d="M-0.14,-0.05 C-0.16,-0.3 -0.1,-0.45 -0.02,-0.48 C0.04,-0.4 0.04,-0.2 0.02,-0.05 Z" fill={chest} />
          <circle cx={-0.04} cy={-0.72} r={0.19} fill={fur} />
          <path d="M-0.2,-0.8 L-0.2,-0.98 L-0.08,-0.87 Z M0.04,-0.88 L0.13,-1.0 L0.16,-0.82 Z" fill={dark} />
          <circle cx={-0.11} cy={-0.73} r={0.025} fill={tint("#2C2433")} />
          <circle cx={0.02} cy={-0.73} r={0.025} fill={tint("#2C2433")} />
        </g>
      )}
      {content && !happy && (
        <path className="cat-heart-stay" d="M0,-1.05 c-0.07,-0.09 -0.19,-0.02 -0.12,0.07 l0.12,0.12 l0.12,-0.12 c0.07,-0.09 -0.05,-0.16 -0.12,-0.07 Z" fill="#E58FA3" />
      )}
      {happy && (
        <path className="cat-heart" d="M0,-1.15 c-0.08,-0.1 -0.22,-0.02 -0.14,0.08 l0.14,0.14 l0.14,-0.14 c0.08,-0.1 -0.06,-0.18 -0.14,-0.08 Z" fill="#E58FA3" />
      )}
    </g>
  );
}
