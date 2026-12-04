// Staged screenshot scenes (?shot=cover|ice|storm|log). Each one plays the
// real rules forward from a fresh world, steered by a simple autopilot
// (drive at the nearest site with stock, work it, haul the cargo to the
// neediest dome), so the frame is what real play looks like and the same
// seed always gives the same frame.
import { DOME, ROVER } from './config.js';
import { angleDelta, distance } from './random.js';
import { cargoFull } from './rover.js';
import { nearestDome, resetWorld } from './world.js';

const STEP = 1 / 30;

/** Steer toward `goal`; hold work once inside its radius. Eases off the
 * thrust and brakes when close, so the rover settles on the spot instead
 * of circling it. */
function pilotInput(world, goal) {
  const rover = world.rover;
  const input = { up: false, down: false, left: false, right: false, work: false, scan: false };
  const dist = distance(rover.x, rover.y, goal.x, goal.y);
  if (dist < goal.radius) {
    input.work = true;
    return input;
  }
  const want = Math.atan2(goal.y - rover.y, goal.x - rover.x);
  const turn = angleDelta(rover.angle, want);
  if (turn > 0.22) input.right = true;
  else if (turn < -0.22) input.left = true;
  const speed = Math.sqrt(rover.vx * rover.vx + rover.vy * rover.vy);
  if (dist < 170 && speed > 70) input.down = true;
  else input.up = Math.abs(turn) < 1.1;
  return input;
}

function run(world, seconds, pickGoal, stepFn) {
  const steps = Math.floor(seconds / STEP);
  let recharging = false;
  for (let i = 0; i < steps; i += 1) {
    if (world.over) break;
    // Hysteresis: once the battery is low, stay docked until it is
    // nearly full — driving off half-charged just strands the rover.
    if (world.rover.battery < 30) recharging = true;
    if (recharging && world.rover.battery >= 85) recharging = false;
    let goal;
    if (recharging) {
      const hit = nearestDome(world, world.rover.x, world.rover.y);
      goal = hit ? { x: hit.dome.x, y: hit.dome.y, radius: DOME.radius + ROVER.dockRange - 20 } : null;
    } else {
      goal = pickGoal(world);
    }
    if (!goal) break;
    const input = pilotInput(world, goal);
    stepFn(input, STEP);
  }
}

function nearestStockSite(world) {
  let best = null;
  let bestDist = Infinity;
  for (const site of world.sites) {
    if (!site.yield || site.stock <= 0) continue;
    const d = distance(world.rover.x, world.rover.y, site.x, site.y);
    if (d < bestDist) {
      bestDist = d;
      best = site;
    }
  }
  return best;
}

function goalFor(world, forcedKind) {
  const rover = world.rover;
  // A dead battery strands the rover: recharge outranks everything.
  if (rover.battery < 15) {
    const hit = nearestDome(world, rover.x, rover.y);
    if (hit) return { x: hit.dome.x, y: hit.dome.y, radius: DOME.radius + ROVER.dockRange - 20 };
  }
  // A dome about to fail comes next: haul salvage to it, or go get some.
  const hurting = world.domes
    .filter((dome) => dome.alive && dome.integrity < 55)
    .sort((a, b) => a.integrity - b.integrity)[0];
  if (hurting && rover.cargo.salvage > 0) {
    return { x: hurting.x, y: hurting.y, radius: DOME.radius + ROVER.dockRange - 20 };
  }
  if (hurting && rover.cargo.salvage === 0) {
    const salvageSite = world.sites.find((s) => s.yield === 'salvage' && s.stock > 0);
    if (salvageSite) return { x: salvageSite.x, y: salvageSite.y, radius: ROVER.workRange + 20 };
  }
  if (cargoFull(rover)) {
    const hit = nearestDome(world, rover.x, rover.y);
    if (hit) return { x: hit.dome.x, y: hit.dome.y, radius: DOME.radius + ROVER.dockRange - 20 };
  }
  if (rover.battery < 30) {
    const hit = nearestDome(world, rover.x, rover.y);
    if (hit) return { x: hit.dome.x, y: hit.dome.y, radius: DOME.radius + ROVER.dockRange - 20 };
  }
  if (forcedKind) {
    const site = world.sites.find((s) => s.kind === forcedKind);
    if (site) return { x: site.x, y: site.y, radius: ROVER.workRange + 20 };
  }
  const site = nearestStockSite(world);
  if (site) return { x: site.x, y: site.y, radius: ROVER.workRange + 20 };
  const hit = nearestDome(world, rover.x, rover.y);
  if (hit) return { x: hit.dome.x, y: hit.dome.y, radius: DOME.radius + ROVER.dockRange - 20 };
  return null;
}

// Top the domes up before a long staged run so the storm cannot kill the
// scene while the autopilot is still driving.
function steadyDomes(world) {
  for (const dome of world.domes) {
    dome.water = Math.max(dome.water, 70);
    dome.power = Math.max(dome.power, 70);
    dome.integrity = Math.max(dome.integrity, 90);
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * `step` is the world's step function, passed in to keep this module free
 * of a circular import with world.js.
 */
export function stageShot(name, world, step) {
  resetWorld(world, world.seed);
  world.phase = 'play';
  const stepFn = (input, dt) => step(world, input, dt);
  if (name === 'ice') {
    // Drive to the ice field and freeze mid-harvest, cargo part full —
    // the frame must show the ice itself, not the dome the haul ends at.
    const ice = world.sites.find((s) => s.kind === 'ice');
    const steps = Math.floor(60 / STEP);
    for (let i = 0; i < steps; i += 1) {
      if (world.over) break;
      const input = pilotInput(world, { x: ice.x, y: ice.y, radius: ROVER.workRange + 20 });
      stepFn(input, STEP);
      const near = distance(world.rover.x, world.rover.y, ice.x, ice.y) < ROVER.workRange + 20;
      if (near && world.rover.cargo.water >= 2) break;
    }
    // Staging-only render flags: frost tint + halo around the ice field.
    world.frost = true;
    return { screen: 'play' };
  }
  if (name === 'storm') {
    world.sol = 18;
    world.solTime = 32;
    steadyDomes(world);
    const cinder = world.domes.find((d) => d.name === 'CINDER');
    if (cinder) {
      cinder.integrity = 32;
      cinder.water = 18;
    }
    run(world, 45, (w) => goalFor(w, 'wreck'), stepFn);
    return { screen: 'play' };
  }
  if (name === 'log') {
    world.sol = 18;
    world.solTime = 20;
    steadyDomes(world);
    // Visit every site in turn so the log fills with findings; freeze the
    // moment the fifth one lands, before the storm can answer back.
    const queue = ['ice', 'vent', 'wreck', 'fossil', 'relay'];
    const pickQueued = (w) => {
      const next = queue.find((kind) => {
        const site = w.sites.find((s) => s.kind === kind);
        return site && !site.found;
      });
      // The last site gets a clean dash: no repair detour steals it.
      if (next === 'relay') {
        const site = w.sites.find((s) => s.kind === 'relay');
        return { x: site.x, y: site.y, radius: ROVER.workRange + 20 };
      }
      if (next) return goalFor(w, next);
      return goalFor(w, 'fossil');
    };
    const logSteps = Math.floor(320 / STEP);
    for (let i = 0; i < logSteps; i += 1) {
      if (world.over) break;
      const goal = pickQueued(world);
      if (!goal) break;
      stepFn(pilotInput(world, goal), STEP);
      if (world.sites.every((site) => site.found)) break;
    }
    // Staging-only render flags: dusk palette + dome lamplight, and a
    // tight camera on the rover + relay + nearest dome (midpoint focus).
    world.dusk = true;
    world.camZoom = 1.45;
    const nearDome = nearestDome(world, world.rover.x, world.rover.y);
    if (nearDome) {
      world.camFocus = {
        x: (world.rover.x + nearDome.dome.x) / 2,
        y: (world.rover.y + nearDome.dome.y) / 2,
      };
    }
    return { screen: 'play' };
  }
  // Cover: ordinary mid-game play, a few sols in.
  world.sol = 4;
  world.solTime = 25;
  steadyDomes(world);
  run(world, 45, (w) => goalFor(w, null), stepFn);
  // Staging-only render flag: wide camera — two domes + rover + a site
  // in one frame.
  world.camZoom = 0.72;
  return { screen: 'play' };
}
