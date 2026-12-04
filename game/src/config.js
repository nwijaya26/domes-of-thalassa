// DOMES OF THALASSA — tuning and world constants. One place for every
// number the rules use, so a balance pass touches this file alone.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WORLD_W = 2600;
export const WORLD_H = 1800;

export const SOL_SECONDS = 60;
export const TOTAL_SOLS = 30;
export const CARGO_CAPACITY = 6;

export const ROVER = {
  radius: 16,
  thrust: 260,
  reverse: 120,
  turn: 2.6,
  drag: 0.9,
  maxSpeed: 240,
  batteryMax: 100,
  driveDrain: 3.5,
  scanCost: 6,
  workRange: 74,
  dockRange: 96,
};

export const DOME = {
  radius: 64,
  storeMax: 100,
  waterUse: 0.16,
  powerUse: 0.12,
  cropGrow: 0.55,
  cropNeedWater: 25,
  cropNeedPower: 25,
  wither: 0.8,
  unloadWater: 20,
  unloadPower: 20,
  repairPerSalvage: 22,
  rechargeRate: 26,
  rechargeCost: 0.5,
  solarTrickle: 3,
};

export const STORM = {
  baseStart: 0.12,
  perSol: 0.028,
  gustAmp: 0.16,
  damage: 0.38,
  lowPowerMult: 1.6,
  batteryDrain: 0,
};

export const SITE_YIELD_SECONDS = 1.1;
export const SCAN_SECONDS = 4;
export const SCAN_RANGE_BASE = 520;

export const SCORE = {
  perDiscovery: 50,
  perDomeAlive: 100,
  perBiomass: 1,
  perSalvageBanked: 4,
};

// Palette: rust dust, teal glass, amber power, pale ice.
export const COLORS = {
  ground: '#8a5a3b',
  groundDark: '#6e452c',
  groundLight: '#a4714e',
  dust: '#c98f5f',
  domeGlass: 'rgba(120, 220, 200, 0.28)',
  domeRim: '#7fe0c8',
  crop: '#7ddc6a',
  cropDark: '#3f9e4d',
  ice: '#bfe9ff',
  iceDeep: '#6fb7e8',
  vent: '#ff9a3c',
  ventCore: '#ffd23c',
  wreck: '#5b6470',
  fossil: '#e8dcc0',
  relay: '#dfe6ee',
  roverBody: '#e8b23c',
  roverDark: '#8a6a1f',
  hud: '#101820',
  hudLine: '#2c4250',
  text: '#f2ead8',
  textDim: '#b9ac93',
  danger: '#ff5a4e',
  ok: '#7ddc6a',
  warn: '#ffc23c',
};
