// Sorts dishes into MyPlate food groups, starting from EatSmart's category and
// correcting with the dish name and its nutrition.

import type { MenuItem } from '../../shared/menuTypes.ts'

export type FoodGroup = 'protein' | 'grain' | 'vegetable' | 'fruit' | 'extra'

export const GROUP_LABEL: Record<FoodGroup, string> = {
  protein: 'Protein',
  grain: 'Grains',
  vegetable: 'Vegetables',
  fruit: 'Fruit',
  extra: 'Extras',
}

// A main dish needs this much protein per serving to count as the plate's protein.
const PROTEIN_SERVING_GRAMS = 10

const CATEGORY_GROUPS: Record<string, FoodGroup> = {
  Proteins: 'protein',
  Starches: 'grain',
  Breads: 'grain',
  Cereals: 'grain',
  Vegetables: 'vegetable',
  'Salads & Salad Bar': 'vegetable',
  Fruits: 'fruit',
  Sauces: 'extra',
  'Dressings & Condiments': 'extra',
  Toppings: 'extra',
  Desserts: 'extra',
  Cheeses: 'extra',
  'Add-Ons': 'extra',
}

const SWEETS =
  /\b(donuts?|danish(es)?|muffins?|cakes?|cookies?|pies?|brownies?|bars?|cinnasticks?|pastr(y|ies)|syrups?)\b/i
// Dishes that are only a garnish, too small to be a vegetable serving ("Herb Roasted Cauliflower" is not).
const GARNISHES =
  /^(?:(?:fresh|sliced|chopped|diced|minced)\s+)*(?:jalape[nñ]o(?:\s+peppers?)?|scallions?|cilantro|red\s+onions?|garlic|herbs?)$/i
const DIPS = /\b(hummus|dip|spread|chutney|salsa)\b/i
// Soups are a side to add yourself, never a plate's grain, vegetable, or protein. Most are filed under "Soups", but a
// few aren't ("Halal Congee Rice Soup" is a Starch). Stews and chili filed as entrées stay mains.
const SOUP_WORDS = /\b(soups?|chowders?|bisques?)\b/i
// Dessert salads such as Five Cup Salad (marshmallows, coconut, canned fruit) are filed with the salads. Sugar alone
// doesn't make one: Baked Beans and Cucumber & Onion Salad are sweet but still vegetables.
const DESSERT_SALAD_NAMES = /\b(ambrosia|fluff)\b/i
const DESSERT_SALAD_INGREDIENTS = /\b(marshmallows?|whipped topping)\b/i

// Beans and other legumes are vegetables (as MyPlate counts them), even when EatSmart files them under Starches.
const LEGUMES = /\b(beans?|chickpeas?|garbanzos?|lentils?)\b/i

/** Beans, chickpeas, or lentils, but not green beans or bean sprouts, which are ordinary vegetables. */
export function isLegume(item: MenuItem): boolean {
  return LEGUMES.test(item.name) && !/\bgreen beans?\b|\bbean sprouts?\b/i.test(item.name)
}

// Sweet potatoes are vegetables (Zayan, 2026-12-07), even filed under Starches; white potatoes and fries stay grains.
const SWEET_POTATOES = /\b(sweet\s+potato(es)?|yams?)\b/i

function isDessertSalad(item: MenuItem): boolean {
  return DESSERT_SALAD_NAMES.test(item.name) || DESSERT_SALAD_INGREDIENTS.test(item.ingredients ?? '')
}
const GRAIN_WORDS =
  /\b(rice|pasta|penne|farfalle|noodle|bread|bun|tortilla|pita|naan|quinoa|farro|couscous|oatmeal|potato(es)?|fries|toast|potstickers?|dumplings?|samosas?|egg rolls?)\b/i
const VEGETABLE_WORDS =
  /\b(salad|broccoli|cauliflower|beans|greens|zucchini|squash|eggplant|carrot|spinach|kale|cabbage|peas|tomato(es)?|cucumber|lettuce|romaine|mushroom|vegetables?)\b/i

function hasProteinServing(item: MenuItem): boolean {
  return (item.nutrition?.proteinGrams ?? 0) >= PROTEIN_SERVING_GRAMS
}

// Main dishes named after a protein count as one even with a smaller serving (scrambled eggs have about 9 g).
const PROTEIN_WORDS =
  /\b(eggs?|tofu|tempeh|seitan|dal|lentils?|chickpeas?|chicken|beef|lamb|turkey|fish|salmon|tuna|cod|burgers?|sausages?|patty|patties|meatballs?|kebabs?)\b/i

function groupFromName(item: MenuItem): FoodGroup {
  // A vegetable side with a big serving ("Fried Kale" is a pound, 21 g protein) is still a vegetable. Entrées such as
  // Eggplant Parmesan stay mains.
  const vegetableSide =
    item.category !== 'Entrees' &&
    VEGETABLE_WORDS.test(item.name) &&
    !GRAIN_WORDS.test(item.name) &&
    !PROTEIN_WORDS.test(item.name)
  if (vegetableSide || SWEET_POTATOES.test(item.name)) return 'vegetable'
  if (hasProteinServing(item)) return 'protein'
  // Grains first, so "Egg Fried Rice" and "Egg Rolls" stay grains.
  if (GRAIN_WORDS.test(item.name)) return 'grain'
  if (PROTEIN_WORDS.test(item.name)) return 'protein'
  if (VEGETABLE_WORDS.test(item.name)) return 'vegetable'
  return 'extra'
}

export function foodGroup(item: MenuItem): FoodGroup {
  if (SWEETS.test(item.name) || DIPS.test(item.name)) return 'extra'
  if (item.category === 'Soups' || SOUP_WORDS.test(item.name) || isDessertSalad(item)) return 'extra'
  const fromCategory = CATEGORY_GROUPS[item.category]
  if (fromCategory === 'vegetable' && GARNISHES.test(item.name)) return 'extra'
  // "Black Beans" filed as a Starch is a vegetable; "Lentil Rice Pilaf" is still a grain.
  if (fromCategory === 'grain' && LEGUMES.test(item.name) && !GRAIN_WORDS.test(item.name)) return 'vegetable'
  if (fromCategory === 'grain' && SWEET_POTATOES.test(item.name)) return 'vegetable'
  // A protein-rich "salad" such as tuna salad belongs in the protein spot, and farro or pasta salad in the grain spot.
  if (fromCategory === 'vegetable' && hasProteinServing(item)) return 'protein'
  if (fromCategory === 'vegetable' && GRAIN_WORDS.test(item.name)) return 'grain'
  if (fromCategory) return fromCategory
  // Entrees, Appetizers & Sides, and "None" need a closer look.
  return groupFromName(item)
}

// Protein dishes people add next to a main rather than eat as one: salad-bar and topping proteins (Julienned Chicken,
// Steamed Tofu, Tuna Salad, Toasted Chickpeas) and breakfast meats.
const PROTEIN_SIDE_CATEGORIES = new Set(['Proteins', 'Salads & Salad Bar', 'Appetizers & Sides'])
const PROTEIN_SIDE_NAMES = /\b(sausage\s+(links?|patt(y|ies))|bacon)\b/i

/** A protein dish that tops up a plate next to its main, never the main itself while a real main is served. */
export function isProteinSide(item: MenuItem): boolean {
  return PROTEIN_SIDE_CATEGORIES.has(item.category) || PROTEIN_SIDE_NAMES.test(item.name)
}

/**
 * A dish the dining hall serves as an entrée, which can be a plate's main even with little protein (a bean stew, a
 * stuffed portobello). Desserts and dips filed as entrées don't count.
 */
export function isEntree(item: MenuItem): boolean {
  return item.category === 'Entrees' && !SWEETS.test(item.name) && !DIPS.test(item.name)
}

// Mains that already hold the plate's grain: no rice or bread is added next to a pizza or a sandwich. A burger
// "patty" is just the meat, so it still gets a bun.
const GRAIN_INSIDE =
  /\b(pizzas?|pasta|spaghetti|penne|farfalle|tortellini|ravioli|lasagna|mac|noodles?|lo mein|chow mein|udon|soba|fried rice|jambalaya|risotto|paella|biryani|pilaf|chop chae|japchae|sandwich(es)?|sliders?|burgers?|wraps?|burritos?|quesadillas?|subs?|calzones?|gyros?)\b/i

/** Whether a main dish already includes its starch, like pizza, pasta, or a sandwich. */
export function hasGrainInside(item: MenuItem): boolean {
  return GRAIN_INSIDE.test(item.name) && !/\bpatty\b/i.test(item.name)
}
