// Every pixel of DOMES OF THALASSA: the surface map, the domes, the sites,
// the rover, the storm, and the HUD with its resource figures and log.
//
// The frame is 1280x720. A dark bar crowns the top (sol, storm, battery,
// cargo, score); the discovery log sits on the right; the rest is the
// surface, seen through a camera that follows the rover. A minimap in the
// lower left keeps the whole map in view.
import { COLORS, DOME, ROVER, STORM, TOTAL_SOLS, VIEW_H, VIEW_W, WORLD_H, WORLD_W } from './config.js';
import { clamp, distance } from './random.js';
import { cargoCount, cargoFull } from './rover.js';
import { domesAlive, nearestDome, nearestSite, totalBiomass, totalPower, totalWater } from './world.js';

const LOG_W = 264;
const HUD_H = 56;
const MAP_W = 208;
const MAP_H = 144;
const SKY_H = 64;
const PLAY_W = VIEW_W - LOG_W;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, fill, back) {
  ctx.fillStyle = back || 'rgba(0,0,0,0.55)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w * clamp(frac, 0, 1), h);
}

function drawGround(ctx, world, cam) {
  ctx.fillStyle = COLORS.ground;
  ctx.fillRect(cam.x, cam.y, cam.w, cam.h);
  // Dusk (log shot only): a cold blue-brown night falls on the ground.
  if (world.dusk) {
    ctx.fillStyle = 'rgba(22,18,48,0.5)';
    ctx.fillRect(cam.x, cam.y, cam.w, cam.h);
  }
  // Frost (ice shot only): pale blue tint pooled around the ice field.
  if (world.frost) {
    const ice = world.sites.find((s) => s.kind === 'ice');
    if (ice) {
      const frost = ctx.createRadialGradient(ice.x, ice.y, 40, ice.x, ice.y, 430);
      frost.addColorStop(0, 'rgba(190,225,255,0.55)');
      frost.addColorStop(0.6, 'rgba(170,210,245,0.22)');
      frost.addColorStop(1, 'rgba(170,210,245,0)');
      ctx.fillStyle = frost;
      ctx.fillRect(ice.x - 430, ice.y - 430, 860, 860);
    }
    ctx.fillStyle = 'rgba(160,200,235,0.07)';
    ctx.fillRect(cam.x, cam.y, cam.w, cam.h);
  }
  // Dune bands.
  ctx.strokeStyle = 'rgba(0,0,0,0.08)';
  ctx.lineWidth = 9;
  for (let i = 0; i < 12; i += 1) {
    const y = 120 + i * 150 + Math.sin(i * 2.3) * 40;
    ctx.beginPath();
    ctx.moveTo(cam.x - 50, y);
    ctx.bezierCurveTo(cam.x + cam.w * 0.3, y + 60, cam.x + cam.w * 0.7, y - 60, cam.x + cam.w + 50, y + 20);
    ctx.stroke();
  }
  for (const crater of world.craters) {
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.beginPath();
    ctx.arc(crater.x, crater.y, crater.r, 0, Math.PI * 2);
    ctx.fill();
    // Muted rim arc: a faint sunlit edge, never a pale scratch.
    ctx.strokeStyle = 'rgba(200,170,140,0.10)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(crater.x, crater.y, crater.r * 0.85, Math.PI * 0.9, Math.PI * 1.9);
    ctx.stroke();
  }
  for (const rock of world.rocks) {
    ctx.fillStyle = rock.shade;
    ctx.beginPath();
    ctx.arc(rock.x, rock.y, rock.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSite(ctx, world, site, now) {
  const pulse = 1 + Math.sin(now * 2 + site.x) * 0.06;
  ctx.save();
  ctx.translate(site.x, site.y);
  ctx.scale(pulse, pulse);
  if (site.kind === 'ice') {
    // Frost halo: a pale ring + glow so the field reads even at 256px.
    const halo = ctx.createRadialGradient(0, 0, 30, 0, 0, world.frost ? 130 : 90);
    halo.addColorStop(0, world.frost ? 'rgba(190,225,255,0.5)' : 'rgba(190,225,255,0.25)');
    halo.addColorStop(1, 'rgba(190,225,255,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, world.frost ? 130 : 90, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(220,240,255,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 58, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = COLORS.iceDeep;
    ctx.beginPath();
    ctx.arc(0, 0, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.ice;
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      const r = 18 + ((i * 13) % 22);
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r - 14);
      ctx.lineTo(Math.cos(a + 0.5) * 10, Math.sin(a + 0.5) * 10 + 12);
      ctx.lineTo(Math.cos(a - 0.5) * 10, Math.sin(a - 0.5) * 10 + 12);
      ctx.closePath();
      ctx.fill();
    }
  } else if (site.kind === 'vent') {
    ctx.fillStyle = '#7a3c14';
    ctx.beginPath();
    ctx.arc(0, 0, 46, 0, Math.PI * 2);
    ctx.fill();
    const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 44);
    glow.addColorStop(0, COLORS.ventCore);
    glow.addColorStop(0.6, COLORS.vent);
    glow.addColorStop(1, 'rgba(255,154,60,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    for (let i = 0; i < 3; i += 1) {
      const wob = Math.sin(now * 1.5 + i * 2) * 8;
      ctx.beginPath();
      ctx.arc(wob, -30 - i * 16, 7 - i, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (site.kind === 'wreck') {
    ctx.fillStyle = COLORS.wreck;
    ctx.save();
    ctx.rotate(0.5);
    ctx.fillRect(-52, -14, 104, 28);
    ctx.fillRect(-30, -30, 46, 18);
    ctx.restore();
    ctx.fillStyle = '#39404c';
    ctx.beginPath();
    ctx.arc(28, 8, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = Math.sin(now * 4) > 0 ? '#ff5a4e' : '#7a2a24';
    ctx.beginPath();
    ctx.arc(-38, -22, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (site.kind === 'fossil') {
    // Fossil bed: muted bone-brown ribs, thin, half-buried under dust
    // mounds — a bed in the ground, never a pale scratch trailing the rover.
    ctx.strokeStyle = '#a98f6a';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let i = 0; i < 5; i += 1) {
      ctx.beginPath();
      ctx.arc(-36 + i * 18, 8, 12, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(58, 4, 8, 0, Math.PI * 2);
    ctx.stroke();
    // Dust mounds bury the lower half of the ribs.
    ctx.fillStyle = 'rgba(138,90,59,0.85)';
    ctx.beginPath();
    ctx.ellipse(-30, 16, 34, 9, 0, 0, Math.PI * 2);
    ctx.ellipse(14, 18, 30, 8, 0, 0, Math.PI * 2);
    ctx.ellipse(52, 14, 16, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(164,113,78,0.7)';
    ctx.beginPath();
    ctx.ellipse(-8, 12, 22, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Buried relay: a dish half out of the dust.
    ctx.fillStyle = '#8a6a4a';
    ctx.beginPath();
    ctx.arc(0, 6, 40, 0, Math.PI);
    ctx.fill();
    ctx.strokeStyle = COLORS.relay;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, 26, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(16, -26);
    ctx.stroke();
    ctx.fillStyle = Math.sin(now * 3) > 0 ? '#7ddc6a' : '#2c6e3f';
    ctx.beginPath();
    ctx.arc(16, -26, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Label + stock while the scan is up or the rover is close.
  const rover = world.rover;
  const near = distance(rover.x, rover.y, site.x, site.y) < 260;
  if (world.scanLeft > 0 || near) {
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    const label = site.found ? site.name.toUpperCase() : '???  —  PING TO MAP';
    const w = ctx.measureText(label).width + 16;
    roundRect(ctx, site.x - w / 2, site.y - 84, w, 22, 6);
    ctx.fill();
    ctx.fillStyle = COLORS.text;
    ctx.fillText(label, site.x, site.y - 68);
    if (site.found && site.yield) {
      ctx.font = '12px system-ui, sans-serif';
      ctx.fillStyle = site.stock > 0 ? COLORS.ice : COLORS.danger;
      ctx.fillText(site.kind === 'vent' ? 'endless heat' : `stock ${Math.floor(site.stock)}`, site.x, site.y - 104);
    }
  }
}

function drawDome(ctx, world, dome, now) {
  const green = dome.alive ? 0.25 + (dome.biomass / 100) * 0.55 : 0.05;
  ctx.save();
  ctx.translate(dome.x, dome.y);
  // Dusk (log shot only): warm lamplight spilling out of the dome.
  if (world.dusk && dome.alive) {
    const lamp = ctx.createRadialGradient(0, 0, 10, 0, 0, DOME.radius + 80);
    lamp.addColorStop(0, 'rgba(255,190,90,0.55)');
    lamp.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = lamp;
    ctx.beginPath();
    ctx.arc(0, 0, DOME.radius + 80, 0, Math.PI * 2);
    ctx.fill();
  }
  // Ground pad.
  ctx.fillStyle = '#4c3a2c';
  ctx.beginPath();
  ctx.arc(0, 0, DOME.radius + 10, 0, Math.PI * 2);
  ctx.fill();
  // Glass.
  const glass = ctx.createRadialGradient(0, -10, 6, 0, -6, DOME.radius);
  glass.addColorStop(0, `rgba(125, 220, 106, ${green})`);
  glass.addColorStop(0.7, dome.alive ? COLORS.domeGlass : 'rgba(90,90,90,0.25)');
  glass.addColorStop(1, 'rgba(120,220,200,0.08)');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.arc(0, 0, DOME.radius, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = dome.alive ? COLORS.domeRim : '#666';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, DOME.radius, Math.PI, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-DOME.radius, 0);
  ctx.lineTo(DOME.radius, 0);
  ctx.stroke();
  // Crop rows inside.
  if (dome.alive && dome.biomass > 4) {
    ctx.fillStyle = dome.biomass > 40 ? COLORS.crop : COLORS.cropDark;
    for (let row = -1; row <= 1; row += 1) {
      for (let i = 0; i < 6; i += 1) {
        const x = -42 + i * 17;
        const y = 2 + row * 12;
        const h = 6 + (dome.biomass / 100) * 14;
        ctx.fillRect(x, y - h, 5, h);
      }
    }
  }
  // Storm cracks on a hurt dome.
  if (dome.alive && dome.integrity < 55) {
    ctx.strokeStyle = 'rgba(255,90,78,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-20, -DOME.radius + 8);
    ctx.lineTo(-8, -34);
    ctx.lineTo(-18, -18);
    ctx.moveTo(24, -DOME.radius + 14);
    ctx.lineTo(14, -30);
    ctx.stroke();
  }
  ctx.restore();

  // Name + integrity bar under the dome.
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = dome.alive ? COLORS.text : COLORS.danger;
  ctx.fillText(dome.alive ? dome.name : `${dome.name} — DARK`, dome.x, dome.y + DOME.radius + 22);
  bar(ctx, dome.x - 34, dome.y + DOME.radius + 28, 68, 5, dome.integrity / 100, dome.integrity < 35 ? COLORS.danger : COLORS.ok);
  if (dome.alive && (dome.water < 25 || dome.power < 25)) {
    const blink = Math.sin(now * 5) > 0;
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillStyle = blink ? COLORS.warn : COLORS.textDim;
    ctx.fillText(dome.water < 25 ? 'THIRSTY' : 'LOW POWER', dome.x, dome.y + DOME.radius + 46);
  }
}

function drawRover(ctx, rover, now) {
  ctx.save();
  ctx.translate(rover.x, rover.y);
  ctx.rotate(rover.angle);
  // 1.5x scale: the rover must read at 256px wide, not be a speck.
  ctx.scale(1.5, 1.5);
  // Headlight cone.
  const beam = ctx.createRadialGradient(26, 0, 4, 60, 0, 90);
  beam.addColorStop(0, 'rgba(255,240,180,0.20)');
  beam.addColorStop(1, 'rgba(255,240,180,0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(14, -8);
  ctx.lineTo(90, -34);
  ctx.lineTo(90, 34);
  ctx.lineTo(14, 8);
  ctx.closePath();
  ctx.fill();
  // Wheels.
  ctx.fillStyle = '#14141a';
  for (const wy of [-14, 0, 14]) {
    ctx.beginPath();
    ctx.arc(wy, -15, 6, 0, Math.PI * 2);
    ctx.arc(wy, 15, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Body: brighter amber, hard dark outline for silhouette.
  ctx.fillStyle = '#f5c33c';
  roundRect(ctx, -20, -12, 42, 24, 6);
  ctx.fill();
  ctx.strokeStyle = '#1a1206';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = '#8a6a1f';
  ctx.fillRect(-20, -12, 10, 24);
  // Mast + dish.
  ctx.strokeStyle = '#3a3a3a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(2, 0);
  ctx.lineTo(10, -16);
  ctx.stroke();
  ctx.fillStyle = '#dfe6ee';
  ctx.beginPath();
  ctx.arc(12, -18, 5, 0, Math.PI * 2);
  ctx.fill();
  // Cargo dots on the flatbed.
  const cargo = [rover.cargo.water, rover.cargo.power, rover.cargo.salvage];
  const cargoColors = [COLORS.iceDeep, COLORS.vent, '#b9ac93'];
  let dot = 0;
  for (let k = 0; k < 3; k += 1) {
    for (let i = 0; i < cargo[k]; i += 1) {
      ctx.fillStyle = cargoColors[k];
      ctx.beginPath();
      ctx.arc(-14 + dot * 8, 8, 3, 0, Math.PI * 2);
      ctx.fill();
      dot += 1;
    }
  }
  ctx.restore();

  // Work progress ring (sized to the 1.5x rover).
  if (rover.workTarget && rover.workProgress > 0) {
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(rover.x, rover.y, 38, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = COLORS.ok;
    ctx.beginPath();
    ctx.arc(rover.x, rover.y, 38, -Math.PI / 2, -Math.PI / 2 + rover.workProgress * Math.PI * 2);
    ctx.stroke();
  }
}

function drawStorm(ctx, world, cam) {
  const raw = world.storm;
  if (raw <= 0.05) return;
  // Visual storm strength ramps steeply: at 34% (cover) barely a breeze,
  // at 70%+ (storm shot) a full dust wall. At dusk (log shot) the storm
  // visuals are muted so the night palette can read.
  const s = world.dusk ? raw * 0.45 : raw;
  const streakA = clamp((raw - 0.35) * 1.4, 0.05, 0.75);
  ctx.save();
  ctx.strokeStyle = `rgba(214,158,102,${world.dusk ? streakA * 0.7 : streakA})`;
  ctx.lineWidth = raw > 0.5 ? 3 : 2;
  for (const p of world.dust) {
    const sx = ((p.x - cam.x + cam.w * 4) % (cam.w + 240)) - 120;
    const sy = ((p.y - cam.y + cam.h * 4) % (cam.h + 240)) - 120;
    const len = (16 + raw * raw * 140) * p.s;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + len, sy + len * 0.22);
    ctx.stroke();
  }
  ctx.restore();
  // Whole-frame darkening + amber dust wash.
  ctx.fillStyle = `rgba(46,24,8,${s * 0.22})`;
  ctx.fillRect(cam.x, cam.y, cam.w, cam.h);
  const haze = ctx.createRadialGradient(
    cam.x + cam.w / 2, cam.y + cam.h / 2, cam.h * 0.2,
    cam.x + cam.w / 2, cam.y + cam.h / 2, cam.h * 0.85,
  );
  haze.addColorStop(0, `rgba(178,122,66,${s * 0.22})`);
  haze.addColorStop(1, `rgba(96,56,28,${s * 0.55})`);
  ctx.fillStyle = haze;
  ctx.fillRect(cam.x, cam.y, cam.w, cam.h);
  // Red vignette at the edges — only once the storm is really blowing.
  const vigA = clamp((s - 0.4) * 1.1, 0, 0.5);
  if (vigA > 0) {
    const vig = ctx.createRadialGradient(
      cam.x + cam.w / 2, cam.y + cam.h / 2, cam.h * 0.3,
      cam.x + cam.w / 2, cam.y + cam.h / 2, cam.h * 0.95,
    );
    vig.addColorStop(0, 'rgba(160,30,20,0)');
    vig.addColorStop(1, `rgba(160,30,20,${vigA})`);
    ctx.fillStyle = vig;
    ctx.fillRect(cam.x, cam.y, cam.w, cam.h);
  }
}

// Screen-space storm overlay (drawn after the sky band, over the whole
// playfield): extra diagonal streaks + red edge vignette so the storm
// survives downscaling to a 256px contact-sheet thumb.
function drawStormOverlay(ctx, world) {
  const s = world.storm;
  // Only in a real blow (and never over the dusk log shot): the overlay
  // is what makes the storm survive downscaling to a 256px thumb.
  if (s <= 0.4 || world.dusk) return;
  const k = (s - 0.4) / 0.6;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, HUD_H, PLAY_W, VIEW_H - HUD_H);
  ctx.clip();
  ctx.strokeStyle = `rgba(226,170,110,${0.2 + k * 0.5})`;
  ctx.lineWidth = 3;
  for (let i = 0; i < 26; i += 1) {
    const x = ((i * 173 + 41) % (PLAY_W + 240)) - 120;
    const y = HUD_H + ((i * 269 + 73) % (VIEW_H - HUD_H + 120)) - 60;
    const len = 40 + k * 150 + (i % 5) * 18;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y + len * 0.2);
    ctx.stroke();
  }
  ctx.fillStyle = `rgba(150,90,40,${k * 0.22})`;
  ctx.fillRect(0, HUD_H, PLAY_W, VIEW_H - HUD_H);
  const vig = ctx.createRadialGradient(
    PLAY_W / 2, HUD_H + (VIEW_H - HUD_H) / 2, (VIEW_H - HUD_H) * 0.3,
    PLAY_W / 2, HUD_H + (VIEW_H - HUD_H) / 2, (VIEW_H - HUD_H) * 0.95,
  );
  vig.addColorStop(0, 'rgba(170,32,20,0)');
  vig.addColorStop(1, `rgba(170,32,20,${k * 0.42})`);
  ctx.fillStyle = vig;
  ctx.fillRect(0, HUD_H, PLAY_W, VIEW_H - HUD_H);
  ctx.restore();
}

// Sky band: a thin starry strip at the top of the playfield, just below
// the HUD — stars, a ringed planet, and the low sun on the horizon.
// Dust-hazed in a storm (few stars, amber wash); starrier at dusk.
function drawSky(ctx, world) {
  const s = world.storm;
  const dusk = !!world.dusk;
  const grad = ctx.createLinearGradient(0, HUD_H, 0, HUD_H + SKY_H);
  if (dusk) {
    // Dusk wins over the storm haze: a dark night sky, starrier.
    grad.addColorStop(0, '#060a18');
    grad.addColorStop(1, '#4a2a34');
  } else if (s > 0.35) {
    grad.addColorStop(0, '#5a3a1c');
    grad.addColorStop(1, '#8a5a30');
  } else {
    grad.addColorStop(0, '#0d1626');
    grad.addColorStop(1, '#7a4a30');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, HUD_H, PLAY_W, SKY_H);
  // Stars (deterministic positions — same frame every run).
  const starCount = dusk ? 95 : s > 0.35 ? 10 : 48;
  for (let i = 0; i < starCount; i += 1) {
    const x = ((i * 137.5 + 31) % PLAY_W);
    const y = HUD_H + 4 + ((i * 89.3 + 17) % (SKY_H - 16));
    const r = 0.7 + (i % 3) * 0.5;
    ctx.fillStyle = `rgba(240,244,255,${dusk ? 0.95 : 0.75})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Ringed planet, upper right.
  const px = PLAY_W - 130;
  const py = HUD_H + 26;
  ctx.fillStyle = s > 0.35 ? 'rgba(214,178,130,0.85)' : '#d8c49a';
  ctx.beginPath();
  ctx.arc(px, py, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = s > 0.35 ? 'rgba(230,200,150,0.6)' : 'rgba(240,230,200,0.9)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(px, py, 30, 8, -0.35, 0, Math.PI * 2);
  ctx.stroke();
  // Low sun on the horizon, left.
  const sun = ctx.createRadialGradient(150, HUD_H + SKY_H - 6, 2, 150, HUD_H + SKY_H - 6, 34);
  sun.addColorStop(0, s > 0.35 ? 'rgba(255,170,80,0.95)' : 'rgba(255,214,140,0.95)');
  sun.addColorStop(1, 'rgba(255,170,80,0)');
  ctx.fillStyle = sun;
  ctx.beginPath();
  ctx.arc(150, HUD_H + SKY_H - 6, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = s > 0.35 ? '#ffb066' : '#ffe6a8';
  ctx.beginPath();
  ctx.arc(150, HUD_H + SKY_H - 8, 10, 0, Math.PI * 2);
  ctx.fill();
  // Storm haze over the sky itself (not at dusk — the night sky stays).
  if (s > 0.35 && !dusk) {
    ctx.fillStyle = `rgba(160,100,45,${s * 0.45})`;
    ctx.fillRect(0, HUD_H, PLAY_W, SKY_H);
  }
  // Horizon line.
  ctx.fillStyle = dusk ? 'rgba(255,190,110,0.5)' : 'rgba(255,220,170,0.55)';
  ctx.fillRect(0, HUD_H + SKY_H - 1, PLAY_W, 1);
}

function drawMinimap(ctx, world) {
  const x = 16;
  const y = VIEW_H - MAP_H - 16;
  ctx.fillStyle = 'rgba(10,16,20,0.82)';
  roundRect(ctx, x, y, MAP_W, MAP_H, 8);
  ctx.fill();
  ctx.strokeStyle = COLORS.hudLine;
  ctx.lineWidth = 1;
  ctx.stroke();
  const sx = MAP_W / WORLD_W;
  const sy = MAP_H / WORLD_H;
  for (const site of world.sites) {
    ctx.fillStyle = site.found ? '#bfe9ff' : '#5b6470';
    ctx.beginPath();
    ctx.arc(x + site.x * sx, y + site.y * sy, site.found ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const dome of world.domes) {
    ctx.fillStyle = dome.alive ? COLORS.crop : COLORS.danger;
    ctx.beginPath();
    ctx.arc(x + dome.x * sx, y + dome.y * sy, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = COLORS.roverBody;
  ctx.beginPath();
  ctx.arc(x + world.rover.x * sx, y + world.rover.y * sy, 4, 0, Math.PI * 2);
  ctx.fill();
  // Storm fogs the minimap edge: at high storm the map itself is dusted.
  if (world.storm > 0.45) {
    ctx.fillStyle = `rgba(160,110,60,${(world.storm - 0.45) * 1.1})`;
    ctx.fillRect(x, y, MAP_W, MAP_H);
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.fillStyle = '#ffd9a0';
    ctx.fillText('DUST', x + MAP_W - 34, y + 12);
  }
  ctx.strokeStyle = 'rgba(242,234,216,0.6)';
  ctx.strokeRect(x + 0, y + 0, MAP_W, MAP_H);
  ctx.font = '10px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.textDim;
  ctx.fillText('THALASSA-9', x + 6, y + MAP_H - 6);
}

function drawHud(ctx, world, now) {
  ctx.fillStyle = COLORS.hud;
  ctx.fillRect(0, 0, VIEW_W, HUD_H);
  ctx.fillStyle = COLORS.hudLine;
  ctx.fillRect(0, HUD_H - 1, VIEW_W, 1);

  ctx.textAlign = 'left';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillStyle = COLORS.text;
  ctx.fillText('DOMES OF THALASSA', 16, 24);
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = COLORS.textDim;
  ctx.fillText('keep the green alive', 16, 42);

  // Sol clock.
  const solX = 300;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = COLORS.text;
  ctx.textAlign = 'left';
  ctx.fillText(`SOL ${Math.min(world.sol, TOTAL_SOLS)} / ${TOTAL_SOLS}`, solX, 24);
  bar(ctx, solX, 32, 150, 8, world.solTime / 60, COLORS.warn);
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = COLORS.textDim;
  ctx.fillText(`${Math.ceil(60 - world.solTime)}s to next sol`, solX, 52);

  // Storm meter.
  const stormX = 480;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillStyle = world.storm > 0.6 ? COLORS.danger : COLORS.text;
  ctx.fillText('STORM', stormX, 24);
  bar(ctx, stormX, 32, 120, 8, world.storm, world.storm > 0.6 ? COLORS.danger : COLORS.warn);
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = COLORS.textDim;
  ctx.fillText(`${Math.round(world.storm * 100)}%`, stormX + 126, 40);
  // Storm forecast (display only): next sol's base storm, from the same
  // per-sol growth formula the world uses (base + perSol x next sol).
  const nextStorm = clamp(STORM.baseStart + world.sol * STORM.perSol, 0.05, 1);
  ctx.font = '10px system-ui, sans-serif';
  ctx.fillStyle = nextStorm > 0.6 ? COLORS.danger : COLORS.textDim;
  ctx.fillText(`next sol ~${Math.round(nextStorm * 100)}%`, stormX, 53);

  // Battery.
  const batX = 660;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillStyle = world.rover.battery < 25 ? COLORS.danger : COLORS.text;
  ctx.fillText('BATTERY', batX, 24);
  bar(ctx, batX, 32, 110, 8, world.rover.battery / 100, world.rover.battery < 25 ? COLORS.danger : COLORS.iceDeep);

  // Cargo.
  const carX = 810;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillStyle = COLORS.text;
  ctx.fillText(`CARGO ${cargoCount(world.rover)}/6`, carX, 24);
  const cargo = world.rover.cargo;
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = COLORS.iceDeep;
  ctx.fillText(`▮ ${cargo.water} ice`, carX, 42);
  ctx.fillStyle = COLORS.vent;
  ctx.fillText(`▮ ${cargo.power} power`, carX + 64, 42);
  ctx.fillStyle = '#b9ac93';
  ctx.fillText(`▮ ${cargo.salvage} salvage`, carX + 148, 42);

  // Resource figures + score, right side.
  ctx.textAlign = 'right';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = COLORS.text;
  ctx.fillText(
    `WATER ${totalWater(world)}   POWER ${totalPower(world)}   CROPS ${totalBiomass(world)}`,
    VIEW_W - 16, 24,
  );
  ctx.fillStyle = COLORS.warn;
  ctx.fillText(`SCORE ${world.score}   ● ${domesAlive(world)} DOMES`, VIEW_W - 16, 44);
  ctx.textAlign = 'left';
}

function drawLog(ctx, world) {
  const x = VIEW_W - LOG_W;
  ctx.fillStyle = 'rgba(10,16,20,0.86)';
  ctx.fillRect(x, HUD_H, LOG_W, VIEW_H - HUD_H);
  ctx.fillStyle = COLORS.hudLine;
  ctx.fillRect(x, HUD_H, 1, VIEW_H - HUD_H);
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = COLORS.text;
  ctx.fillText('DISCOVERY LOG', x + 14, HUD_H + 24);
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = COLORS.textDim;
  ctx.fillText(`${world.sites.filter((s) => s.found).length} of 5 sites found`, x + 14, HUD_H + 42);
  let y = HUD_H + 66;
  ctx.font = '12px system-ui, sans-serif';
  for (const entry of world.journal.entries.slice(0, 11)) {
    const color =
      entry.kind === 'find' ? COLORS.ice : entry.kind === 'lose' ? COLORS.danger : entry.kind === 'storm' ? COLORS.warn : COLORS.textDim;
    ctx.fillStyle = color;
    ctx.fillText(`SOL ${entry.sol}`, x + 14, y);
    y += 15;
    ctx.fillStyle = COLORS.text;
    const words = entry.text.split(' ');
    let line = '';
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > LOG_W - 28 && line) {
        ctx.fillText(line, x + 14, y);
        y += 15;
        line = word;
      } else {
        line = test;
      }
    }
    if (line) {
      ctx.fillText(line, x + 14, y);
      y += 15;
    }
    y += 9;
    if (y > VIEW_H - 30) break;
  }
}

function drawToasts(ctx, world) {
  let y = HUD_H + 18;
  ctx.textAlign = 'center';
  for (const toastItem of world.journal.toasts) {
    const alpha = clamp(toastItem.life / 1.2, 0, 1);
    ctx.font = 'bold 15px system-ui, sans-serif';
    const w = ctx.measureText(toastItem.text).width + 28;
    ctx.fillStyle = `rgba(10,16,20,${0.85 * alpha})`;
    roundRect(ctx, (VIEW_W - LOG_W) / 2 - w / 2, y, w, 30, 8);
    ctx.fill();
    ctx.fillStyle =
      toastItem.kind === 'find' ? COLORS.ice : toastItem.kind === 'lose' ? COLORS.danger : toastItem.kind === 'storm' ? COLORS.warn : COLORS.text;
    ctx.globalAlpha = alpha;
    ctx.fillText(toastItem.text, (VIEW_W - LOG_W) / 2, y + 20);
    ctx.globalAlpha = 1;
    y += 38;
  }
  ctx.textAlign = 'left';
}

function drawHint(ctx, world) {
  const rover = world.rover;
  const siteHit = nearestSite(world, rover.x, rover.y);
  const domeHit = nearestDome(world, rover.x, rover.y);
  let hint = 'WASD drive · Q scan · E work · P pause';
  if (siteHit && siteHit.dist < ROVER.workRange + 30 && siteHit.site.yield && siteHit.site.stock > 0) {
    hint = cargoFull(rover)
      ? 'Cargo full — haul it to a dome (E to unload)'
      : `Hold E — harvest ${siteHit.site.yield} at ${siteHit.site.name}`;
  } else if (siteHit && siteHit.dist < ROVER.workRange + 60 && siteHit.site.kind === 'relay' && !siteHit.site.found) {
    hint = 'Hold E — dig out the Buried Relay';
  } else if (domeHit && domeHit.dist < DOME.radius + ROVER.dockRange) {
    const dome = domeHit.dome;
    if (cargoCount(rover) > 0) hint = `Hold E — unload into Dome ${dome.name} + recharge`;
    else if (rover.battery < 95) hint = `Docked at ${dome.name} — recharging…`;
    else hint = `Dome ${dome.name} — water ${Math.round(dome.water)} · power ${Math.round(dome.power)} · crops ${Math.round(dome.biomass)}`;
  } else if (rover.battery < 25) {
    hint = 'Battery low — dock at a dome or the vent to recharge';
  }
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(10,16,20,0.8)';
  const w = ctx.measureText(hint).width + 24;
  roundRect(ctx, 16, HUD_H + 12, w, 28, 8);
  ctx.fill();
  ctx.fillStyle = COLORS.text;
  ctx.fillText(hint, 28, HUD_H + 31);
}

function drawButtons(ctx, world, layout) {
  // On-screen SCAN and WORK buttons for mouse players.
  const buttons = [
    { id: 'scan', label: 'SCAN  [Q]', x: VIEW_W - LOG_W - 220, y: VIEW_H - 52, w: 100, h: 38 },
    { id: 'work', label: 'WORK  [E]', x: VIEW_W - LOG_W - 110, y: VIEW_H - 52, w: 100, h: 38 },
  ];
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const b of buttons) {
    const active = b.id === 'work' ? world.rover.workTarget !== null : world.scanLeft > 0;
    ctx.fillStyle = active ? 'rgba(125,220,106,0.85)' : 'rgba(10,16,20,0.8)';
    roundRect(ctx, b.x, b.y, b.w, b.h, 8);
    ctx.fill();
    ctx.strokeStyle = COLORS.hudLine;
    ctx.stroke();
    ctx.fillStyle = active ? '#101820' : COLORS.text;
    ctx.fillText(b.label, b.x + b.w / 2, b.y + 24);
  }
  ctx.textAlign = 'left';
  layout.buttons = buttons;
}

function drawScreen(ctx, title, lines, accent, footer) {
  ctx.fillStyle = 'rgba(8,12,16,0.82)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillStyle = accent || COLORS.text;
  ctx.fillText(title, VIEW_W / 2, 240);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = COLORS.text;
  let y = 290;
  for (const line of lines) {
    ctx.fillText(line, VIEW_W / 2, y);
    y += 28;
  }
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = COLORS.warn;
  ctx.fillText(footer || '', VIEW_W / 2, y + 26);
  ctx.textAlign = 'left';
}

// The camera: follows the rover (or a staged focus point), clamped so it
// never shows past the map. `world.camZoom` is a staging-only render
// setting: <1 zooms out (cover), >1 zooms in (log shot). 1 is normal play.
export function cameraFor(world) {
  const z = world.camZoom || 1;
  const vw = (VIEW_W - LOG_W) / z;
  const vh = (VIEW_H - HUD_H) / z;
  const focus = world.camFocus || world.rover;
  const x = clamp(focus.x - vw / 2, 0, Math.max(0, WORLD_W - vw));
  const y = clamp(focus.y - vh / 2, 0, Math.max(0, WORLD_H - vh));
  return { x, y, w: vw, h: vh, ox: 0, oy: HUD_H, z };
}

export function render(ctx, world, view) {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  const cam = cameraFor(world);
  const layout = { buttons: [] };

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, HUD_H, VIEW_W - LOG_W, VIEW_H - HUD_H);
  ctx.clip();
  ctx.translate(0, HUD_H);
  ctx.scale(cam.z, cam.z);
  ctx.translate(-cam.x, -cam.y);
  drawGround(ctx, world, { x: cam.x, y: cam.y, w: cam.w, h: cam.h });
  for (const site of world.sites) drawSite(ctx, world, site, world.elapsed);
  for (const dome of world.domes) drawDome(ctx, world, dome, world.elapsed);
  drawRover(ctx, world.rover, world.elapsed);
  // Dust blows with the wind, faster in a storm.
  for (const p of world.dust) {
    p.x += (0.4 + world.storm * 2.2) * 0.6;
    if (p.x > WORLD_W) p.x = 0;
  }
  drawStorm(ctx, world, { x: cam.x, y: cam.y, w: cam.w, h: cam.h });
  ctx.restore();

  drawSky(ctx, world);
  drawStormOverlay(ctx, world);
  drawHud(ctx, world, world.elapsed);
  drawLog(ctx, world);
  drawMinimap(ctx, world);
  drawToasts(ctx, world);
  if (view.screen === 'play') {
    drawHint(ctx, world);
    drawButtons(ctx, world, layout);
  }
  if (view.screen === 'title') {
    drawScreen(ctx, 'DOMES OF THALASSA', [
      'Five greenhouse domes. One rover. Thirty sols of dust storm.',
      'Haul ice, power and salvage. Keep the green alive.',
      '',
      'WASD / arrows — drive      E — work      Q — scan      P — pause',
      'Click the map to send the rover. Click SCAN / WORK to use them.',
    ], COLORS.domeRim, 'CLICK OR PRESS ENTER TO START');
  }
  if (view.screen === 'paused') {
    drawScreen(ctx, 'PAUSED', ['The storm waits for no one — except now.', ''], COLORS.warn, 'PRESS P TO KEEP GOING');
  }
  if (view.screen === 'over') {
    const found = world.sites.filter((s) => s.found).length;
    drawScreen(
      ctx,
      world.won ? 'THE DOMES HELD' : 'THE LAST DOME WENT DARK',
      [
        world.won
          ? `Sol 30 done — ${domesAlive(world)} domes still breathing. The crew eats greens tonight.`
          : `The season ended on sol ${world.sol} with every dome dark.`,
        `Discoveries ${found} of 5 · Units hauled ${world.harvested} · Units delivered ${world.delivered}`,
        `Final score ${world.score}`,
      ],
      world.won ? COLORS.ok : COLORS.danger,
      'PRESS R TO RUN IT AGAIN',
    );
  }
  return layout;
}
