// scrape.mjs
// Builds a distinct-dish inventory of UNC dining (Chase + Lenoir) for Spring 2026
// by reading eatunc.com's React Server Component payloads (no HTML parsing).
//
// eatunc.com embeds a clean JSON array `allEntries` inside each date page's RSC
// payload. Each entry carries: meal_period, meal_station, recipe_number, dining_hall,
// and a master_food_items object (food_name, allergens, calories_kcal, fat_g,
// protein_g, carbohydrates_g, amount_per_serving, dietary_preferences).
//
// Data only exists from ~2026-01-04 (spring semester start). Earlier dates return
// empty shells. We scan a generous window; empty dates contribute nothing.
//
// Raw payloads are cached under data/raw/ so reruns are instant and polite.

import { writeFile, readFile, mkdir, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';

const HALLS = ['chase', 'lenoir'];
const START = '2026-01-04';
const END = '2026-05-15';
const CONCURRENCY = 6;
const RAW_DIR = new URL('../data/raw/', import.meta.url);
const OUT_DIR = new URL('../data/', import.meta.url);

function dateRange(start, end) {
  const out = [];
  const s = new Date(start + 'T00:00:00Z');
  const e = new Date(end + 'T00:00:00Z');
  for (let t = s.getTime(); t <= e.getTime(); t += 86400000) {
    out.push(new Date(t).toISOString().slice(0, 10));
  }
  return out;
}

// Extract the first balanced JSON array following the "allEntries": key.
function extractAllEntries(text) {
  const key = '"allEntries":';
  const i = text.indexOf(key);
  if (i === -1) return null;
  const j = text.indexOf('[', i);
  if (j === -1) return null;
  let depth = 0, inStr = false, esc = false;
  for (let k = j; k < text.length; k++) {
    const ch = text[k];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === '\\') esc = true;
      else if (ch === '"') inStr = false;
    } else if (ch === '"') inStr = true;
    else if (ch === '[') depth++;
    else if (ch === ']') {
      depth--;
      if (depth === 0) {
        try { return JSON.parse(text.slice(j, k + 1)); }
        catch (e) { return null; }
      }
    }
  }
  return null;
}

async function fetchPayload(hall, date) {
  const cacheFile = new URL(`${hall}-${date}.txt`, RAW_DIR);
  if (existsSync(cacheFile)) return readFile(cacheFile, 'utf8');
  const url = `https://eatunc.com/${hall}/${date}`;
  const r = await fetch(url, { headers: { 'RSC': '1', 'User-Agent': 'realfood-unc-research/1.0' } });
  const text = await r.text();
  await writeFile(cacheFile, text);
  return text;
}

// ---- whole-food classification (the user only cares about real/whole foods) ----
// Word-aware matching avoids substring false positives like rib->Caribbean or
// egg->veggie. Multiword keywords match as a phrase; listed stems match on word
// prefix (chicken->chickens); everything else matches a whole word or its plural.
function tokens(name) {
  return (name || '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
}
const STEM = new Set(['strawberr', 'blueberr', 'raspberr', 'blackberr', 'vegetable', 'chicken',
  'potato', 'pineapple', 'cantaloupe', 'watermelon', 'asparagus', 'cauliflower', 'broccoli',
  'zucchini', 'mushroom', 'spinach', 'lettuce', 'tomato', 'cucumber', 'plantain', 'noodle',
  'pepperoni', 'sausage', 'meatball']);
function kwMatch(name, toks, kw) {
  if (kw.includes(' ')) return toks.join(' ').includes(kw); // period-insensitive phrase match
  if (STEM.has(kw)) return toks.some((t) => t.startsWith(kw));
  return toks.some((t) => t === kw || t === kw + 's' || t === kw + 'es');
}
const JUNK = ['cereal', 'pancake', 'waffle', 'syrup', 'bagel', 'bread', 'cornbread', 'toast',
  'biscuit', 'muffin', 'croissant', 'pastry', 'danish', 'donut', 'doughnut', 'cookie', 'brownie',
  'cake', 'cheesecake', 'pie', 'cupcake', 'candy', 'chocolate', 'fudge', 'pudding', 'jello',
  'gelatin', 'frosting', 'marshmallow', 'poptart', 'pop tart', 'tart', 'cracker', 'pretzel',
  'crouton', 'soda', 'cola', 'lemonade', 'punch', 'slushie', 'jam', 'jelly', 'scone', 'turnover',
  'churro', 'gelato', 'sorbet', 'sherbet', 'popsicle', 'granola', 'crispie', 'krispie', 'brioche',
  'ice cream', 'frozen yogurt', 'whipped topping', 'sweet tea', 'iced tea', 'tea', 'coffee',
  'creamer', 'dew', 'pepsi', 'cheerwine', 'sprite', 'fanta', 'gatorade', 'powerade', 'cinnamon roll',
  'juice', 'smoothie', 'chips', 'flakes', 'bran', 'lucky charms', 'preserves', 'compote',
  'dr pepper', 'root beer', 'ginger ale', 'kool aid', 'hawaiian punch', 'mountain dew',
  'mtn dew', 'sierra mist', 'sunkist', 'sparkling', 'seltzer', 'powerade', 'energy drink'];
const CAT = {
  protein: ['chicken', 'beef', 'pork', 'turkey', 'ham', 'bacon', 'sausage', 'steak', 'brisket',
    'meatball', 'meatloaf', 'salmon', 'tuna', 'tilapia', 'catfish', 'swordfish', 'cod', 'fish',
    'shrimp', 'crab', 'crawfish', 'lamb', 'egg', 'omelet', 'tofu', 'tempeh', 'seitan', 'wing',
    'rib', 'pepperoni', 'chorizo', 'carnitas', 'barbacoa', 'gyro', 'falafel', 'duck', 'veal',
    'mahi', 'halibut', 'haddock', 'snapper', 'pollock', 'mackerel', 'trout', 'scallop', 'mussel',
    'clam', 'oyster', 'lobster', 'calamari', 'octopus', 'anchovy', 'sardine'],
  dairy: ['milk', 'cheese', 'cheddar', 'mozzarella', 'parmesan', 'feta', 'ricotta', 'yogurt',
    'butter', 'cream cheese', 'cottage cheese', 'sour cream'],
  starch: ['rice', 'potato', 'bean', 'lentil', 'quinoa', 'plantain', 'yam', 'pasta', 'noodle',
    'couscous', 'barley', 'farro', 'hominy', 'grits', 'polenta', 'chickpea', 'garbanzo'],
  fruit: ['apple', 'banana', 'berry', 'strawberr', 'blueberr', 'raspberr', 'blackberr', 'melon',
    'cantaloupe', 'honeydew', 'watermelon', 'grape', 'orange', 'pineapple', 'mango', 'peach',
    'pear', 'plum', 'kiwi', 'cherry', 'fruit', 'pomegranate', 'apricot', 'fig', 'papaya', 'guava'],
  vegetable: ['broccoli', 'carrot', 'spinach', 'salad', 'greens', 'lettuce', 'kale', 'tomato',
    'onion', 'pepper', 'squash', 'zucchini', 'cucumber', 'cauliflower', 'mushroom', 'cabbage',
    'asparagus', 'brussels', 'beet', 'celery', 'corn', 'pea', 'okra', 'eggplant', 'avocado',
    'vegetable', 'slaw', 'collard', 'edamame', 'artichoke', 'radish', 'turnip', 'leek'],
};

// Stations where a "fruit" name almost always means a pastry, cereal, or sugary drink
// (apple turnover, apple jacks, strawberry-kiwi juice) rather than actual fruit.
function fruitNameIsJunk(s) {
  return /(bakery|dessert|cereal|waffle|cabinet|freezer|beverage|drink|smoothie)/.test(s);
}
function classify(name, station) {
  const n = (name || '').toLowerCase();
  const toks = tokens(name);
  const s = (station || '').toLowerCase();
  // 1. explicit junk by name (cookie, juice, soda, ...)
  for (const kw of JUNK) if (kwMatch(n, toks, kw)) return { category: 'junk', is_whole_food: false };
  // 1b. the "stress less" freezer/cabinet stations are packaged ultra-processed convenience
  // items (Caulipower, Amy's, Udi's). Not whole food regardless of name.
  if (/freezer|cabinet/.test(s)) return { category: 'junk', is_whole_food: false };
  // 2. strong whole-food categories first (a station label rarely lies about meat/dairy/starch/veg)
  for (const cat of ['protein', 'dairy', 'starch', 'vegetable']) {
    for (const kw of CAT[cat]) if (kwMatch(n, toks, kw)) return { category: cat, is_whole_food: true };
  }
  // 3. fruit last, suppressed on bakery/cereal/beverage stations (so Apple Jacks != fruit)
  for (const kw of CAT.fruit) {
    if (kwMatch(n, toks, kw)) {
      return fruitNameIsJunk(s) ? { category: 'junk', is_whole_food: false } : { category: 'fruit', is_whole_food: true };
    }
  }
  return { category: 'other', is_whole_food: false };
}

async function run() {
  await mkdir(RAW_DIR, { recursive: true });
  const dates = dateRange(START, END);
  const jobs = [];
  for (const date of dates) for (const hall of HALLS) jobs.push({ hall, date });

  const byRecipe = new Map();
  const datesWithData = new Set();
  let processed = 0;

  async function worker(queue) {
    while (queue.length) {
      const { hall, date } = queue.shift();
      let text;
      try { text = await fetchPayload(hall, date); }
      catch (e) { continue; }
      const entries = extractAllEntries(text);
      processed++;
      if (!entries || !entries.length) continue;
      datesWithData.add(date);
      for (const e of entries) {
        const m = e.master_food_items || {};
        const id = e.recipe_number || m.recipe_number || `${hall}:${m.food_name}`;
        if (!byRecipe.has(id)) {
          byRecipe.set(id, {
            recipe_number: e.recipe_number || m.recipe_number || null,
            food_name: m.food_name || '(unknown)',
            stations: new Set(), periods: new Set(), halls: new Set(), days: new Set(),
            occurrences: 0,
            calories_kcal: m.calories_kcal ?? null,
            fat_g: m.fat_g ?? null, protein_g: m.protein_g ?? null,
            carbohydrates_g: m.carbohydrates_g ?? null,
            amount_per_serving: m.amount_per_serving ?? null,
            allergens: m.allergens || '',
            dietary_preferences: m.dietary_preferences || '',
          });
        }
        const rec = byRecipe.get(id);
        rec.occurrences++;
        if (e.meal_station) rec.stations.add(e.meal_station);
        if (e.meal_period) rec.periods.add(e.meal_period);
        rec.halls.add(hall);
        rec.days.add(date);
      }
    }
  }

  const queue = jobs.slice();
  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker(queue)));

  const dishes = [...byRecipe.values()].map((r) => {
    const cls = classify(r.food_name, [...r.stations][0] || '');
    return {
      recipe_number: r.recipe_number,
      food_name: r.food_name,
      stations: [...r.stations],
      periods: [...r.periods],
      halls: [...r.halls],
      days_served: r.days.size,
      occurrences: r.occurrences,
      calories_kcal: r.calories_kcal,
      fat_g: r.fat_g, protein_g: r.protein_g, carbohydrates_g: r.carbohydrates_g,
      amount_per_serving: r.amount_per_serving,
      allergens: r.allergens,
      dietary_preferences: r.dietary_preferences,
      halal: /halal/i.test(r.dietary_preferences),
      category: cls.category,
      is_whole_food: cls.is_whole_food,
    };
  }).sort((a, b) => b.days_served - a.days_served || a.food_name.localeCompare(b.food_name));

  const byCategory = {};
  for (const d of dishes) byCategory[d.category] = (byCategory[d.category] || 0) + 1;
  const sortedDates = [...datesWithData].sort();

  const meta = {
    generated_for: 'Real Food UNC',
    source: 'eatunc.com (UNC Carolina Dining Services menus)',
    halls: HALLS,
    scan_window: { start: START, end: END },
    dates_with_data: sortedDates.length,
    first_date: sortedDates[0] || null,
    last_date: sortedDates[sortedDates.length - 1] || null,
    payloads_processed: processed,
    total_distinct_dishes: dishes.length,
    whole_food_dishes: dishes.filter((d) => d.is_whole_food).length,
    by_category: byCategory,
  };

  await writeFile(new URL('dishes.json', OUT_DIR), JSON.stringify(dishes, null, 2));
  await writeFile(new URL('meta.json', OUT_DIR), JSON.stringify(meta, null, 2));
  console.log(JSON.stringify(meta, null, 2));
}

run().catch((e) => { console.error(e); process.exit(1); });
