import { test } from "node:test";
import { deepStrictEqual, equal } from "node:assert/strict";
import { fittedDimensions, isWorthReplacing } from "./image-optimizer-policy";

test("banner resize preserves ratio and keeps 1920 pixels", () => {
  deepStrictEqual(fittedDimensions(3840, 2160, "banner"), { width: 1920, height: 1080 });
});
test("product resize limits the longest edge to 1600", () => {
  deepStrictEqual(fittedDimensions(2000, 4000, "product"), { width: 800, height: 1600 });
});
test("small originals are never enlarged", () => {
  deepStrictEqual(fittedDimensions(600, 400, "product"), { width: 600, height: 400 });
});
test("only smaller files with meaningful savings replace originals", () => {
  equal(isWorthReplacing(1000, 900), true);
  equal(isWorthReplacing(1000, 980), false);
  equal(isWorthReplacing(1000, 1200), false);
});