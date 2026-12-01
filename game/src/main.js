// Sunnypatch Garden — main: the game loop, actions, the end-of-day ritual and
// the screenshot scenes. Wires state + crops + seasons + input + render together.

import {
  COLS, CROP_ORDER, CROPS, GARDEN, GOAL_COINS, ROWS, TOTAL_DAYS, VIEW_H, VIEW_W,
} from './config.js';
import { isMuted, sfx, toggleMute } from './audio.js';
import { clearPlot, harvestPlot, isMature, plantSeed, tickDay, waterPlot } from './crops.js';
import { attachInput, plotRect, pointInRect } from './input.js';
import { buildHitAreas, render } from './render.js';
import { dayInSeason, isLastDay, mulberry32, rollWeather, seasonChanged, seasonOfDay } from './seasons.js';
import { applyScene, basketCount, buySeed, deliverOrder, newGame, sellAll, spawnOrders } from './state.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(location.search);
const seedParam = Number(params.get('seed'));
const state = newGame(Number.isFinite(seedParam) ? seedParam : 20261202);
state.player = { x: 470, y: 560, tx: 470, ty: 560, walkPhase: 0, moving: false };
state.particles = [];
state.tool = 'water';

const ui = {
  hoverPlot: -1,
  modal: null,
  muted: false,
  seasonHint: {},
};

function refreshHints() {
  const season = seasonOfDay(state.day);
  ui.seasonHint = {};
  for (const id of CROP_ORDER) {
    const crop = CROPS[id];
    ui.seasonHint[id] = crop.blocked.includes(season.id) ? 'blocked' : crop.best.includes(season.id) ? 'best' : 'ok';
  }
}

function say(msg) {
  state.message = msg;
  if (statusEl) statusEl.textContent = msg;
}

function burst(x, y, type, n, spread = 26) {
  for (let i = 0; i < n; i++) {
    state.particles.push({
      x: x + (Math.random() - 0.5) * spread,
      y: y + (Math.random() - 0.5) * spread * 0.5,
      vx: (Math.random() - 0.5) * 12,
      vy: type === 'drop' ? 40 + Math.random() * 50 : -30 - Math.random() * 30,
      life: 1,
      type,
    });
  }
}

function floatText(x, y, text, color = '#fff') {
  state.particles.push({ x, y, vx: 0, vy: -34, life: 1, type: 'float', text, color });
}

function plotCenter(i) {
  const r = plotRect(i, GARDEN);
  return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
}

function walkTo(x, y) {
  state.player.tx = x;
  state.player.ty = y;
  state.player.moving = true;
}

function doPlant(i) {
  const cropId = state.tool.startsWith('seed:') ? state.tool.slice(5) : null;
  if (!cropId) {
    say('Pick a seed packet first — then click a bed to plant it.');
    sfx.error();
    return;
  }
  const err = plantSeed(state, i, cropId);
  if (err) { say(err); sfx.error(); return; }
  state.stats.planted += 1;
  const c = plotCenter(i);
  burst(c.x, c.y + 20, 'spark', 6);
  say(`Planted ${CROPS[cropId].name}! Water it so it grows — dry soil grows nothing.`);
  sfx.plant();
}

function doWater(i, silent = false) {
  const err = waterPlot(state, i);
  if (err) { if (!silent) { say(err); sfx.error(); } return false; }
  state.stats.watered += 1;
  const c = plotCenter(i);
  // Droplets fall from the can onto the bed.
  for (let k = 0; k < 14; k++) {
    state.particles.push({
      x: state.player.x + 30 + (Math.random() - 0.5) * 10,
      y: state.player.y - 10,
      vx: 30 + Math.random() * 40,
      vy: 60 + Math.random() * 60,
      life: 1,
      type: 'drop',
      tx: c.x,
      ty: c.y,
    });
  }
  if (!silent) {
    say(`Watered the ${CROPS[state.plots[i].crop].name}. Damp soil keeps growing tomorrow too.`);
    sfx.water();
  }
  return true;
}

function doHarvest(i) {
  const plot = state.plots[i];
  if (!plot.crop) { say('Nothing to harvest here.'); sfx.error(); return; }
  if (!isMature(plot)) { say('Not ripe yet — water it and wait for the sun.'); sfx.error(); return; }
  const cropId = harvestPlot(state, i);
  if (!CROPS[cropId]) { say('Nothing ripe to harvest here.'); sfx.error(); return; }
  const c = plotCenter(i);
  burst(c.x, c.y, 'spark', 12);
  floatText(c.x, c.y - 30, `+1 ${CROPS[cropId].name}`, '#ffd94d');
  state.stats.harvestedToday += 1;
  say(`Harvested a ${CROPS[cropId].name}! Sell it, or deliver it for an order bonus.`);
  sfx.harvest();
}

function doPlotClick(i) {
  const c = plotCenter(i);
  walkTo(c.x, c.y + 70);
  if (state.tool.startsWith('seed:')) doPlant(i);
  else if (state.tool === 'water') doWater(i);
  else if (state.tool === 'harvest') doHarvest(i);
  else if (state.tool === 'shovel') {
    clearPlot(state, i);
    say('Cleared the bed back to bare soil.');
    sfx.dig();
  }
}

function endDay() {
  if (ui.modal) return;
  const oldDay = state.day;
  const todayEarned = state.stats.earnedToday;
  const todayHarvested = state.stats.harvestedToday;
  const grew = tickDay(state, state.weather);
  state.stats.earnedToday = 0;
  state.stats.harvestedToday = 0;
  // Orders age; expired ones leave.
  for (const o of state.orders) o.daysLeft -= 1;
  const expired = state.orders.filter((o) => o.daysLeft <= 0).length;
  state.orders = state.orders.filter((o) => o.daysLeft > 0);
  spawnOrders(state, 1);
  // Advance the calendar.
  state.day = Math.min(TOTAL_DAYS, state.day + 1);
  state.weather = state.forecast;
  state.forecast = rollWeather(state.rng);
  refreshHints();
  const season = seasonOfDay(state.day);
  const changed = seasonChanged(oldDay, state.day);
  const lines = [
    `Day ${oldDay} done — ${grew.grew} bed${grew.grew === 1 ? '' : 's'} grew.`,
    `Today: ${todayHarvested} harvested · earned ${todayEarned} 🪙.`,
    `Tomorrow: ${state.weather === 'rain' ? '🌧️ Rain — free watering for every bed!' : state.weather === 'cloudy' ? '⛅ Cloudy' : '☀️ Sunny'} · ${season.name}, day ${dayInSeason(state.day)} of 7.`,
  ];
  if (expired > 0) lines.push(`${expired} order${expired === 1 ? '' : 's'} expired unfilled.`);
  if (changed) {
    lines.push(`🍂 The season turned — ${season.name} is here! Check which crops love it.`);
    sfx.season();
  } else {
    sfx.newDay();
  }
  if (isLastDay(state.day) && oldDay === TOTAL_DAYS) {
    finishGame(lines);
    return;
  }
  if (state.goalMet) {
    ui.modal = {
      title: '🎉 Goal reached!',
      lines: [...lines, `You passed ${GOAL_COINS} 🪙 — the Harvest Fair is yours! Keep playing to day 28.`],
      button: 'Keep gardening →',
    };
    state.goalMet = false; // show once
  } else {
    ui.modal = {
      title: changed ? `${season.icon} ${season.name} arrives` : `🌙 Day ${oldDay} ends`,
      lines,
      button: 'Start day ' + state.day + ' →',
    };
  }
  say(`Day ${state.day} — ${season.name}. ${state.weather === 'rain' ? 'Rain today: every bed is watered free!' : ''}`);
}

function finishGame(lines) {
  const won = state.coins >= GOAL_COINS;
  state.finished = true;
  ui.modal = {
    title: won ? '🏆 Harvest Fair Champion!' : '🌻 Season over',
    lines: [
      ...lines,
      `Final purse: ${state.coins} 🪙 (goal was ${GOAL_COINS}).`,
      `Planted ${state.stats.planted} · watered ${state.stats.watered} · harvested ${state.stats.harvested} · sold ${state.stats.sold}.`,
    ],
    note: won ? 'The village feasts on your harvest!' : 'A good gardener learns every season. Play again!',
    button: 'Play again ↺',
  };
  sfx.season();
}

function restart() {
  const fresh = newGame(state.rngSeed);
  Object.keys(state).forEach((k) => delete state[k]);
  Object.assign(state, fresh);
  state.player = { x: 470, y: 560, tx: 470, ty: 560, walkPhase: 0, moving: false };
  state.particles = [];
  state.tool = 'water';
  ui.modal = null;
  refreshHints();
  say('A fresh garden, a fresh season. Pick a seed packet and plant!');
}

function handleAction(area) {
  switch (area.id) {
    case 'plot':
      ui.hoverPlot = area.data;
      doPlotClick(area.data);
      break;
    case 'pick-seed':
      state.tool = `seed:${area.data}`;
      say(`${CROPS[area.data].name} selected — click a bed to plant. ${CROPS[area.data].blurb}`);
      sfx.click();
      break;
    case 'buy-seed': {
      const err = buySeed(state, area.data);
      if (err) { say(err); sfx.error(); } else { say(`Bought 1 ${CROPS[area.data].name} seed for ${CROPS[area.data].seedCost} 🪙.`); sfx.coin(); }
      break;
    }
    case 'sell-all': {
      const n = basketCount(state);
      if (n === 0) { say('Your basket is empty — harvest something first.'); sfx.error(); break; }
      const earned = sellAll(state);
      say(`Sold ${n} crop${n === 1 ? '' : 's'} for ${earned} 🪙!`);
      sfx.coin();
      break;
    }
    case 'deliver': {
      const res = deliverOrder(state, area.data);
      if (typeof res === 'number') { say(`Order delivered! +${res} 🪙 — the customer is delighted.`); sfx.order(); }
      else { say(res); sfx.error(); }
      break;
    }
    case 'tool':
      state.tool = area.data;
      say(area.data === 'water' ? 'Watering can in hand — click a planted bed to water it.'
        : area.data === 'harvest' ? 'Harvest basket ready — click a ripe crop.'
        : area.data === 'shovel' ? 'Shovel ready — click a bed to clear it.'
        : `${CROPS[area.data.slice(5)].name} selected — click a bed to plant.`);
      sfx.click();
      break;
    case 'end-day':
      endDay();
      break;
    case 'mute':
      ui.muted = toggleMute();
      say(ui.muted ? 'Sound off.' : 'Sound on.');
      break;
    case 'modal-ok':
      if (state.finished) restart();
      else ui.modal = null;
      sfx.click();
      break;
    default:
      break;
  }
}

function handleClick(x, y) {
  const areas = buildHitAreas(state, ui);
  for (const area of areas) {
    if (pointInRect(x, y, area)) {
      handleAction(area);
      return;
    }
  }
}

function handleKey(key) {
  if (ui.modal) {
    if (key === 'enter' || key === ' ') {
      if (state.finished) restart();
      else ui.modal = null;
    }
    return;
  }
  const seedKeys = { 1: 'radish', 2: 'lettuce', 3: 'tomato', 4: 'strawberry', 5: 'pumpkin', 6: 'cabbage' };
  if (seedKeys[key]) {
    state.tool = `seed:${seedKeys[key]}`;
    say(`${CROPS[seedKeys[key]].name} selected — click a bed to plant.`);
    sfx.click();
  } else if (key === 'q') { state.tool = 'water'; say('Watering can in hand.'); sfx.click(); }
  else if (key === 'e') { state.tool = 'harvest'; say('Harvest basket ready.'); sfx.click(); }
  else if (key === 'x') { state.tool = 'shovel'; say('Shovel ready.'); sfx.click(); }
  else if (key === 'n') endDay();
  else if (key === 'm') { ui.muted = toggleMute(); say(ui.muted ? 'Sound off.' : 'Sound on.'); }
}

function handleMove(x, y) {
  ui.hoverPlot = -1;
  if (ui.modal) return;
  for (let i = 0; i < ROWS * COLS; i++) {
    if (pointInRect(x, y, plotRect(i, GARDEN))) { ui.hoverPlot = i; break; }
  }
}

// ---- Frame loop --------------------------------------------------------------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  // Walk the gardener toward the clicked bed.
  const p = state.player;
  if (p.moving) {
    const dx = p.tx - p.x;
    const dy = p.ty - p.y;
    const dist = Math.hypot(dx, dy);
    const speed = 260;
    if (dist < 4) {
      p.moving = false;
    } else {
      p.x += (dx / dist) * speed * dt;
      p.y += (dy / dist) * speed * dt;
      p.walkPhase += dt * 14;
    }
  }
  // Particles.
  for (const pt of state.particles) {
    pt.x += (pt.vx || 0) * dt;
    pt.y += (pt.vy || 0) * dt;
    pt.life -= dt * (pt.type === 'float' ? 0.9 : 1.6);
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);
  // In the watering screenshot scene the can keeps pouring, so droplets are
  // always visible mid-air.
  if (state.sceneWatering) {
    for (let k = 0; k < 2; k++) {
      state.particles.push({
        x: state.player.x + 38 + Math.random() * 6,
        y: state.player.y - 14,
        vx: 24 + Math.random() * 34,
        vy: 60 + Math.random() * 50,
        life: 1,
        type: 'drop',
      });
    }
  }
  render(ctx, state, ui);
  requestAnimationFrame(frame);
}

// ---- Screenshot scenes ---------------------------------------------------------
const scene = applyScene(state, params);
if (scene) {
  state.tool = scene.tool;
  if (scene.message) say(scene.message);
  if (scene.focusPlot !== undefined) {
    const c = plotCenter(scene.focusPlot);
    state.player.x = Math.max(52, c.x - 60);
    state.player.y = c.y + 78;
    state.player.tx = state.player.x;
    state.player.ty = state.player.y;
    if (scene.watering) state.sceneWatering = true;
  }
  if (scene.showSummary) {
    const season = seasonOfDay(state.day);
    ui.modal = {
      title: `🌙 Day ${state.day} ends`,
      lines: [
        `Day ${state.day} done — the beds grew.`,
        `Harvested so far: ${state.stats.harvested} · basket holds ${basketCount(state)} crops.`,
        `Tomorrow: ☀️ Sunny · ${season.name}, day ${dayInSeason(state.day)} of 7.`,
        `Purse: ${state.coins} 🪙 · earned ${state.earned} 🪙 in total.`,
      ],
      note: 'The season calendar, the seed shop and the harvest basket are all on screen.',
      button: `Start day ${state.day + 1} →`,
    };
  }
}
refreshHints();

// ---- Test hooks (used by the headless playtest, harmless in play) --------------
window.__garden = {
  state,
  ui,
  actions: {
    plant: (i, crop) => { state.tool = `seed:${crop}`; doPlant(i); },
    water: (i) => { state.tool = 'water'; return doWater(i); },
    harvest: (i) => { state.tool = 'harvest'; doHarvest(i); },
    endDay,
    buy: (crop) => buySeed(state, crop),
    sell: () => sellAll(state),
    deliver: (id) => deliverOrder(state, id),
    setTool: (t) => { state.tool = t; },
    click: (x, y) => handleClick(x, y),
    key: (k) => handleKey(k),
  },
};

attachInput(canvas, { onClick: handleClick, onMove: handleMove, onKey: handleKey });
requestAnimationFrame(frame);
say(state.message);
