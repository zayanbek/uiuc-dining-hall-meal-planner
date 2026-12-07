// These tests use real EatSmart responses saved in fixtures/ (ISR, October 2026).

import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  parseMenuDate,
  parseMenuItems,
  parseMenuLinks,
  parseNutritionLabel,
  parseStations,
  type EatSmartResponse,
} from './parseEatSmart.ts'

function fixture(name: string): string {
  return readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8')
}

function jsonFixture(name: string): EatSmartResponse {
  return JSON.parse(fixture(name)) as EatSmartResponse
}

describe('parseEatSmart', () => {
  it('turns a menu date header into YYYY-MM-DD', () => {
    expect(parseMenuDate('Tuesday, October 13, 2026')).toBe('2026-10-13')
    expect(parseMenuDate('Friday, May 1, 2026')).toBe('2026-05-01')
    expect(parseMenuDate('not a date')).toBeNull()
  })

  it("lists ISR's stations", () => {
    const stations = parseStations(jsonFixture('isrStations.json'))
    expect(stations).toHaveLength(10)
    expect(stations).toContainEqual({ oid: 15, name: 'Grillworks' })
  })

  it("finds a station's menu for a given day and meal", () => {
    const links = parseMenuLinks(jsonFixture('grillworksMenuList.json'))
    expect(links).toContainEqual({ date: '2026-10-13', meal: 'Lunch', menuOid: 1449221 })
    expect(links.filter((link) => link.date === '2026-10-13').map((link) => link.meal)).toEqual([
      'Breakfast',
      'Lunch',
      'Dinner',
    ])
  })

  it('reads dishes with their category and labels', () => {
    const items = parseMenuItems(jsonFixture('grillworksLunch.json'))
    expect(items).toHaveLength(11)
    expect(items).toContainEqual({
      detailOid: 122727797,
      name: 'Halal Beef Burger',
      category: 'Entrees',
      traits: ['Halal'],
    })
    expect(items.find((item) => item.name === "Don's Pasta Salad")?.traits).toContain('Alcohol')
  })

  it('reads nutrition facts and ingredients from a label', () => {
    const { nutrition, ingredients } = parseNutritionLabel(fixture('cornbreadLabel.html'))
    expect(nutrition).toEqual({
      servingSize: '1/96 Slice (31g)',
      calories: 60,
      proteinGrams: 0, // the label says "< 1g"
      carbsGrams: 11,
      fatGrams: 1,
      fiberGrams: 0,
      sodiumMg: 125,
      sugarGrams: 3,
    })
    expect(ingredients).toMatch(/^Cornbread Dry Mix \(ENRICHED FLOUR/)
  })
})
