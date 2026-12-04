// The world of Thalassa-9: five greenhouse domes, five named sites, the
// storm season, and the rules that keep the domes alive or kill them.
//
// A sol lasts SOL_SECONDS. Each sol the storm's base strength grows, domes
// drink water and burn power, crops grow only while fed, and the storm
// chews at every dome's integrity. The rover hauls water-ice, geothermal
// power and salvage to the domes; salvage patches integrity. A dome whose
// integrity hits zero goes dark. All five dark ends the run. Any dome still
// breathing at the end of sol 30 wins it.
import {
  COLORS,
  DOME,
  ROVER,
  SCORE,
  SITE_YIELD_SECONDS,
  SOL_SECONDS,
  STORM,
  TOTAL_SOLS,
  WORLD_H,
  WORLD_W,
} from './config.js';
import { clamp, distance, makeRng, pick, range } from './random.js';
import { DISCOVERY_TEXT, logEntry, makeJournal, stepJournal, toast } from './journal.js';
import { cargoCount, cargoFull, clampToWorld, makeRover, stepRover } from './rover.js';

const DOME_DEFS = [
  { name: 'AURORA', x: 520, y: 420 },
  { name: 'BRAMBLE', x: 1980, y: 380 },
  { name: 'CINDER', x: 1290, y: 900 },
  { name: 'DUNLIN', x: 620, y: 1420 },
  { name: 'EMBER', x: 2050, y: 1380 },
];

const SITE_DEFS = [
  { kind: 'ice', name: 'Ice Field', x: 330, y: 900, stock: 30, yield: 'water' },
  { kind: 'vent', name: 'Geothermal Vent', x: 1290, y: 300, stock: 999, yield: 'power' },
  { kind: 'wreck', name: 'Lander Wreck', x: 2150, y: 900, stock: 18, yield: 'salvage' },
  { kind: 'fossil', name: 'Fossil Bed', x: 900, y: 1650, stock: 12, yield: 'salvage' },
  { kind: 'relay', name: 'Buried Relay', x: 2250, y: 1550, stock: 0, yield: null },
];

export function createWorld(seed) {
  const rng = makeRng(seed || 7);
  const rocks = [];
  for (let i = 0; i < 90; i += 1) {
    rocks.push({
      x: range(rng, 60, WORLD_W - 60),
      y: range(rng, 60, WORLD_H - 60),
      r: range(rng, 4, 18),
      shade: pick(rng, [COLORS.groundDark, COLORS.groundLight, COLORS.dust]),
    });
  }
  const craters = [];
  for (let i = 0; i < 14; i += 1) {
    craters.push({ x: range(rng, 120, WORLD_W - 120), y: range(rng, 120, WORLD_H - 120), r: range(rng, 26, 70) });
  }
  const domes = DOME_DEFS.map((def) => ({
    ...def,
    water: 62,
    power: 58,
    biomass: 18,
    integrity: 100,
    alive: true,
    crops: 30,
  }));
  const sites = SITE_DEFS.map((def) => ({ ...def, maxStock: def.stock, found: false, foundSol: 0 }));
  const world = {
    seed: seed || 7,
    rng,
    rocks,
    craters,
    domes,
    sites,
    rover: makeRover(1290, 1080, -Math.PI / 2),
    journal: makeJournal(),
    sol: 1,
    solTime: 0,
    storm: STORM.baseStart,
    gustPhase: rng() * Math.PI * 2,
    elapsed: 0,
    over: false,
    won: false,
    score: 0,
    harvested: 0,
    delivered: 0,
    phase: 'title',
    scanLeft: 0,
    relayFound: false,
    dust: [],
  };
  for (let i = 0; i < 140; i += 1) {
    world.dust.push({ x: rng() * WORLD_W, y: rng() * WORLD_H, s: range(rng, 0.4, 1.4), o: range(rng, 0.15, 0.6) });
  }
  logEntry(world.journal, 1, 'Sol 1 — crew awake. Five domes green, storm season opening.', 'note');
  return world;
}

export function resetWorld(world, seed) {
  const fresh = createWorld(seed || world.seed);
  Object.keys(fresh).forEach((key) => {
    world[key] = fresh[key];
  });
  return world;
}

export function domesAlive(world) {
  return world.domes.filter((dome) => dome.alive).length;
}

export function totalBiomass(world) {
  return Math.round(world.domes.reduce((sum, dome) => sum + (dome.alive ? dome.biomass : 0), 0));
}

export function totalWater(world) {
  return Math.round(world.domes.reduce((sum, dome) => sum + (dome.alive ? dome.water : 0), 0));
}

export function totalPower(world) {
  return Math.round(world.domes.reduce((sum, dome) => sum + (dome.alive ? dome.power : 0), 0));
}

export function computeScore(world) {
  const found = world.sites.filter((site) => site.found).length;
  return (
    found * SCORE.perDiscovery +
    domesAlive(world) * SCORE.perDomeAlive +
    totalBiomass(world) * SCORE.perBiomass +
    world.harvested * SCORE.perSalvageBanked
  );
}

export function nearestDome(world, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const dome of world.domes) {
    if (!dome.alive) continue;
    const d = distance(x, y, dome.x, dome.y);
    if (d < bestDist) {
      bestDist = d;
      best = dome;
    }
  }
  return best === null ? null : { dome: best, dist: bestDist };
}

export function nearestSite(world, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const site of world.sites) {
    const d = distance(x, y, site.x, site.y);
    if (d < bestDist) {
      bestDist = d;
      best = site;
    }
  }
  return best === null ? null : { site: best, dist: bestDist };
}

function discover(world, site) {
  if (site.found) return;
  site.found = true;
  site.foundSol = world.sol;
  if (site.kind === 'relay') world.relayFound = true;
  logEntry(world.journal, world.sol, `Sol ${world.sol} — ${DISCOVERY_TEXT[site.kind]}`, 'find');
  toast(world.journal, `FOUND: ${site.name}`, 'find');
}

function stormStrength(world) {
  const base = STORM.baseStart + (world.sol - 1) * STORM.perSol;
  const gust = Math.sin(world.elapsed * 0.11 + world.gustPhase) * STORM.gustAmp;
  return clamp(base + gust, 0.05, 1);
}

function endSol(world) {
  world.sol += 1;
  world.solTime = 0;
  if (world.sol > TOTAL_SOLS) {
    world.won = domesAlive(world) > 0;
    world.over = true;
    world.score = computeScore(world);
    logEntry(
      world.journal,
      TOTAL_SOLS,
      world.won
        ? `Sol ${TOTAL_SOLS} — season over. The domes held. The crew eats greens tonight.`
        : `Sol ${TOTAL_SOLS} — season over. The last dome went dark.`,
      world.won ? 'win' : 'lose',
    );
    return;
  }
  logEntry(world.journal, world.sol, `Sol ${world.sol} — the storm builds. Hold the domes.`, 'storm');
  toast(world.journal, `SOL ${world.sol} — STORM RISING`, 'storm');
}

// One work tick while the player holds E near a site or a dome.
function doWork(world, dt) {
  const rover = world.rover;
  const siteHit = nearestSite(world, rover.x, rover.y);
  const domeHit = nearestDome(world, rover.x, rover.y);

  if (siteHit && siteHit.dist < ROVER.workRange + 30 && siteHit.site.stock > 0 && siteHit.site.yield) {
    const site = siteHit.site;
    discover(world, site);
    rover.workTarget = { kind: 'site', name: site.name };
    rover.workProgress += dt / SITE_YIELD_SECONDS;
    if (rover.workProgress >= 1) {
      rover.workProgress = 0;
      if (!cargoFull(rover)) {
        rover.cargo[site.yield] += 1;
        if (site.kind !== 'vent') site.stock -= 1;
        world.harvested += 1;
      }
    }
    return;
  }
  if (siteHit && siteHit.dist < ROVER.workRange + 60 && siteHit.site.kind === 'relay') {
    discover(world, siteHit.site);
    rover.workTarget = { kind: 'site', name: siteHit.site.name };
    return;
  }
  if (domeHit && domeHit.dist < DOME.radius + ROVER.dockRange) {
    const dome = domeHit.dome;
    rover.workTarget = { kind: 'dome', name: dome.name };
    // Unload cargo into the dome's stores, one unit per work beat.
    rover.workProgress += dt / SITE_YIELD_SECONDS;
    if (rover.workProgress >= 1) {
      rover.workProgress = 0;
      if (rover.cargo.water > 0) {
        dome.water = Math.min(DOME.storeMax, dome.water + DOME.unloadWater);
        rover.cargo.water -= 1;
        world.delivered += 1;
      } else if (rover.cargo.power > 0) {
        dome.power = Math.min(DOME.storeMax, dome.power + DOME.unloadPower);
        rover.cargo.power -= 1;
        world.delivered += 1;
      } else if (rover.cargo.salvage > 0) {
        dome.integrity = Math.min(DOME.storeMax, dome.integrity + DOME.repairPerSalvage);
        rover.cargo.salvage -= 1;
        world.delivered += 1;
      }
    }
    // Docked: the rover recharges from the dome's power. A dome with no
    // power left still gives the rover's own solar panels a slow trickle,
    // so a drained rover is never stranded for good.
    if (rover.battery < ROVER.batteryMax) {
      if (dome.power > 1) {
        rover.battery = Math.min(ROVER.batteryMax, rover.battery + DOME.rechargeRate * dt);
        dome.power = Math.max(0, dome.power - DOME.rechargeCost * dt);
      } else {
        rover.battery = Math.min(ROVER.batteryMax, rover.battery + DOME.solarTrickle * dt);
      }
    }
    return;
  }
  rover.workTarget = null;
  rover.workProgress = 0;
}

export function stepWorld(world, input, dt) {
  if (world.phase !== 'play' || world.over) return;
  world.elapsed += dt;
  world.solTime += dt;
  world.storm = stormStrength(world);
  stepJournal(world.journal, dt);
  if (world.scanLeft > 0) world.scanLeft -= dt;

  stepRover(world.rover, input, dt, world.elapsed);
  clampToWorld(world.rover, WORLD_W, WORLD_H, 30);

  // Passing close to a site marks it found.
  const near = nearestSite(world, world.rover.x, world.rover.y);
  if (near && near.dist < 150) discover(world, near.site);

  if (input.work) doWork(world, dt);
  else {
    world.rover.workTarget = null;
    world.rover.workProgress = 0;
  }

  if (input.scan && world.rover.battery >= ROVER.scanCost) {
    world.rover.battery -= ROVER.scanCost;
    world.scanLeft = 4;
    input.scan = false;
  }

  // Geothermal trickle: parked at the vent, the battery sips heat.
  const vent = world.sites.find((site) => site.kind === 'vent');
  if (vent && distance(world.rover.x, world.rover.y, vent.x, vent.y) < 110) {
    world.rover.battery = Math.min(ROVER.batteryMax, world.rover.battery + 9 * dt);
  }

  // Dome upkeep: drink, burn, grow, wither, and take storm damage.
  for (const dome of world.domes) {
    if (!dome.alive) continue;
    dome.water = Math.max(0, dome.water - DOME.waterUse * dt);
    dome.power = Math.max(0, dome.power - DOME.powerUse * dt);
    const fed = dome.water > DOME.cropNeedWater && dome.power > DOME.cropNeedPower;
    if (fed) dome.biomass = Math.min(DOME.storeMax, dome.biomass + DOME.cropGrow * dt);
    else dome.biomass = Math.max(0, dome.biomass - DOME.wither * dt);
    const mult = dome.power < 20 ? STORM.lowPowerMult : 1;
    dome.integrity -= world.storm * STORM.damage * mult * dt;
    if (dome.integrity <= 0) {
      dome.integrity = 0;
      dome.alive = false;
      dome.biomass = 0;
      logEntry(world.journal, world.sol, `Sol ${world.sol} — Dome ${dome.name} went dark.`, 'lose');
      toast(world.journal, `DOME ${dome.name} LOST`, 'lose');
    }
  }

  // Ice slowly grows back, and the storm strips dust off the wreck and the
  // fossil bed, exposing fresh salvage — nothing the crew needs runs dry.
  const ice = world.sites.find((site) => site.kind === 'ice');
  if (ice && ice.stock < ice.maxStock) ice.stock = Math.min(ice.maxStock, ice.stock + 0.02 * dt);
  for (const kind of ['wreck', 'fossil']) {
    const site = world.sites.find((s) => s.kind === kind);
    if (site && site.stock < site.maxStock) site.stock = Math.min(site.maxStock, site.stock + 0.04 * dt);
  }

  world.score = computeScore(world);
  if (domesAlive(world) === 0) {
    world.over = true;
    world.won = false;
    world.score = computeScore(world);
    logEntry(world.journal, world.sol, `Sol ${world.sol} — every dome dark. The season is lost.`, 'lose');
    return;
  }
  if (world.solTime >= SOL_SECONDS) endSol(world);
}
