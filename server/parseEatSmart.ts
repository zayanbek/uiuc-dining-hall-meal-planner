// Turns EatSmart's responses (JSON wrapping chunks of HTML) into plain data.
// Nothing here touches the network, so it can be tested on saved responses.

import { MEALS, type Meal, type Nutrition } from '../shared/menuTypes.js'

export interface EatSmartResponse {
  panels?: { id: string; html: string }[]
}

export interface Station {
  oid: number
  name: string
}

export interface MenuLink {
  date: string // YYYY-MM-DD
  meal: Meal
  menuOid: number
}

export interface RawMenuItem {
  detailOid: number
  name: string
  category: string
  traits: string[]
}

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

export function decodeEntities(text: string): string {
  return text
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCharCode(Number(code)))
    .replace(/&amp;/g, '&')
}

function htmlToText(html: string): string {
  return decodeEntities(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim()
}

function panelHtml(response: EatSmartResponse, panelId: string): string {
  return response.panels?.find((panel) => panel.id === panelId)?.html ?? ''
}

/** "Tuesday, October 13, 2026" -> "2026-10-13" */
export function parseMenuDate(header: string): string | null {
  const match = header.match(/([A-Z][a-z]+) (\d{1,2}), (\d{4})/)
  if (!match) return null
  const month = MONTHS.indexOf(match[1]) + 1
  if (month === 0) return null
  return `${match[3]}-${String(month).padStart(2, '0')}-${match[2].padStart(2, '0')}`
}

/** The stations inside a dining hall, from the response to selecting the hall. */
export function parseStations(response: EatSmartResponse): Station[] {
  const html = panelHtml(response, 'childUnitsPanel')
  return [...html.matchAll(/childUnitsSelectUnit\((\d+)\);">([^<]+)</g)].map((match) => ({
    oid: Number(match[1]),
    name: decodeEntities(match[2]).trim(),
  }))
}

/** Every (date, meal) menu a station offers, from the response to selecting the station. */
export function parseMenuLinks(response: EatSmartResponse): MenuLink[] {
  const html = panelHtml(response, 'menuPanel')
  const links: MenuLink[] = []
  // Each day is a card: a date header followed by links like menuListSelectMenu(123);">Lunch<
  for (const dayCard of html.split("<header class='card-title h4'>").slice(1)) {
    const date = parseMenuDate(dayCard.slice(0, dayCard.indexOf('<')))
    if (!date) continue
    for (const match of dayCard.matchAll(/menuListSelectMenu\((\d+)\);">([^<]+)</g)) {
      const meal = MEALS.find((name) => name === match[2].trim())
      if (meal) links.push({ date, meal, menuOid: Number(match[1]) })
    }
  }
  return links
}

/** The dishes on one menu, with the category they are listed under and their labels. */
export function parseMenuItems(response: EatSmartResponse): RawMenuItem[] {
  const html = panelHtml(response, 'itemPanel')
  const items: RawMenuItem[] = []
  let category = ''
  for (const row of html.split('<tr ').slice(1)) {
    if (row.includes('cbo_nn_itemGroupRow')) {
      category = htmlToText(row.match(/<div role='button'>([^<]+)/)?.[1] ?? '')
      continue
    }
    const name = row.match(/class='cbo_nn_itemHover'>([^<]+)/)?.[1]
    const detailOid = row.match(/getItemNutritionLabelOnClick\(event,(\d+)\)/)?.[1]
    if (!name || !detailOid) continue
    items.push({
      detailOid: Number(detailOid),
      name: decodeEntities(name).trim(),
      category,
      traits: [...row.matchAll(/<img title='([^']+)'/g)].map((match) => decodeEntities(match[1])),
    })
  }
  return items
}

function gramsAfter(labelText: string, nutrient: string): number | null {
  const match = labelText.match(new RegExp(`${nutrient} (<\\s*)?([\\d.]+)g`))
  if (!match) return null
  // "< 1g" is rounded down to 0 so totals never overstate what is on the plate.
  return match[1] ? 0 : Number(match[2])
}

function milligramsAfter(labelText: string, nutrient: string): number | null {
  const amount = labelText.match(new RegExp(`${nutrient} ([\\d.]+)mg`))?.[1]
  return amount === undefined ? null : Number(amount)
}

/** Nutrition facts and ingredient list from one dish's nutrition label. */
export function parseNutritionLabel(html: string): { nutrition: Nutrition; ingredients: string | null } {
  const text = htmlToText(html)
  const calories = text.match(/Calories (\d+)/)?.[1]
  const ingredients = html.match(/class='cbo_nn_LabelIngredients'>([^<]*)</)?.[1]
  return {
    nutrition: {
      servingSize: text.match(/Serving Size: (.+?) Amount Per Serving/)?.[1].trim() ?? '',
      calories: calories === undefined ? null : Number(calories),
      proteinGrams: gramsAfter(text, 'Protein'),
      carbsGrams: gramsAfter(text, 'Total Carbohydrate'),
      fatGrams: gramsAfter(text, 'Total Fat'),
      fiberGrams: gramsAfter(text, 'Dietary Fiber'),
      sodiumMg: milligramsAfter(text, 'Sodium'),
      sugarGrams: gramsAfter(text, 'Sugars'),
    },
    ingredients: ingredients ? decodeEntities(ingredients).trim() : null,
  }
}
