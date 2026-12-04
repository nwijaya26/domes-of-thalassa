// Every pixel of DOMES OF THALASSA: the surface map, the domes, the sites,
// the rover, the storm, and the HUD with its resource figures and log.
//
// The frame is 1280x720. A dark bar crowns the top (sol, storm, battery,
// cargo, score); the discovery log sits on the right; the rest is the
// surface, seen through a camera that follows the rover. A minimap in the
// lower left keeps the whole map in view.
import { COLORS, DOME, ROVER, TOTAL_SOLS, VIEW_H, VIEW_W, WORLD_H, WORLD_W } from './config.js';
import { clamp, distance } from './random.js';
import { cargoCount, cargoFull } from './rover.js';
import { domesAlive, nearestDome, nearestSite, totalBiomass, totalPower, totalWater } from './world.js';

const LOG_W = 264;
const HUD_H = 56;
const MAP_W = 208;
const MAP_H = 144;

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
    ctx.strokeStyle = 'rgba(255,220,180,0.18)';
    ctx.lineWidth = 3;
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
    ctx.strokeStyle = COLORS.fossil;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    for (let i = 0; i < 5; i += 1) {
      ctx.beginPath();
      ctx.arc(-36 + i * 18, 6, 16, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(58, 2, 12, 0, Math.PI * 2);
    ctx.stroke();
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
  ctx.fillStyle = '#1c1c22';
  for (const wy of [-14, 0, 14]) {
    ctx.beginPath();
    ctx.arc(wy, -15, 6, 0, Math.PI * 2);
    ctx.arc(wy, 15, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Body.
  ctx.fillStyle = COLORS.roverBody;
  roundRect(ctx, -20, -12, 42, 24, 6);
  ctx.fill();
  ctx.fillStyle = COLORS.roverDark;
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

  // Work progress ring.
  if (rover.workTarget && rover.workProgress > 0) {
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(rover.x, rover.y, 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = COLORS.ok;
    ctx.beginPath();
    ctx.arc(rover.x, rover.y, 26, -Math.PI / 2, -Math.PI / 2 + rover.workProgress * Math.PI * 2);
    ctx.stroke();
  }
}

function drawStorm(ctx, world, cam) {
  const s = world.storm;
  if (s <= 0.05) return;
  // Wind streaks across the screen.
  ctx.save();
  ctx.strokeStyle = `rgba(201,143,95,${0.10 + s * 0.25})`;
  ctx.lineWidth = 2;
  for (const p of world.dust) {
    const sx = ((p.x - cam.x + cam.w * 4) % (cam.w + 200)) - 100;
    const sy = ((p.y - cam.y + cam.h * 4) % (cam.h + 200)) - 100;
    const len = 14 + s * 46;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + len, sy + len * 0.22);
    ctx.stroke();
  }
  ctx.restore();
  // Dust haze + vignette as the storm grows.
  const haze = ctx.createRadialGradient(
    cam.x + cam.w / 2, cam.y + cam.h / 2, cam.h * 0.25,
    cam.x + cam.w / 2, cam.y + cam.h / 2, cam.h * 0.85,
  );
  haze.addColorStop(0, `rgba(160,110,70,${s * 0.10})`);
  haze.addColorStop(1, `rgba(90,55,30,${s * 0.42})`);
  ctx.fillStyle = haze;
  ctx.fillRect(cam.x, cam.y, cam.w, cam.h);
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

// The camera: follows the rover, clamped so it never shows past the map.
export function cameraFor(world) {
  const vw = VIEW_W - LOG_W;
  const vh = VIEW_H - HUD_H;
  const x = clamp(world.rover.x - vw / 2, 0, WORLD_W - vw);
  const y = clamp(world.rover.y - vh / 2, 0, WORLD_H - vh);
  return { x, y: y + 0, w: vw, h: vh, ox: 0, oy: HUD_H };
}

export function render(ctx, world, view) {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  const cam = cameraFor(world);
  const layout = { buttons: [] };

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, HUD_H, VIEW_W - LOG_W, VIEW_H - HUD_H);
  ctx.clip();
  ctx.translate(-cam.x, -cam.y + HUD_H);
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
