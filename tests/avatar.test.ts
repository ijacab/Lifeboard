import { describe, expect, it } from "vitest";
import { asleep, avatarSpot, isBusy, visitorSpot } from "../src/scene/avatarSpot";
import { FULL, type Owned } from "../src/data/catalogue";
import { cleanLook, DEFAULT_LOOK, HAIRS, lookColours, lookFor, SKINS, STYLES, TOPS } from "../src/data/look";
import { VISIT_MINUTES, VISITS_A_DAY, visitorAt, visitsOn } from "../src/data/visits";
import type { GlanceTask } from "../src/scene/types";

const at = (h: number, m = 0) => ({ now: new Date(2026, 11, 13, h, m) });
const calm = { load: 0 as const, tasks: [] as GlanceTask[] };
const swamped = { load: 3 as const, tasks: [] as GlanceTask[] };
const STARTER: Owned = {};

describe("where you are in the flat", () => {
  it("is asleep from eleven at night until seven", () => {
    expect(asleep(at(23, 0).now)).toBe(true);
    expect(asleep(at(3).now)).toBe(true);
    expect(asleep(at(6, 59).now)).toBe(true);
    expect(asleep(at(7).now)).toBe(false);
    expect(asleep(at(22, 59).now)).toBe(false);
  });

  it("sleeps in the bed once there's a bedroom, on the study's futon before", () => {
    expect(avatarSpot(at(1), calm, FULL)).toMatchObject({ room: "bedroom", pose: "sleep" });
    expect(avatarSpot(at(1), calm, STARTER)).toMatchObject({ room: "study", pose: "sleep" });
  });

  it("works at the desk when there's a lot on, behind the chair once there is one", () => {
    expect(avatarSpot(at(15), swamped, FULL)).toMatchObject({ room: "study", pose: "desk", slot: "desk" });
    expect(avatarSpot(at(15), swamped, { "plain-desk": 1 })).toMatchObject({ room: "study", pose: "desk", slot: "main" });
    expect(avatarSpot(at(15), swamped, STARTER)).toMatchObject({ room: "study", pose: "desk" });
  });

  it("relaxes on the sofa otherwise, or in the study before there's a living room", () => {
    expect(avatarSpot(at(15), calm, FULL)).toMatchObject({ room: "hearth", pose: "sit", at: [8.1, 2.75, 0.68] });
    expect(avatarSpot(at(15), calm, STARTER)).toMatchObject({ room: "study", pose: "sit" });
  });

  it("counts as busy with a few things due, or a lot coming up", () => {
    const t = (tone: GlanceTask["tone"]): GlanceTask => ({ id: tone, title: tone, tone });
    expect(isBusy(calm)).toBe(false);
    expect(isBusy({ load: 2, tasks: [] })).toBe(true);
    expect(isBusy({ load: 1, tasks: [t("soon"), t("soon"), t("soon"), t("today"), t("soon")] })).toBe(true);
    expect(isBusy({ load: 1, tasks: [t("none"), t("none"), t("none"), t("none"), t("none"), t("soon")] })).toBe(false);
  });

  it("puts a visitor in the living room, or the study before there is one", () => {
    expect(visitorSpot(FULL).room).toBe("hearth");
    expect(visitorSpot(STARTER).room).toBe("study");
  });
});

describe("looks", () => {
  it("keeps only looks made of the app's own picks", () => {
    expect(cleanLook({ skin: 0, hair: 1, style: 2, top: 3 })).toEqual({ skin: 0, hair: 1, style: 2, top: 3 });
    expect(cleanLook({ skin: SKINS.length, hair: 0, style: 0, top: 0 })).toBeNull();
    expect(cleanLook({ skin: 0, hair: 0, style: 0 })).toBeNull();
    expect(cleanLook({ skin: 0.5, hair: 0, style: 0, top: 0 })).toBeNull();
    expect(cleanLook("bun")).toBeNull();
    expect(cleanLook({ skin: 1, hair: 1, style: 1, top: 1, note: "x" })).toEqual({ skin: 1, hair: 1, style: 1, top: 1 });
  });

  it("makes up the same look for the same neighbour, and a valid one", () => {
    for (const id of ["f-abc", "f-xyz", "preview-Sam", ""]) {
      expect(lookFor(id)).toEqual(lookFor(id));
      expect(cleanLook(lookFor(id))).toEqual(lookFor(id));
    }
    expect(new Set(["a", "b", "c", "d", "e", "f"].map((id) => JSON.stringify(lookFor(`f-${id}`)))).size).toBeGreaterThan(1);
  });

  it("gives colours for every look", () => {
    const c = lookColours(DEFAULT_LOOK);
    expect(c).toMatchObject({ skin: SKINS[1], hair: HAIRS[0], style: STYLES[0], top: TOPS[0] });
    expect(c.topDark).toMatch(/^#[0-9a-f]{6}$/);
  });
});

describe("neighbours dropping by", () => {
  const flats = [{ id: "f-b" }, { id: "f-a" }, { id: "f-c" }];

  it("happens a few times a day, between nine and nine, never overlapping", () => {
    for (const day of ["2026-12-13", "2026-12-14", "2027-01-01"]) {
      const v = visitsOn(day);
      expect(v).toHaveLength(VISITS_A_DAY);
      for (let i = 0; i < v.length; i++) {
        expect(v[i].start).toBeGreaterThanOrEqual(9 * 60);
        expect(v[i].start + VISIT_MINUTES).toBeLessThanOrEqual(21 * 60);
        if (i) expect(v[i].start).toBeGreaterThanOrEqual(v[i - 1].start + VISIT_MINUTES);
      }
    }
  });

  it("is the same on every device and every render", () => {
    expect(visitsOn("2026-12-13")).toEqual(visitsOn("2026-12-13"));
    expect(visitsOn("2026-12-13")).not.toEqual(visitsOn("2026-12-14"));
    const first = visitsOn("2026-12-13")[0];
    const when = new Date(2026, 11, 13, Math.floor(first.start / 60), first.start % 60);
    expect(visitorAt(when, flats)).toEqual(visitorAt(when, [...flats].reverse()));
  });

  it("has someone there during a visit and nobody between, or without neighbours", () => {
    const [first] = visitsOn("2026-12-13");
    const during = new Date(2026, 11, 13, 0, first.start + 5);
    const before = new Date(2026, 11, 13, 0, first.start - 1);
    expect(visitorAt(during, flats)).not.toBeNull();
    expect(visitorAt(before, flats)).toBeNull();
    expect(visitorAt(during, [])).toBeNull();
    expect(visitorAt(new Date(2026, 11, 13, 8, 0), flats)).toBeNull();
  });
});
