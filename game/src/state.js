// Sunnypatch Garden — state: the whole save, fresh-game factory, orders and
// the screenshot scene presets (?scene= / ?day= / ?season=).

import {
  COLS, CROP_ORDER, CROPS, GOAL_COINS, ORDER_BONUS, ORDER_MAX_ACTIVE,
  ORDER_TTL_DAYS, ROWS, START_COINS, START_SEEDS, TOTAL_DAYS,
} from './config.js';
import { emptyPlot } from './crops.js';
import { mulberry32, rollWeather, seasonOfDay } from './seasons.js';

export function newGame(seed = 20261202) {
  const rng = mulberry32(seed);
  const state = {
    day: 1,
    coins: START_COINS,
    earned: 0,
    seeds: { ...START_SEEDS },
    harvest: {},
    plots: Array.from({ length: ROWS * COLS }, () => emptyPlot()),
    weather: rollWeather(rng),
    forecast: rollWeather(rng),
    orders: [],
    stats: { planted: 0, watered: 0, harvested: 0, sold: 0, earnedToday: 0, harvestedToday: 0 },
    goalMet: false,
    finished: false,
    message: 'Welcome to Sunnypatch! Pick a seed packet, then click a bed to plant.',
    rngSeed: seed,
  };
  state.rng = rng;
  spawnOrders(state, 2);
  return state;
}

/** Pick a random crop id, weighted toward cheap ones, from the rng. */
function randomCropId(rng) {
  const bag = ['radish', 'radish', 'lettuce', 'lettuce', 'tomato', 'strawberry', 'pumpkin', 'cabbage'];
  return bag[Math.floor(rng() * bag.length)];
}

export function makeOrder(state) {
  const cropId = randomCropId(state.rng);
  const qty = 2 + Math.floor(state.rng() * 3); // 2..4
  return {
    id: `o${state.day}-${Math.floor(state.rng() * 10000)}`,
    crop: cropId,
    qty,
    pay: Math.round(CROPS[cropId].sellPrice * qty * ORDER_BONUS),
    daysLeft: ORDER_TTL_DAYS,
    from: ['Mia', 'Old Chen', 'Baker Lin', 'Teacher Su', 'Chef Bao'][Math.floor(state.rng() * 5)],
  };
}

export function spawnOrders(state, count) {
  for (let i = 0; i < count && state.orders.length < ORDER_MAX_ACTIVE; i++) {
    state.orders.push(makeOrder(state));
  }
}

/** Deliver an order when the basket holds enough. Returns pay, or an error. */
export function deliverOrder(state, orderId) {
  const order = state.orders.find((o) => o.id === orderId);
  if (!order) return 'That order is gone.';
  if ((state.harvest[order.crop] || 0) < order.qty) {
    return `You need ${order.qty} ${CROPS[order.crop].name} — harvest more first.`;
  }
  state.harvest[order.crop] -= order.qty;
  state.coins += order.pay;
  state.earned += order.pay;
  state.stats.earnedToday += order.pay;
  state.orders = state.orders.filter((o) => o.id !== orderId);
  if (state.coins >= GOAL_COINS) state.goalMet = true;
  return order.pay;
}

/** Sell the whole basket at plain prices. Returns coins earned. */
export function sellAll(state) {
  let total = 0;
  for (const cropId of CROP_ORDER) {
    const n = state.harvest[cropId] || 0;
    if (n > 0) {
      total += n * CROPS[cropId].sellPrice;
      state.stats.sold += n;
      state.harvest[cropId] = 0;
    }
  }
  state.coins += total;
  state.earned += total;
  state.stats.earnedToday += total;
  if (state.coins >= GOAL_COINS) state.goalMet = true;
  return total;
}

/** Buy one seed packet. Returns an error string, or null on success. */
export function buySeed(state, cropId) {
  const crop = CROPS[cropId];
  if (state.coins < crop.seedCost) return `Need ${crop.seedCost} coins for a ${crop.name} seed.`;
  state.coins -= crop.seedCost;
  state.seeds[cropId] = (state.seeds[cropId] || 0) + 1;
  return null;
}

export function basketCount(state) {
  return CROP_ORDER.reduce((s, id) => s + (state.harvest[id] || 0), 0);
}

export function basketValue(state) {
  return CROP_ORDER.reduce((s, id) => s + (state.harvest[id] || 0) * CROPS[id].sellPrice, 0);
}

// ---- Screenshot scenes ----------------------------------------------------
// ?scene=cover | watering | harvest | autumn — presets used only for screenshots.
// ?day=N and ?season=spring|summer|autumn|winter shift the calendar.
// ?seed=N fixes the weather rolls. None of this affects normal play.

function seedBed(state, index, cropId, progress, moisture) {
  const plot = state.plots[index];
  plot.crop = cropId;
  plot.progress = progress;
  plot.moisture = moisture;
  plot.dug = true;
}

export function applyScene(state, params) {
  const scene = params.get('scene');
  const dayParam = Number(params.get('day'));
  if (Number.isFinite(dayParam) && dayParam >= 1 && dayParam <= TOTAL_DAYS) {
    state.day = dayParam;
  }
  const seasonParam = params.get('season');
  if (seasonParam) {
    const idx = ['spring', 'summer', 'autumn', 'winter'].indexOf(seasonParam);
    if (idx >= 0) state.day = idx * 7 + 3;
  }
  if (!scene) return null;

  // A lively mid-game garden: every crop at a different stage.
  const plantShowcase = () => {
    seedBed(state, 0, 'radish', 1, 80);
    seedBed(state, 1, 'radish', 0.62, 55);
    seedBed(state, 2, 'lettuce', 0.4, 90);
    seedBed(state, 3, 'lettuce', 1, 40);
    seedBed(state, 6, 'tomato', 0.75, 65);
    seedBed(state, 7, 'tomato', 0.3, 100);
    seedBed(state, 8, 'strawberry', 0.55, 70);
    seedBed(state, 9, 'strawberry', 1, 30);
    seedBed(state, 12, 'pumpkin', 0.45, 85);
    seedBed(state, 13, 'pumpkin', 0.9, 50);
    seedBed(state, 14, 'cabbage', 1, 60);
    seedBed(state, 15, 'cabbage', 0.25, 95);
    seedBed(state, 18, 'radish', 0.15, 45);
    seedBed(state, 19, 'tomato', 1, 35);
    seedBed(state, 20, 'lettuce', 0.85, 75);
    state.seeds = { radish: 5, lettuce: 4, tomato: 3, strawberry: 2, pumpkin: 2, cabbage: 3 };
    state.harvest = { radish: 6, lettuce: 3, tomato: 2 };
    state.coins = 128;
    state.earned = 88;
  };

  if (scene === 'cover' || scene === 'start') {
    state.day = 10;
    state.weather = 'sunny';
    state.forecast = 'rain';
    plantShowcase();
    return { tool: 'water', focusPlot: 7, message: 'Day 10 — summer beds in full swing.' };
  }
  if (scene === 'watering' || scene === 'play') {
    state.day = 10;
    state.weather = 'sunny';
    state.forecast = 'cloudy';
    plantShowcase();
    state.plots[7].moisture = 100;
    state.plots[7].justWatered = 1;
    state.plots[2].moisture = 100;
    state.plots[2].justWatered = 1;
    return { tool: 'water', focusPlot: 7, watering: true, message: 'Watering the tomatoes — watch the soil drink.' };
  }
  if (scene === 'harvest' || scene === 'end') {
    state.day = 14;
    state.weather = 'sunny';
    state.forecast = 'sunny';
    plantShowcase();
    seedBed(state, 4, 'tomato', 1, 20);
    seedBed(state, 5, 'pumpkin', 1, 15);
    state.harvest = { radish: 8, lettuce: 5, tomato: 4, strawberry: 2, pumpkin: 1 };
    state.coins = 214;
    state.earned = 174;
    state.stats.harvested = 21;
    return { tool: 'harvest', focusPlot: 4, showSummary: true, message: 'Harvest day — the baskets are full.' };
  }
  if (scene === 'autumn') {
    state.day = 17;
    state.weather = 'cloudy';
    state.forecast = 'rain';
    seedBed(state, 0, 'pumpkin', 1, 60);
    seedBed(state, 1, 'pumpkin', 0.7, 40);
    seedBed(state, 2, 'cabbage', 0.8, 90);
    seedBed(state, 6, 'lettuce', 1, 30);
    seedBed(state, 7, 'radish', 0.55, 70);
    seedBed(state, 8, 'radish', 1, 25);
    seedBed(state, 12, 'pumpkin', 0.3, 100);
    seedBed(state, 13, 'cabbage', 1, 45);
    state.seeds = { radish: 3, lettuce: 2, tomato: 0, strawberry: 0, pumpkin: 4, cabbage: 5 };
    state.harvest = { pumpkin: 2, cabbage: 3, radish: 4 };
    state.coins = 167;
    state.earned = 127;
    return { tool: 'seed:pumpkin', focusPlot: 12, message: 'Autumn — pumpkins love this season.' };
  }
  return null;
}

export { seasonOfDay };
