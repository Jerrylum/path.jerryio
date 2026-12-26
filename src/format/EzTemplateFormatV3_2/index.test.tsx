import { MainApp, getAppStores } from "@core/MainApp";
import { EndControl, Segment } from "@core/Path";
import { EzTemplateFormatV3_2 } from ".";
import { PathConfigImpl } from "./PathConfig";
import { TextEncoder, TextDecoder } from "util";

Object.assign(global, { TextEncoder, TextDecoder }); // jsdom doesn't provide these

test("dummy", () => {
  getAppStores(); // suppress constructor error
});

test("a saved file reopens with its settings", async () => {
  const { app } = getAppStores();
  const format = new EzTemplateFormatV3_2();
  app.format = format;

  const path = format.createPath(new Segment(new EndControl(0, 0, 90), new EndControl(0, 24, 0)));
  path.name = "back */ away";
  (path.pc as PathConfigImpl).speed = 60;
  (path.pc as PathConfigImpl).backward = true;
  app.paths = [path];

  const file = format.exportFile() as Uint8Array;
  const text = new TextDecoder().decode(file);
  expect(text).toContain("chassis.drive_angle_set(90_deg);");
  expect(text).toContain("chassis.pid_drive_set(-24_in, 60, true);");
  // a path name containing "*/" must not close the comment around the planner data early
  const dataLine = text.split("\n").find(line => line.startsWith("#PATH.JERRYIO-DATA"))!;
  expect(dataLine).not.toContain("*/");

  const data = format.importPDJDataFromFile(file.slice().buffer)!;
  app.paths = [];
  await (app as MainApp).importPDJData(data);

  const loaded = app.paths[0];
  const pc = loaded.pc as PathConfigImpl;
  expect(loaded.name).toBe("back */ away");
  expect(pc.speed.valueOf()).toBe(60);
  expect(pc.backward).toBe(true);
  expect(loaded.segments[0].first.heading).toBe(90);
});
