// The rover: a six-wheeled hauler with weight. Thrust pushes it forward,
// turning swings its nose, dust drag bleeds speed. It can also steer itself
// toward a waypoint the player clicks on the map.
import { CARGO_CAPACITY, ROVER } from './config.js';
import { angleDelta, clamp } from './random.js';

export function makeRover(x, y, angle) {
  return {
    x,
    y,
    angle: angle || 0,
    vx: 0,
    vy: 0,
    battery: ROVER.batteryMax,
    waypoint: null,
    cargo: { water: 0, power: 0, salvage: 0 },
    workProgress: 0,
    workTarget: null,
    scanUntil: 0,
    moving: false,
  };
}

export function cargoCount(rover) {
  return rover.cargo.water + rover.cargo.power + rover.cargo.salvage;
}

export function cargoFull(rover) {
  return cargoCount(rover) >= CARGO_CAPACITY;
}

export function stepRover(rover, input, dt, now) {
  // Keyboard drive: W/S thrust and brake, A/D turn. A clicked waypoint
  // steers the rover on its own until the player drives or clicks again.
  let thrust = 0;
  let turn = 0;
  if (input.up) thrust += 1;
  if (input.down) thrust -= 0.55;
  if (input.left) turn -= 1;
  if (input.right) turn += 1;
  if (thrust !== 0 || turn !== 0) rover.waypoint = null;

  if (rover.waypoint && thrust === 0 && turn === 0) {
    const dx = rover.waypoint.x - rover.x;
    const dy = rover.waypoint.y - rover.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < 24) {
      rover.waypoint = null;
    } else {
      const want = Math.atan2(dy, dx);
      const d = angleDelta(rover.angle, want);
      turn = clamp(d * 2.2, -1, 1);
      thrust = Math.abs(d) > 1.2 ? 0.25 : 1;
    }
  }

  rover.angle += turn * 2.6 * dt;
  const accel = thrust >= 0 ? ROVER.thrust : ROVER.reverse;
  rover.vx += Math.cos(rover.angle) * accel * thrust * dt;
  rover.vy += Math.sin(rover.angle) * accel * thrust * dt;

  // Dust drag: speed bleeds off a little every step.
  const drag = Math.exp(-ROVER.drag * dt);
  rover.vx *= drag;
  rover.vy *= drag;
  const speed = Math.sqrt(rover.vx * rover.vx + rover.vy * rover.vy);
  if (speed > ROVER.maxSpeed) {
    rover.vx = (rover.vx / speed) * ROVER.maxSpeed;
    rover.vy = (rover.vy / speed) * ROVER.maxSpeed;
  }
  rover.x += rover.vx * dt;
  rover.y += rover.vy * dt;
  rover.moving = speed > 12;

  // Driving eats battery; standing still does not.
  if (rover.moving && thrust !== 0) {
    rover.battery = Math.max(0, rover.battery - ROVER.driveDrain * dt);
  }
  if (rover.battery <= 0) {
    // Dead battery: the rover crawls at a limp until it is recharged.
    rover.vx *= 0.9;
    rover.vy *= 0.9;
  }
  return rover;
}

export function clampToWorld(rover, width, height, margin) {
  rover.x = clamp(rover.x, margin, width - margin);
  rover.y = clamp(rover.y, margin, height - margin);
}
