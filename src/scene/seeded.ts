/** A repeatable pseudo-random number in [0, 1) for item `i` of a set named by `salt`. */
export function seeded(i: number, salt: number): number {
  const v = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return v - Math.floor(v);
}
