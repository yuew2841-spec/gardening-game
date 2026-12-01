// Sunnypatch Garden — tuning data: crops, seasons, weather and the goal.
// Every number the game balances on lives here, so a balance change is one edit.

export const VIEW_W = 1280;
export const VIEW_H = 800;

// The garden: 4 rows x 6 columns of beds.
export const ROWS = 4;
export const COLS = 6;
export const GARDEN = { x: 28, y: 96, plot: 128, gap: 12 };
export const PANEL = { x: 900, y: 96, w: 352, h: 600 };
export const TOOLBAR = { x: 28, y: 712, w: 1224, h: 76 };

// One season lasts 7 days; a year is 4 seasons, 28 days. The goal is judged at day 28.
export const DAYS_PER_SEASON = 7;
export const SEASONS = [
  { id: 'spring', name: 'Spring', cn: '春天', color: '#8fd07a', sky: '#bfe8a8', icon: '🌸' },
  { id: 'summer', name: 'Summer', cn: '夏天', color: '#f2c14e', sky: '#ffe9a8', icon: '☀️' },
  { id: 'autumn', name: 'Autumn', cn: '秋天', color: '#e08a4c', sky: '#f6cf9e', icon: '🍂' },
  { id: 'winter', name: 'Winter', cn: '冬天', color: '#9fc4e8', sky: '#dceefb', icon: '❄️' },
];
export const GOAL_COINS = 300;
export const TOTAL_DAYS = 28;

// Crops. growDays is the number of watered in-season days from seed to harvest.
// outSeasonRate multiplies daily growth outside a crop's best seasons; a crop
// planted in a season it hates (blockedSeasons) does not grow at all that day.
export const CROPS = {
  radish: {
    id: 'radish', name: 'Radish', cn: '萝卜', color: '#e05252', leaf: '#4da34d',
    growDays: 3, seedCost: 2, sellPrice: 6, best: ['spring', 'autumn'], blocked: [],
    blurb: 'Fast and forgiving — ready in 3 watered days.',
  },
  lettuce: {
    id: 'lettuce', name: 'Lettuce', cn: '生菜', color: '#8fce62', leaf: '#6db34a',
    growDays: 4, seedCost: 3, sellPrice: 9, best: ['spring', 'autumn'], blocked: ['winter'],
    blurb: 'Crisp spring leaves. Wilts in the cold.',
  },
  tomato: {
    id: 'tomato', name: 'Tomato', cn: '番茄', color: '#d9382b', leaf: '#3f8f3a',
    growDays: 5, seedCost: 5, sellPrice: 15, best: ['summer'], blocked: ['winter'],
    blurb: 'Summer sun turns it sweet. Worth the wait.',
  },
  strawberry: {
    id: 'strawberry', name: 'Strawberry', cn: '草莓', color: '#e83e6b', leaf: '#3e9e4d',
    growDays: 6, seedCost: 6, sellPrice: 18, best: ['spring', 'summer'], blocked: ['winter'],
    blurb: 'Six days of patience, then a basket of red.',
  },
  pumpkin: {
    id: 'pumpkin', name: 'Pumpkin', cn: '南瓜', color: '#ef8f2e', leaf: '#4a7d33',
    growDays: 8, seedCost: 8, sellPrice: 26, best: ['autumn'], blocked: ['winter', 'spring'],
    blurb: 'The autumn showpiece. Slow, heavy, valuable.',
  },
  cabbage: {
    id: 'cabbage', name: 'Cabbage', cn: '白菜', color: '#b9d97e', leaf: '#7fae56',
    growDays: 5, seedCost: 4, sellPrice: 12, best: ['winter', 'autumn'], blocked: [],
    blurb: 'Loves the cold — the only crop that thrives in winter.',
  },
};
export const CROP_ORDER = ['radish', 'lettuce', 'tomato', 'strawberry', 'pumpkin', 'cabbage'];

// Soil: watering sets moisture to 100; it dries 45 a day, so a watered bed is
// still damp the next morning and grows again without a second watering.
export const MOISTURE_MAX = 100;
export const MOISTURE_DRY_PER_DAY = 45;
export const WATER_GROWTH_BONUS = 1.5; // in-season growth multiplier on a watered day
export const OUT_SEASON_GROWTH = 0.6; // growth multiplier outside best seasons

// Weather: rolled each morning. Rain waters every bed for free.
export const WEATHER = {
  sunny: { name: 'Sunny', cn: '晴', icon: '☀️', weight: 55 },
  cloudy: { name: 'Cloudy', cn: '多云', icon: '⛅', weight: 25 },
  rain: { name: 'Rain', cn: '雨', icon: '🌧️', weight: 20 },
};

// Starting purse and seed pouch.
export const START_COINS = 40;
export const START_SEEDS = { radish: 4, lettuce: 3, tomato: 2, strawberry: 0, pumpkin: 0, cabbage: 0 };

// Orders pay a bonus over the plain sell price.
export const ORDER_BONUS = 1.5;
export const ORDER_MAX_ACTIVE = 3;
export const ORDER_TTL_DAYS = 3;
