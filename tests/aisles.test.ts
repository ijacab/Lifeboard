import { describe, expect, it } from "vitest";
import { aisleFor, parseItem, splitItems } from "../src/data/aisles";

describe("aisleFor", () => {
  it.each([
    ["milk", "dairy"],
    ["Eggs", "dairy"],
    ["bananas", "produce"],
    ["2 capsicums", "produce"],
    ["tomatoes", "produce"],
    ["sourdough loaf", "bakery"],
    ["beef mince", "meat"],
    ["ice cream", "frozen"],
    ["coconut milk", "pantry"],
    ["oat milk", "dairy"],
    ["peanut butter", "pantry"],
    ["chilli sauce", "pantry"],
    ["chicken stock", "pantry"],
    ["kimchi", "pantry"],
    ["toilet paper", "household"],
    ["cat food", "household"],
    ["sparkling water", "drinks"],
    ["birthday card", "other"],
  ])("%s → %s", (name, aisle) => {
    expect(aisleFor(name)).toBe(aisle);
  });
});

describe("parseItem", () => {
  it.each([
    ["milk", { name: "milk" }],
    ["2 milk", { name: "milk", qty: "2" }],
    ["milk x2", { name: "milk", qty: "2" }],
    ["eggs ×12", { name: "eggs", qty: "12" }],
    ["eggs (12)", { name: "eggs", qty: "12" }],
    ["500 g mince", { name: "mince", qty: "500 g" }],
    ["500g mince", { name: "mince", qty: "500 g" }],
    ["2 litres of milk", { name: "milk", qty: "2 L" }],
    ["a dozen eggs", { name: "eggs", qty: "12" }],
    ["two bunches of coriander", { name: "coriander", qty: "2 bunches" }],
    ["a loaf of bread", { name: "bread", qty: "1 loaf" }],
    ["an avocado", { name: "avocado" }],
    ["some bread", { name: "bread" }],
    ["  ", { name: "" }],
  ])("%s", (text, want) => {
    expect(parseItem(text)).toEqual(want);
  });
});

describe("splitItems", () => {
  it("splits on commas and 'and'", () => {
    expect(splitItems("milk, 2 eggs and bread")).toEqual([{ name: "milk" }, { name: "eggs", qty: "2" }, { name: "bread" }]);
  });
  it("drops empty bits", () => {
    expect(splitItems("milk,, ; bread,")).toEqual([{ name: "milk" }, { name: "bread" }]);
  });
});
