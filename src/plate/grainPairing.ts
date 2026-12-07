// Matches a plate's grain to its main, so a curry gets rice instead of cornbread and carnitas a tortilla instead of
// a hamburger bun. Only mains with a clear style are matched; anything else can have any grain, as before.

import type { MenuItem } from '../../shared/menuTypes.ts'

type Cuisine = 'asian' | 'indian' | 'mexican' | 'middleEastern'

// Checked in this order, so "Thai Panang Curry" and "Halal Chicken Curry Japanese" are Asian before "curry" makes
// them Indian. Only the name counts: Fusion 48 also serves Cajun Salmon and, at breakfast, egg patties.
const CUISINE_NAMES: [Cuisine, RegExp][] = [
  [
    'asian',
    /\b(thai|japanese|korean|chinese|vietnamese|filipino|panang|teriyaki|stir[- ]?fry|bulgogi|mapo|katsu|sweet (&|and) sour|orange chicken|general tso|kung pao|szechuan|sichuan|sesame|hoisin|char siu|adobo|bok choy|miso|buddha's delight|pork belly|chow mein|lo mein|udon|soba|yakisoba|pad)\b/i,
  ],
  [
    'indian',
    /\b(curry|masala|tikka|korma|vindaloo|dal|daal|chana|chole|tandoori|saag|palak|paneer|makhani|butter chicken|aloo|gobi)\b/i,
  ],
  [
    'mexican',
    /\b(tacos?|taco-seasoned|carnitas|fajitas?|barbacoa|al pastor|tinga|enchiladas?|asada|mole|chorizo|chipotle|tex-mex|mexican)\b/i,
  ],
  ['middleEastern', /\b(shawarma|falafel|kebabs?|kabobs?|kofta|shish|tahini|mediterranean|greek|lebanese)\b/i],
]
// Rice served on its own; seasoned rice from another style (dirty, cilantro) doesn't count.
const PLAIN_RICE = /\brice\b/i
const OTHER_RICE = /\b(dirty|cilantro|spanish|mexican|salad)\b/i
const NOODLES = /\b(noodles?|udon|soba|vermicelli|chow mein|lo mein|ramen)\b/i
const INDIAN_BREADS = /\b(naan|roti|chapati|paratha)\b/i
const MEXICAN_GRAINS = /\b(tortillas?|taco shells?|tostadas?)\b/i
const MIDDLE_EASTERN_GRAINS = /\b(pita|naan|flatbread|couscous|orzo|quinoa|bulgur|pilaf)\b/i

/** The main's style from its name, or null when it has no clear one. */
export function cuisineOf(main: MenuItem): Cuisine | null {
  return CUISINE_NAMES.find(([, pattern]) => pattern.test(main.name))?.[0] ?? null
}

/** Whether a grain goes with a main of this style: rice or noodles with Asian, never a bun with a curry. */
export function grainFitsCuisine(grain: MenuItem, cuisine: Cuisine | null): boolean {
  if (cuisine === null) return true
  // A second entrée ("Quinoa Stuffed Portobello Mushroom") isn't a side for a styled main.
  if (grain.category === 'Entrees') return false
  const name = grain.name
  const plainRice = PLAIN_RICE.test(name) && !OTHER_RICE.test(name)
  switch (cuisine) {
    case 'asian':
      return plainRice || NOODLES.test(name)
    case 'indian':
      return plainRice || INDIAN_BREADS.test(name) || /\bpilaf\b/i.test(name)
    case 'mexican':
      return (PLAIN_RICE.test(name) && !/\b(salad|pilaf)\b/i.test(name)) || MEXICAN_GRAINS.test(name)
    case 'middleEastern':
      return plainRice || MIDDLE_EASTERN_GRAINS.test(name)
  }
}
