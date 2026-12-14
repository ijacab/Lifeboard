import { describe, expect, it } from "vitest";
import { CHUSEOK, SEOLLAL, fireworksNow, readSeasonOverride, seasonFor, seasonOn } from "../src/data/season";

const on = (day: string, south = true) => seasonOn(day, south).on;

describe("seasonOn", () => {
  it("has nothing on an ordinary day", () => {
    expect(on("2026-07-15")).toEqual([]);
    expect(on("2026-11-30")).toEqual([]);
    expect(on("2027-01-07")).toEqual([]);
  });

  it("dresses for Christmas from 1 Dec to 6 Jan, inclusive", () => {
    expect(on("2026-11-30")).not.toContain("christmas");
    expect(on("2026-12-01")).toContain("christmas");
    expect(on("2026-12-14")).toContain("christmas");
    expect(on("2027-01-06")).toContain("christmas");
    expect(on("2027-01-07")).not.toContain("christmas");
  });

  it("adds New Year on 31 Dec and 1 Jan only", () => {
    expect(on("2026-12-30")).not.toContain("newyear");
    expect(on("2026-12-31")).toEqual(["christmas", "newyear"]);
    expect(on("2027-01-01")).toEqual(["christmas", "newyear"]);
    expect(on("2027-01-02")).not.toContain("newyear");
  });

  it("covers Seollal and the day either side", () => {
    expect(on("2027-02-04")).not.toContain("seollal");
    expect(on("2027-02-05")).toContain("seollal");
    expect(on("2027-02-06")).toContain("seollal");
    expect(on("2027-02-07")).toContain("seollal");
    expect(on("2027-02-08")).not.toContain("seollal");
  });

  it("covers a Seollal that crosses into a month before: 2028-01-26 starts on the 25th", () => {
    expect(on("2028-01-24")).not.toContain("seollal");
    expect(on("2028-01-25")).toContain("seollal");
    expect(on("2028-01-27")).toContain("seollal");
    expect(on("2028-01-28")).not.toContain("seollal");
  });

  it("covers Chuseok and the day either side, across a month end (2028-10-03)", () => {
    expect(on("2028-09-30")).not.toContain("chuseok");
    expect(on("2028-10-02")).toContain("chuseok");
    expect(on("2028-10-03")).toContain("chuseok");
    expect(on("2028-10-04")).toContain("chuseok");
    expect(on("2028-10-05")).not.toContain("chuseok");
    expect(on("2031-09-30")).toContain("chuseok");
    expect(on("2031-10-02")).toContain("chuseok");
  });

  it("knows every listed date and has them in the right order of the year", () => {
    for (const [y, d] of Object.entries(SEOLLAL)) {
      expect(d.startsWith(y)).toBe(true);
      expect(on(d)).toContain("seollal");
      expect(d >= `${y}-01-21` && d <= `${y}-02-20`).toBe(true);
    }
    for (const [y, d] of Object.entries(CHUSEOK)) {
      expect(d.startsWith(y)).toBe(true);
      expect(on(d)).toContain("chuseok");
      expect(d >= `${y}-09-06` && d <= `${y}-10-08`).toBe(true);
    }
  });

  it("is Halloween from 24 to 31 Oct", () => {
    expect(on("2026-10-23")).not.toContain("halloween");
    expect(on("2026-10-24")).toContain("halloween");
    expect(on("2026-10-31")).toContain("halloween");
    expect(on("2026-11-01")).not.toContain("halloween");
  });

  it("snows on Christmas roofs in the north, never in the south", () => {
    expect(seasonOn("2026-12-25", true).snow).toBe(false);
    expect(seasonOn("2026-12-25", false).snow).toBe(true);
    expect(seasonOn("2026-10-30", false).snow).toBe(false);
  });
});

describe("seasonFor", () => {
  it("follows the date, the switch and a preview", () => {
    expect(seasonFor("2026-12-14", { enabled: true }).on).toEqual(["christmas"]);
    expect(seasonFor("2026-12-14", { enabled: false }).on).toEqual([]);
    expect(seasonFor("2026-07-01", { enabled: false, preview: "halloween" }).on).toEqual(["halloween"]);
    expect(seasonFor("2026-12-14", { enabled: true, preview: "none" }).on).toEqual([]);
  });

  it("takes the hemisphere from the latitude, Melbourne when unset", () => {
    expect(seasonFor("2026-12-14", { enabled: true }).snow).toBe(false);
    expect(seasonFor("2026-12-14", { enabled: true, lat: 51.5 }).snow).toBe(true);
    expect(seasonFor("2026-12-14", { enabled: true, lat: -33.9 }).snow).toBe(false);
    expect(seasonFor("2026-07-01", { enabled: true, lat: 51.5, preview: "christmas" }).snow).toBe(true);
  });
});

describe("readSeasonOverride", () => {
  it("reads the occasions and none", () => {
    expect(readSeasonOverride("?season=newyear")).toBe("newyear");
    expect(readSeasonOverride("?season=none")).toBe("none");
    expect(readSeasonOverride("?season=easter")).toBeUndefined();
    expect(readSeasonOverride("")).toBeUndefined();
  });
});

describe("fireworksNow", () => {
  it("lights the sky after dark on the 31st and in the small hours of the 1st", () => {
    expect(fireworksNow("2026-12-31", 16)).toBe(false);
    expect(fireworksNow("2026-12-31", 21)).toBe(true);
    expect(fireworksNow("2027-01-01", 0)).toBe(true);
    expect(fireworksNow("2027-01-01", 5)).toBe(true);
    expect(fireworksNow("2027-01-01", 6)).toBe(false);
    expect(fireworksNow("2027-01-01", 21)).toBe(false);
    expect(fireworksNow("2026-12-30", 22)).toBe(false);
  });
});
