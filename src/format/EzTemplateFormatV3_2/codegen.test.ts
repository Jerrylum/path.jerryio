import { generateEzTemplateCode, PlannedPath } from "./codegen";

const moves = (code: string) => Array.from(code.matchAll(/pid_(turn|drive)_set\((-?[\d.]+)_/g), m => `${m[1]} ${m[2]}`);

const path = (backward: boolean, ...xy: [number, number][]): PlannedPath => ({
  name: "p",
  speed: 90,
  backward,
  points: xy.map(([x, y]) => ({ x, y, heading: 0 }))
});

test("reproduces the back / left / forward pattern", () => {
  const code = generateEzTemplateCode([
    path(true, [0, 0], [0, -18]),
    path(false, [0, -18], [-25.5, -18]),
    path(true, [-25.5, -18], [9.5, -18]),
    path(false, [9.5, -18], [9.5, 6.5])
  ]);

  expect(code).toContain("chassis.drive_angle_set(0_deg);");
  expect(moves(code)).toEqual(["drive -18", "turn -90", "drive 25.5", "drive -35", "turn 0", "drive 24.5"]);
});

test("drives across a gap between paths and clamps speed", () => {
  const code = generateEzTemplateCode([
    path(false, [0, 0], [0, 10]),
    { ...path(false, [10, 10], [10, 20]), speed: 500 }
  ]);

  expect(moves(code)).toEqual(["drive 10", "turn 90", "drive 10", "turn 0", "drive 10"]);
  expect(code).toContain("starts away");
  expect(code).toContain("10_in, 127, true");
});

test("keeps speed 0 slow and defaults a missing speed", () => {
  const withSpeed = (speed: number) => generateEzTemplateCode([{ ...path(false, [0, 0], [0, 10]), speed }]);

  expect(withSpeed(0)).toContain("10_in, 1, true");
  expect(withSpeed(NaN)).toContain("10_in, 90, true");
});

test("handles no paths", () => {
  expect(generateEzTemplateCode([])).toBe("void planned_auton() {}\n");
});
