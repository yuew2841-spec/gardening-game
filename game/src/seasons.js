// Sunnypatch Garden — seasons, days and weather.
// Day numbers run 1..28; each season owns 7 days. Weather is rolled each morning
// and shown in the HUD with tomorrow's forecast.

import { DAYS_PER_SEASON, SEASONS, TOTAL_DAYS, WEATHER } from './config.js';

export function seasonOfDay(day) {
  const idx = Math.min(SEASONS.length - 1, Math.floor((day - 1) / DAYS_PER_SEASON));
  return SEASONS[idx];
}

export function dayInSeason(day) {
  return ((day - 1) % DAYS_PER_SEASON) + 1;
}

export function seasonChanged(oldDay, newDay) {
  return seasonOfDay(oldDay).id !== seasonOfDay(newDay).id;
}

export function isLastDay(day) {
  return day >= TOTAL_DAYS;
}

/** Deterministic roll when a seed is given (screenshots), random otherwise. */
export function rollWeather(rng) {
  const total = Object.values(WEATHER).reduce((s, w) => s + w.weight, 0);
  let r = rng() * total;
  for (const [id, w] of Object.entries(WEATHER)) {
    r -= w.weight;
    if (r <= 0) return id;
  }
  return 'sunny';
}

/** Small seeded PRNG (mulberry32) so ?seed= screenshots are reproducible. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
