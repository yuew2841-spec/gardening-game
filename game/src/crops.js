// Sunnypatch Garden — crops: planting, watering, growth and harvest.
// A plot is one bed: { crop, progress, moisture, dug }. Growth happens at the
// end of the day and needs damp soil; a crop's season decides how fast it grows.

import {
  CROPS, MOISTURE_DRY_PER_DAY, MOISTURE_MAX,
  OUT_SEASON_GROWTH, WATER_GROWTH_BONUS,
} from './config.js';
import { seasonOfDay } from './seasons.js';

export function emptyPlot() {
  return { crop: null, progress: 0, moisture: 0, dug: false, justWatered: 0 };
}

/** Growth stage 0..3 from progress 0..1: sprout, young, grown, mature. */
export function stageOf(plot) {
  if (!plot.crop) return -1;
  return Math.min(3, Math.floor(plot.progress * 4));
}

export function isMature(plot) {
  return !!plot.crop && plot.progress >= 1;
}

/** Daily growth for one plot: 0 when dry or blocked by the season. */
export function dailyGrowth(plot, seasonId) {
  if (!plot.crop || plot.moisture <= 0) return 0;
  const crop = CROPS[plot.crop];
  if (crop.blocked.includes(seasonId)) return 0;
  const rate = crop.best.includes(seasonId) ? WATER_GROWTH_BONUS : OUT_SEASON_GROWTH;
  return rate / crop.growDays;
}

export function seasonHint(cropId, seasonId) {
  const crop = CROPS[cropId];
  if (crop.blocked.includes(seasonId)) return 'blocked';
  if (crop.best.includes(seasonId)) return 'best';
  return 'ok';
}

/** Plant a seed. Returns an error string, or null on success. */
export function plantSeed(state, plotIndex, cropId) {
  const plot = state.plots[plotIndex];
  if (!plot) return 'No such bed.';
  if (plot.crop) return 'Something is already growing here.';
  if ((state.seeds[cropId] || 0) <= 0) return `No ${CROPS[cropId].name} seeds left — buy more in the shop.`;
  state.seeds[cropId] -= 1;
  plot.crop = cropId;
  plot.progress = 0;
  plot.dug = true;
  plot.justWatered = 0;
  return null;
}

/** Water a planted bed. Returns an error string, or null on success. */
export function waterPlot(state, plotIndex) {
  const plot = state.plots[plotIndex];
  if (!plot) return 'No such bed.';
  if (!plot.crop) return 'Nothing planted here to water.';
  if (isMature(plot)) return 'Already ripe — harvest it instead.';
  if (plot.moisture >= MOISTURE_MAX) return 'This bed is already soaked.';
  plot.moisture = MOISTURE_MAX;
  plot.justWatered = 1;
  return null;
}

/** Harvest a ripe crop into the basket. Returns the crop id, or an error string. */
export function harvestPlot(state, plotIndex) {
  const plot = state.plots[plotIndex];
  if (!plot) return 'No such bed.';
  if (!plot.crop) return 'Nothing to harvest here.';
  if (!isMature(plot)) return 'Not ripe yet — give it sun and water.';
  const cropId = plot.crop;
  state.harvest[cropId] = (state.harvest[cropId] || 0) + 1;
  state.stats.harvested += 1;
  state.plots[plotIndex] = emptyPlot();
  return cropId;
}

/** Clear a bed back to bare soil. */
export function clearPlot(state, plotIndex) {
  state.plots[plotIndex] = emptyPlot();
}

/** End-of-day tick for every bed. Returns { grew, withered } counts. */
export function tickDay(state, weather) {
  const season = seasonOfDay(state.day);
  let grew = 0;
  for (const plot of state.plots) {
    if (!plot.crop) continue;
    const g = dailyGrowth(plot, season.id);
    if (g > 0) {
      plot.progress = Math.min(1, plot.progress + g);
      grew += 1;
    }
    plot.moisture = Math.max(0, plot.moisture - MOISTURE_DRY_PER_DAY);
    plot.justWatered = 0;
  }
  if (weather === 'rain') {
    for (const plot of state.plots) {
      if (plot.crop) plot.moisture = MOISTURE_MAX;
    }
  }
  return { grew };
}
