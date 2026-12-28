// Pure code generation: waypoints in, EZ-Template relative turn/drive moves out. No odometry.
// Coordinates are x = east, y = north; headings are degrees clockwise from north.

export interface PlannedPoint {
  x: number; // inches
  y: number; // inches
  heading: number; // only the very first point's heading is used (how the robot is placed)
}

export interface PlannedPath {
  name: string;
  speed: number;
  backward: boolean;
  points: PlannedPoint[];
}

const TURN_SPEED = 90;
const SAME_HEADING_DEG = 0.5;
const SAME_SPOT_IN = 1;

/** Wraps to (-180, 180] */
function wrap(deg: number): number {
  const d = ((deg % 360) + 360) % 360;
  return d > 180 ? d - 360 : d;
}

function format(num: number): string {
  const rounded = Math.round(num * 10) / 10;
  return (rounded === 0 ? 0 : rounded).toString();
}

export function generateEzTemplateCode(paths: PlannedPath[], functionName: string = "planned_auton"): string {
  const used = paths.filter(path => path.points.length > 1);
  if (used.length === 0) return `void ${functionName}() {}\n`;

  const start = used[0].points[0];
  let x = start.x;
  let y = start.y;
  let facing = wrap(start.heading);

  const lines: string[] = [
    `// Place the robot on the first point, facing ${format(facing)} degrees (0 = up the field, clockwise).`,
    `void ${functionName}() {`,
    `  chassis.drive_angle_set(${format(facing)}_deg);`
  ];

  const moveTo = (point: PlannedPoint, speed: number, backward: boolean) => {
    const dx = point.x - x;
    const dy = point.y - y;
    const distance = Math.hypot(dx, dy);
    if (distance < 0.05) return;

    const travel = (Math.atan2(dx, dy) * 180) / Math.PI;
    const target = wrap(backward ? travel + 180 : travel);

    if (Math.abs(wrap(target - facing)) > SAME_HEADING_DEG) {
      lines.push(`  chassis.pid_turn_set(${format(target)}_deg, ${TURN_SPEED}, ez::shortest);`);
      lines.push(`  chassis.pid_wait();`);
      facing = target;
    }

    lines.push(`  chassis.pid_drive_set(${format(backward ? -distance : distance)}_in, ${speed}, true);`);
    lines.push(`  chassis.pid_wait();`);
    x = point.x;
    y = point.y;
  };

  for (const path of used) {
    // 90 only when there is no number (e.g. an emptied field); 0 clamps to the minimum, 1
    const entered = Number.isNaN(path.speed) ? 90 : Math.abs(path.speed);
    const speed = Math.round(Math.min(127, Math.max(1, entered)));
    lines.push("", `  // ${path.name.replace(/[\r\n\\]+/g, " ")}${path.backward ? " (backward)" : ""}`);

    const first = path.points[0];
    if (Math.hypot(first.x - x, first.y - y) > SAME_SPOT_IN) {
      lines.push(`  // This path starts away from where the last one ended: driving there first.`);
      moveTo(first, speed, false);
    }

    path.points.slice(1).forEach(point => moveTo(point, speed, path.backward));
  }

  lines.push("}");
  return lines.join("\n") + "\n";
}
