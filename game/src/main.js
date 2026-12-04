// DOMES OF THALASSA — boot, input, and the frame loop. Played with
// keyboard and mouse: WASD/arrows drive, E works, Q pings a scan, P pauses,
// M mutes, R restarts. Clicking the map sends the rover to that spot;
// the on-screen SCAN and WORK buttons work by mouse too.
//
// ?shot=cover|ice|storm|log&seed=N stages one screenshot scene instead of
// starting the title screen: the world is played forward by an autopilot
// and frozen on one frame, then rendered once.
import { VIEW_H, VIEW_W } from './config.js';
import { cameraFor, render } from './render.js';
import { stageShot } from './shots.js';
import { createWorld, resetWorld, stepWorld } from './world.js';
import {
  makeAudio,
  soundAlarm,
  soundDeliver,
  soundFind,
  soundPickup,
  soundScan,
  unlockAudio,
} from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 7) || 7;
const shotName = params.get('shot');

const world = createWorld(seed);
const audio = makeAudio();
const view = { screen: 'title' };
const input = { up: false, down: false, left: false, right: false, work: false, scan: false };
let layout = { buttons: [] };
let workMouse = false;
let lastFrame = performance.now();

// Event notes: the sounds fire when these counts move.
let seenFound = 0;
let seenHarvested = 0;
let seenDelivered = 0;
let seenLost = 5;

function toWorld(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = VIEW_W / rect.width;
  const scaleY = VIEW_H / rect.height;
  const sx = (clientX - rect.left) * scaleX;
  const sy = (clientY - rect.top) * scaleY;
  const cam = cameraFor(world);
  const z = cam.z || 1;
  // Inverse of the render transform: screen -> world under camera zoom.
  return { x: cam.x + sx / z, y: cam.y + (sy - cam.oy) / z, sx, sy };
}

function buttonAt(sx, sy) {
  for (const b of layout.buttons) {
    if (sx >= b.x && sx <= b.x + b.w && sy >= b.y && sy <= b.y + b.h) return b.id;
  }
  return null;
}

function startGame() {
  if (view.screen === 'title') {
    resetWorld(world, seed);
    world.phase = 'play';
    view.screen = 'play';
    seenFound = 0;
    seenHarvested = 0;
    seenDelivered = 0;
    seenLost = 5;
    unlockAudio(audio);
  }
}

function restartGame() {
  resetWorld(world, seed);
  world.phase = 'play';
  view.screen = 'play';
  seenFound = 0;
  seenHarvested = 0;
  seenDelivered = 0;
  seenLost = 5;
}

function keyDown(event) {
  if (event.repeat) return;
  switch (event.code) {
    case 'KeyW':
    case 'ArrowUp':
      input.up = true;
      break;
    case 'KeyS':
    case 'ArrowDown':
      input.down = true;
      break;
    case 'KeyA':
    case 'ArrowLeft':
      input.left = true;
      break;
    case 'KeyD':
    case 'ArrowRight':
      input.right = true;
      break;
    case 'KeyE':
      input.work = true;
      break;
    case 'KeyQ':
      input.scan = true;
      soundScan(audio);
      break;
    case 'KeyP':
      if (view.screen === 'play') {
        view.screen = 'paused';
        world.phase = 'paused';
      } else if (view.screen === 'paused') {
        view.screen = 'play';
        world.phase = 'play';
      }
      break;
    case 'KeyM':
      audio.muted = !audio.muted;
      break;
    case 'KeyR':
      if (view.screen === 'over') restartGame();
      break;
    case 'Enter':
    case 'Space':
      if (view.screen === 'title') startGame();
      else if (view.screen === 'over') restartGame();
      break;
    default:
      break;
  }
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
    event.preventDefault();
  }
}

function keyUp(event) {
  switch (event.code) {
    case 'KeyW':
    case 'ArrowUp':
      input.up = false;
      break;
    case 'KeyS':
    case 'ArrowDown':
      input.down = false;
      break;
    case 'KeyA':
    case 'ArrowLeft':
      input.left = false;
      break;
    case 'KeyD':
    case 'ArrowRight':
      input.right = false;
      break;
    case 'KeyE':
      input.work = false;
      break;
    default:
      break;
  }
}

function pointerDown(event) {
  unlockAudio(audio);
  const pos = toWorld(event.clientX, event.clientY);
  if (view.screen === 'title') {
    startGame();
    return;
  }
  if (view.screen === 'over') return;
  if (view.screen !== 'play') return;
  const hit = buttonAt(pos.sx, pos.sy);
  if (hit === 'scan') {
    input.scan = true;
    soundScan(audio);
    return;
  }
  if (hit === 'work') {
    workMouse = true;
    input.work = true;
    return;
  }
  if (pos.sy > 56 && pos.sx < VIEW_W - 264) {
    world.rover.waypoint = { x: pos.x, y: pos.y };
  }
}

function pointerUp() {
  if (workMouse) {
    workMouse = false;
    input.work = false;
  }
}

window.addEventListener('keydown', keyDown);
window.addEventListener('keyup', keyUp);
canvas.addEventListener('pointerdown', pointerDown);
window.addEventListener('pointerup', pointerUp);
window.addEventListener('blur', () => {
  input.up = input.down = input.left = input.right = input.work = false;
});

function frame(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  if (view.screen === 'play') {
    const before = world.rover.cargo.water + world.rover.cargo.power + world.rover.cargo.salvage;
    stepWorld(world, input, dt);
    input.scan = false;
    const after = world.rover.cargo.water + world.rover.cargo.power + world.rover.cargo.salvage;
    const found = world.sites.filter((s) => s.found).length;
    if (found > seenFound) {
      soundFind(audio);
      seenFound = found;
    } else if (after > before) {
      soundPickup(audio);
    }
    if (world.delivered > seenDelivered) {
      soundDeliver(audio);
      seenDelivered = world.delivered;
    }
    const alive = world.domes.filter((d) => d.alive).length;
    if (alive < seenLost) {
      soundAlarm(audio);
      seenLost = alive;
    }
    if (world.over) {
      view.screen = 'over';
      world.phase = 'over';
    }
  }
  layout = render(ctx, world, view);
  requestAnimationFrame(frame);
}

if (shotName) {
  // Screenshot mode: stage the scene, paint one frame, stop.
  const staged = stageShot(shotName, world, stepWorld);
  view.screen = staged.screen;
  world.phase = 'play';
  layout = render(ctx, world, view);
  document.title = `DOMES OF THALASSA — ${shotName}`;
  window.__thalassa = { world, view, shot: shotName };
  window.__shotDone = true;
} else {
  window.__thalassa = { world, view };
  requestAnimationFrame(frame);
}
