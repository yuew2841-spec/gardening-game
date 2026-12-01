// Sunnypatch Garden — render: every pixel the player sees, drawn on one canvas.
// Layout: top HUD (title, coins, goal, 28-day season calendar, weather), the
// garden beds, a side panel (seed shop, harvest basket, orders), a bottom
// toolbar (tools + End Day) and modal overlays. All art is drawn code — no images.

import {
  COLS, CROP_ORDER, CROPS, DAYS_PER_SEASON, GARDEN, GOAL_COINS, PANEL,
  ROWS, SEASONS, TOOLBAR, TOTAL_DAYS, VIEW_H, VIEW_W,
} from './config.js';
import { isMature, stageOf } from './crops.js';
import { plotRect } from './input.js';
import { basketValue, basketCount } from './state.js';
import { dayInSeason, seasonOfDay } from './seasons.js';

const FONT = '"Trebuchet MS", "Noto Sans", sans-serif';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function text(ctx, s, x, y, size, color, align = 'left', weight = 'bold') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(s, x, y);
}

// ---- Crops ----------------------------------------------------------------
// Each crop is recognisable at every stage: sprout -> leaves -> bush -> fruit.
function drawCrop(ctx, cropId, stage, cx, baseY, s) {
  const crop = CROPS[cropId];
  const u = s / 64; // unit scale
  ctx.save();
  ctx.translate(cx, baseY);
  if (stage === 0) {
    // Two tender sprout leaves.
    ctx.strokeStyle = '#3e8f3a';
    ctx.lineWidth = 2.5 * u;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-8 * u, -14 * u, -14 * u, -18 * u); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(8 * u, -14 * u, 14 * u, -18 * u); ctx.stroke();
    ctx.fillStyle = '#7cc46a';
    ellipse(ctx, -13 * u, -18 * u, 7 * u, 4 * u);
    ellipse(ctx, 13 * u, -18 * u, 7 * u, 4 * u);
  } else if (stage === 1) {
    ctx.fillStyle = crop.leaf;
    for (const dx of [-12, 0, 12]) ellipse(ctx, dx * u, -12 * u, 9 * u, 12 * u);
    ctx.fillStyle = '#6db34a';
    ellipse(ctx, 0, -20 * u, 8 * u, 10 * u);
  } else if (stage === 2) {
    ctx.fillStyle = crop.leaf;
    for (const [dx, dy, rx, ry] of [[-16, -8, 12, 14], [0, -16, 13, 16], [16, -8, 12, 14], [-8, -4, 10, 12], [8, -4, 10, 12]]) {
      ellipse(ctx, dx * u, dy * u, rx * u, ry * u);
    }
    ctx.fillStyle = '#5da244';
    ellipse(ctx, 0, -26 * u, 9 * u, 11 * u);
  } else {
    drawMature(ctx, cropId, u);
  }
  ctx.restore();
}

function drawMature(ctx, cropId, u) {
  const crop = CROPS[cropId];
  // Leafy base, then the crop's own fruit/root/head on top.
  ctx.fillStyle = crop.leaf;
  for (const [dx, dy, rx, ry] of [[-18, -6, 12, 12], [0, -12, 13, 14], [18, -6, 12, 12]]) {
    ellipse(ctx, dx * u, dy * u, rx * u, ry * u);
  }
  ctx.fillStyle = crop.color;
  if (cropId === 'radish') {
    ctx.fillStyle = '#d94f4f';
    ellipse(ctx, -8 * u, -2 * u, 8 * u, 10 * u);
    ellipse(ctx, 8 * u, -2 * u, 8 * u, 10 * u);
    ctx.fillStyle = '#f2f2f2';
    ellipse(ctx, -8 * u, 6 * u, 4 * u, 3 * u);
    ellipse(ctx, 8 * u, 6 * u, 4 * u, 3 * u);
  } else if (cropId === 'lettuce') {
    ctx.fillStyle = '#a8d97a';
    ellipse(ctx, 0, -8 * u, 20 * u, 14 * u);
    ctx.fillStyle = '#c4e89b';
    ellipse(ctx, 0, -12 * u, 13 * u, 9 * u);
  } else if (cropId === 'tomato') {
    ctx.fillStyle = '#c93327';
    circle(ctx, -12 * u, -6 * u, 8 * u);
    circle(ctx, 10 * u, -10 * u, 8 * u);
    circle(ctx, 0, -2 * u, 8 * u);
    ctx.fillStyle = '#ff7a5c';
    circle(ctx, -14 * u, -9 * u, 2.5 * u);
    circle(ctx, 8 * u, -13 * u, 2.5 * u);
  } else if (cropId === 'strawberry') {
    ctx.fillStyle = '#e83e6b';
    circle(ctx, -12 * u, -4 * u, 6.5 * u);
    circle(ctx, 10 * u, -8 * u, 6.5 * u);
    circle(ctx, 0, 0, 6.5 * u);
    ctx.fillStyle = '#fff';
    circle(ctx, -13 * u, -6 * u, 1.2 * u);
    circle(ctx, 9 * u, -10 * u, 1.2 * u);
  } else if (cropId === 'pumpkin') {
    ctx.fillStyle = '#ef8f2e';
    ellipse(ctx, 0, -4 * u, 20 * u, 15 * u);
    ctx.strokeStyle = '#c96a12';
    ctx.lineWidth = 2 * u;
    for (const dx of [-9, 0, 9]) {
      ctx.beginPath(); ctx.ellipse(dx * u, -4 * u, 5 * u, 14 * u, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.strokeStyle = '#4a7d33';
    ctx.beginPath(); ctx.moveTo(0, -18 * u); ctx.quadraticCurveTo(4 * u, -26 * u, 10 * u, -24 * u); ctx.stroke();
  } else if (cropId === 'cabbage') {
    ctx.fillStyle = '#b9d97e';
    ellipse(ctx, 0, -6 * u, 18 * u, 14 * u);
    ctx.fillStyle = '#d6ecab';
    ellipse(ctx, 0, -9 * u, 11 * u, 9 * u);
  }
}

// ---- Player: a little gardener who visibly carries the watering can --------
function drawPlayer(ctx, player, tool) {
  const { x, y } = player;
  const bob = Math.sin(player.walkPhase || 0) * 1.5;
  ctx.save();
  ctx.translate(x, y + bob);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ellipse(ctx, 0, 14, 16, 5);
  // Legs + blue overalls.
  ctx.fillStyle = '#3b6ea5';
  rr(ctx, -9, -2, 8, 16, 3); ctx.fill();
  rr(ctx, 1, -2, 8, 16, 3); ctx.fill();
  ctx.fillStyle = '#4a7fc1';
  rr(ctx, -11, -16, 22, 16, 5); ctx.fill();
  // Arms.
  ctx.strokeStyle = '#f2c89b';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-10, -12); ctx.lineTo(-16, 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(10, -12); ctx.lineTo(16, 0); ctx.stroke();
  // Head + straw hat.
  ctx.fillStyle = '#f2c89b';
  circle(ctx, 0, -24, 10);
  ctx.fillStyle = '#e8c25a';
  ellipse(ctx, 0, -30, 16, 5);
  ctx.fillStyle = '#d9a93c';
  ctx.beginPath(); ctx.arc(0, -31, 9, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#b98a2e';
  rr(ctx, -9, -32, 18, 3, 1); ctx.fill();
  // The watering can, carried in the right hand when the water tool is on.
  if (tool === 'water') {
    ctx.fillStyle = '#8fa3b0';
    rr(ctx, 14, -8, 16, 12, 3); ctx.fill();
    ctx.fillStyle = '#7c93a3';
    ctx.beginPath(); ctx.moveTo(30, -6); ctx.lineTo(40, -14); ctx.lineTo(42, -10); ctx.lineTo(32, -2); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#6b7f8c';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(22, -10, 6, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    ctx.fillStyle = '#5b7d8f';
    circle(ctx, 41, -13, 3);
  } else if (tool.startsWith('seed:')) {
    ctx.fillStyle = '#fff8e0';
    rr(ctx, 13, -6, 13, 16, 2); ctx.fill();
    ctx.strokeStyle = '#c96a12';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(13, -6, 13, 16);
    ctx.fillStyle = CROPS[tool.slice(5)].color;
    circle(ctx, 19.5, 2, 4);
  } else if (tool === 'harvest') {
    ctx.strokeStyle = '#a8763e';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(20, 2, 8, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = '#c99a5b';
    rr(ctx, 12, 0, 16, 10, 3); ctx.fill();
  }
  ctx.restore();
}

// ---- HUD ------------------------------------------------------------------
function drawCalendar(ctx, state, x, y) {
  const cell = 17;
  const gap = 2;
  const season = seasonOfDay(state.day);
  text(ctx, 'SEASON CALENDAR  ·  季节日历', x, y - 6, 11, '#5a4632', 'left');
  for (let d = 1; d <= TOTAL_DAYS; d++) {
    const sIdx = Math.floor((d - 1) / DAYS_PER_SEASON);
    const cx = x + (d - 1) * (cell + gap);
    const isToday = d === state.day;
    const isPast = d < state.day;
    ctx.fillStyle = isToday ? '#fff' : SEASONS[sIdx].color;
    ctx.globalAlpha = isPast ? 0.45 : 1;
    rr(ctx, cx, y, cell, cell, 4); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = isToday ? '#c96a12' : 'rgba(90,70,50,0.4)';
    ctx.lineWidth = isToday ? 2.5 : 1;
    rr(ctx, cx, y, cell, cell, 4); ctx.stroke();
    if (isToday) text(ctx, '●', cx + cell / 2, y + cell - 4, 9, '#c96a12', 'center');
  }
  // Season labels under each week.
  for (let i = 0; i < 4; i++) {
    const cx = x + i * 7 * (cell + gap) + (7 * (cell + gap)) / 2 - gap / 2;
    text(ctx, `${SEASONS[i].icon} ${SEASONS[i].name}`, cx, y + cell + 13, 10, '#5a4632', 'center');
  }
  text(ctx, `Day ${state.day}/28 · ${season.name} ${dayInSeason(state.day)}/7`, x, y + cell + 28, 11, '#7a5c38', 'left');
}

function drawHud(ctx, state) {
  const season = seasonOfDay(state.day);
  // Top bar.
  ctx.fillStyle = '#fdf6e3';
  rr(ctx, 12, 10, VIEW_W - 24, 76, 12); ctx.fill();
  ctx.strokeStyle = '#e0cfa8';
  ctx.lineWidth = 2;
  rr(ctx, 12, 10, VIEW_W - 24, 76, 12); ctx.stroke();
  text(ctx, '🌻 Sunnypatch Garden', 28, 40, 24, '#5a4632');
  text(ctx, 'Grow · Water · Harvest', 28, 64, 12, '#8a6d4b');
  // Coins + goal.
  text(ctx, `🪙 ${state.coins} coins`, 360, 42, 20, '#8a6d1f');
  const goalW = 150;
  ctx.fillStyle = '#e8ddc0';
  rr(ctx, 360, 50, goalW, 10, 5); ctx.fill();
  ctx.fillStyle = '#f2b234';
  rr(ctx, 360, 50, Math.min(1, state.coins / GOAL_COINS) * goalW, 10, 5); ctx.fill();
  text(ctx, `Goal ${GOAL_COINS} 🪙`, 516, 60, 11, '#8a6d1f');
  // Calendar, centre-right.
  drawCalendar(ctx, state, 560, 22);
  // Weather, far right.
  const w = { sunny: '☀️ Sunny', cloudy: '⛅ Cloudy', rain: '🌧️ Rain' }[state.weather];
  const f = { sunny: '☀️', cloudy: '⛅', rain: '🌧️' }[state.forecast];
  text(ctx, w, 1112, 38, 15, '#5a4632', 'left');
  text(ctx, `${season.icon} ${season.name} · tmr ${f}`, 1112, 60, 12, '#8a6d4b', 'left');
}

// ---- Garden beds ------------------------------------------------------------
function drawGarden(ctx, state, ui) {
  const season = seasonOfDay(state.day);
  // Grass + fence backdrop.
  ctx.fillStyle = season.sky;
  ctx.fillStyle = season.id === 'winter' ? '#e8f0e4' : season.id === 'autumn' ? '#a8c46a' : '#8fc46a';
  rr(ctx, 16, 92, 868, 600, 14); ctx.fill();
  ctx.strokeStyle = '#7a5c38';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = 24; x <= 880; x += 24) {
    ctx.moveTo(x, 96); ctx.lineTo(x, 104);
    ctx.moveTo(x, 684); ctx.lineTo(x, 692);
  }
  ctx.stroke();
  // Beds.
  for (let i = 0; i < state.plots.length; i++) {
    const plot = state.plots[i];
    const r = plotRect(i, GARDEN);
    const hover = ui.hoverPlot === i;
    // Wooden bed frame.
    ctx.fillStyle = '#a8763e';
    rr(ctx, r.x - 3, r.y - 3, r.w + 6, r.h + 6, 10); ctx.fill();
    // Soil: dark and damp when wet, pale when dry.
    const wet = plot.moisture / 100;
    const soilR = Math.round(122 - wet * 52);
    const soilG = Math.round(84 - wet * 26);
    const soilB = Math.round(52 - wet * 12);
    ctx.fillStyle = `rgb(${soilR},${soilG},${soilB})`;
    rr(ctx, r.x, r.y, r.w, r.h, 8); ctx.fill();
    // Furrows.
    ctx.strokeStyle = 'rgba(0,0,0,0.12)';
    ctx.lineWidth = 3;
    for (let f = 1; f <= 3; f++) {
      ctx.beginPath();
      ctx.moveTo(r.x + 10, r.y + (f * r.h) / 4);
      ctx.lineTo(r.x + r.w - 10, r.y + (f * r.h) / 4);
      ctx.stroke();
    }
    // Moisture drops.
    if (wet > 0.5) {
      ctx.fillStyle = 'rgba(120,180,255,0.85)';
      for (const [dx, dy] of [[18, 18], [r.w - 22, 24], [24, r.h - 20]]) {
        ctx.beginPath();
        ctx.arc(r.x + dx, r.y + dy, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (plot.crop) {
      const stage = stageOf(plot);
      drawCrop(ctx, plot.crop, stage, r.x + r.w / 2, r.y + r.h - 22, 64);
      // Growth progress bar under ripe crops.
      if (stage === 3) {
        ctx.fillStyle = '#fff3c4';
        rr(ctx, r.x + 14, r.y + 8, r.w - 28, 18, 9); ctx.fill();
        text(ctx, 'RIPE! 收获', r.x + r.w / 2, r.y + 21, 11, '#8a6d1f', 'center');
      } else {
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        rr(ctx, r.x + 18, r.y + r.h - 12, r.w - 36, 5, 2.5); ctx.fill();
        ctx.fillStyle = '#7cc46a';
        rr(ctx, r.x + 18, r.y + r.h - 12, (r.w - 36) * plot.progress, 5, 2.5); ctx.fill();
      }
    } else if (plot.dug) {
      text(ctx, 'dug · 已翻土', r.x + r.w / 2, r.y + r.h / 2, 12, 'rgba(255,255,255,0.6)', 'center');
    }
    if (hover) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 3;
      rr(ctx, r.x - 2, r.y - 2, r.w + 4, r.h + 4, 10); ctx.stroke();
    }
  }
  // Watering droplets + sparkles.
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    if (p.type === 'drop') {
      ctx.fillStyle = '#7ec8ff';
      circle(ctx, p.x, p.y, 3.5);
      ctx.fillStyle = '#bfe6ff';
      circle(ctx, p.x - 1, p.y - 1, 1.5);
    } else if (p.type === 'spark') {
      ctx.fillStyle = '#ffd94d';
      circle(ctx, p.x, p.y, 3);
    } else if (p.type === 'float') {
      ctx.globalAlpha = Math.max(0, p.life);
      text(ctx, p.text, p.x, p.y, 15, p.color || '#fff', 'center');
    }
    ctx.globalAlpha = 1;
  }
  // The gardener.
  drawPlayer(ctx, state.player, state.tool);
  // Message line under the garden.
  text(ctx, state.message, 28, 706, 14, '#5a4632');
}

// ---- Side panel: shop, basket, orders ----------------------------------------
function drawPanel(ctx, state, ui) {
  const { x, y, w } = PANEL;
  ctx.fillStyle = '#fdf6e3';
  rr(ctx, x, y, w, 600, 12); ctx.fill();
  ctx.strokeStyle = '#e0cfa8';
  ctx.lineWidth = 2;
  rr(ctx, x, y, w, 600, 12); ctx.stroke();

  let cy = y + 26;
  text(ctx, '🌱 SEED SHOP · 种子店', x + 16, cy, 15, '#5a4632');
  text(ctx, 'click a packet, then a bed', x + w - 16, cy, 11, '#8a6d4b', 'right');
  cy += 12;
  for (const id of CROP_ORDER) {
    const crop = CROPS[id];
    const rowY = cy;
    const selected = state.tool === `seed:${id}`;
    if (selected) {
      ctx.fillStyle = '#fff3c4';
      rr(ctx, x + 8, rowY, w - 16, 40, 8); ctx.fill();
    }
    drawCrop(ctx, id, 3, x + 34, rowY + 30, 34);
    text(ctx, `${crop.name} ${crop.cn}`, x + 56, rowY + 18, 13, '#5a4632');
    const hint = { best: '★ in season', blocked: '✗ blocked', ok: 'grows ok' }[ui.seasonHint[id]];
    text(ctx, hint, x + 56, rowY + 34, 11, ui.seasonHint[id] === 'best' ? '#3f8f3a' : ui.seasonHint[id] === 'blocked' ? '#c0392b' : '#8a6d4b');
    text(ctx, `🪙${crop.seedCost}  ×${state.seeds[id] || 0}`, x + w - 78, rowY + 18, 12, '#8a6d1f');
    // Buy button.
    ctx.fillStyle = state.coins >= crop.seedCost ? '#7cc46a' : '#c9c2b2';
    rr(ctx, x + w - 66, rowY + 22, 50, 18, 6); ctx.fill();
    text(ctx, 'BUY +1', x + w - 41, rowY + 35, 10, '#fff', 'center');
    cy += 44;
  }

  cy += 8;
  text(ctx, '🧺 HARVEST BASKET · 收获篮', x + 16, cy, 15, '#5a4632');
  cy += 8;
  const basket = CROP_ORDER.filter((id) => (state.harvest[id] || 0) > 0);
  if (basket.length === 0) {
    text(ctx, 'Empty — harvest ripe crops to fill it.', x + 16, cy + 20, 12, '#8a6d4b');
    cy += 26;
  } else {
    for (const id of basket) {
      drawCrop(ctx, id, 3, x + 34, cy + 20, 28);
      text(ctx, `${CROPS[id].name} ×${state.harvest[id]}`, x + 56, cy + 18, 13, '#5a4632');
      text(ctx, `🪙${CROPS[id].sellPrice} each`, x + w - 16, cy + 18, 12, '#8a6d1f', 'right');
      cy += 26;
    }
  }
  // Sell all button.
  const value = basketValue(state);
  ctx.fillStyle = value > 0 ? '#f2b234' : '#c9c2b2';
  rr(ctx, x + 16, cy + 4, w - 32, 30, 8); ctx.fill();
  text(ctx, value > 0 ? `SELL ALL · 卖出全部 (+${value} 🪙)` : 'SELL ALL · 卖出全部', x + w / 2, cy + 24, 13, '#fff', 'center');
  cy += 44;

  cy += 6;
  text(ctx, '📋 ORDERS · 订单 (pay bonus!)', x + 16, cy, 15, '#5a4632');
  cy += 10;
  if (state.orders.length === 0) {
    text(ctx, 'No orders today — check back tomorrow.', x + 16, cy + 18, 12, '#8a6d4b');
  }
  for (const order of state.orders) {
    const crop = CROPS[order.crop];
    const have = state.harvest[order.crop] || 0;
    const canDo = have >= order.qty;
    ctx.fillStyle = canDo ? '#eaf7dd' : '#fff';
    rr(ctx, x + 8, cy, w - 16, 42, 8); ctx.fill();
    ctx.strokeStyle = '#e0cfa8';
    ctx.lineWidth = 1;
    rr(ctx, x + 8, cy, w - 16, 42, 8); ctx.stroke();
    drawCrop(ctx, order.crop, 3, x + 32, cy + 32, 28);
    text(ctx, `${order.from} wants ${order.qty}× ${crop.name}`, x + 52, cy + 17, 12, '#5a4632');
    text(ctx, `${have}/${order.qty} in basket · 🪙${order.pay} · ${order.daysLeft}d left`, x + 52, cy + 32, 11, '#8a6d4b');
    ctx.fillStyle = canDo ? '#7cc46a' : '#c9c2b2';
    rr(ctx, x + w - 82, cy + 8, 68, 26, 7); ctx.fill();
    text(ctx, 'DELIVER', x + w - 48, cy + 26, 11, '#fff', 'center');
    cy += 48;
  }
}

// ---- Toolbar -----------------------------------------------------------------
function drawToolbar(ctx, state, ui) {
  const { x, y, w, h } = TOOLBAR;
  ctx.fillStyle = '#fdf6e3';
  rr(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = '#e0cfa8';
  ctx.lineWidth = 2;
  rr(ctx, x, y, w, h, 12); ctx.stroke();

  const tools = [
    { id: 'water', label: '💧 Water 浇水', key: 'Q' },
    { id: 'harvest', label: '🧺 Harvest 收获', key: 'E' },
    { id: 'shovel', label: '🪓 Clear 清理', key: 'X' },
  ];
  let bx = x + 14;
  for (const t of tools) {
    const active = state.tool === t.id;
    ctx.fillStyle = active ? '#7cc46a' : '#efe8d2';
    rr(ctx, bx, y + 14, 150, 48, 10); ctx.fill();
    ctx.strokeStyle = active ? '#4a7d33' : '#d8cba6';
    ctx.lineWidth = active ? 2.5 : 1.5;
    rr(ctx, bx, y + 14, 150, 48, 10); ctx.stroke();
    text(ctx, t.label, bx + 75, y + 34, 14, active ? '#fff' : '#5a4632', 'center');
    text(ctx, `[${t.key}]`, bx + 75, y + 52, 10, active ? '#fff' : '#8a6d4b', 'center');
    bx += 162;
  }
  // Quick seed picks.
  text(ctx, 'Seeds:', bx + 6, y + 42, 12, '#8a6d4b');
  bx += 56;
  for (let i = 0; i < CROP_ORDER.length; i++) {
    const id = CROP_ORDER[i];
    const active = state.tool === `seed:${id}`;
    ctx.fillStyle = active ? '#fff3c4' : '#fff';
    rr(ctx, bx, y + 16, 46, 44, 8); ctx.fill();
    ctx.strokeStyle = active ? '#c96a12' : '#d8cba6';
    ctx.lineWidth = active ? 2.5 : 1.5;
    rr(ctx, bx, y + 16, 46, 44, 8); ctx.stroke();
    drawCrop(ctx, id, 3, bx + 23, y + 48, 30);
    text(ctx, `${i + 1}`, bx + 6, y + 28, 9, '#8a6d4b');
    bx += 52;
  }
  // End Day button.
  const endX = x + w - 218;
  ctx.fillStyle = '#e08a4c';
  rr(ctx, endX, y + 14, 130, 48, 10); ctx.fill();
  text(ctx, '🌙 End Day [N]', endX + 65, y + 44, 14, '#fff', 'center');
  // Mute button.
  ctx.fillStyle = '#efe8d2';
  rr(ctx, x + w - 72, y + 14, 58, 48, 10); ctx.fill();
  text(ctx, ui.muted ? '🔇' : '🔊', x + w - 43, y + 44, 16, '#5a4632', 'center');
}

// ---- Modal -------------------------------------------------------------------
function drawModal(ctx, modal) {
  ctx.fillStyle = 'rgba(40,30,20,0.45)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#fdf6e3';
  rr(ctx, 360, 180, 560, 400, 16); ctx.fill();
  ctx.strokeStyle = '#e0cfa8';
  ctx.lineWidth = 2;
  rr(ctx, 360, 180, 560, 400, 16); ctx.stroke();
  text(ctx, modal.title, 640, 232, 26, '#5a4632', 'center');
  let cy = 272;
  for (const line of modal.lines) {
    text(ctx, line, 640, cy, 15, '#5a4632', 'center');
    cy += 28;
  }
  if (modal.note) {
    text(ctx, modal.note, 640, cy + 6, 13, '#8a6d4b', 'center');
  }
  ctx.fillStyle = '#7cc46a';
  rr(ctx, 520, 500, 240, 48, 10); ctx.fill();
  text(ctx, modal.button || 'Continue →', 640, 530, 16, '#fff', 'center');
}

// ---- Main render ---------------------------------------------------------------
export function render(ctx, state, ui) {
  const season = seasonOfDay(state.day);
  // Sky-tinted page background.
  ctx.fillStyle = season.id === 'winter' ? '#dfe9ec' : season.id === 'autumn' ? '#f3e3c2' : '#eaf7dd';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawHud(ctx, state);
  drawGarden(ctx, state, ui);
  drawPanel(ctx, state, ui);
  drawToolbar(ctx, state, ui);
  if (ui.modal) drawModal(ctx, ui.modal);
}

// ---- Hit areas: every clickable rectangle, in the same coordinates ----------
export function buildHitAreas(state, ui) {
  const areas = [];
  if (ui.modal) {
    areas.push({ x: 520, y: 500, w: 240, h: 48, id: 'modal-ok' });
    return areas;
  }
  // Garden beds.
  for (let i = 0; i < state.plots.length; i++) {
    const r = plotRect(i, GARDEN);
    areas.push({ ...r, id: 'plot', data: i });
  }
  // Shop buy buttons.
  const { x, y, w } = PANEL;
  let cy = y + 38;
  for (const id of CROP_ORDER) {
    areas.push({ x: x + w - 66, y: cy + 22, w: 50, h: 18, id: 'buy-seed', data: id });
    areas.push({ x: x + 8, y: cy, w: w - 16, h: 40, id: 'pick-seed', data: id });
    cy += 44;
  }
  // Sell all button — keep walking cy exactly the way drawPanel does.
  cy += 8; // basket title
  cy += 8;
  const basket = CROP_ORDER.filter((id) => (state.harvest[id] || 0) > 0);
  cy += basket.length === 0 ? 26 : basket.length * 26;
  areas.push({ x: x + 16, y: cy + 4, w: w - 32, h: 30, id: 'sell-all' });
  // Order deliver buttons.
  cy += 44;
  cy += 6; // orders title
  cy += 10;
  let orderY = cy;
  for (const order of state.orders) {
    areas.push({ x: x + w - 82, y: orderY + 8, w: 68, h: 26, id: 'deliver', data: order.id });
    orderY += 48;
  }
  // Toolbar.
  const tb = TOOLBAR;
  const toolIds = ['water', 'harvest', 'shovel'];
  let bx = tb.x + 14;
  for (const id of toolIds) {
    areas.push({ x: bx, y: tb.y + 14, w: 150, h: 48, id: 'tool', data: id });
    bx += 162;
  }
  bx += 56;
  for (const id of CROP_ORDER) {
    areas.push({ x: bx, y: tb.y + 16, w: 46, h: 44, id: 'tool', data: `seed:${id}` });
    bx += 52;
  }
  areas.push({ x: tb.x + tb.w - 218, y: tb.y + 14, w: 130, h: 48, id: 'end-day' });
  areas.push({ x: tb.x + tb.w - 72, y: tb.y + 14, w: 58, h: 48, id: 'mute' });
  return areas;
}
