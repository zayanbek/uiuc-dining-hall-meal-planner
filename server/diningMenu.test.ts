// Checks that a station's nutrition labels are spread over several EatSmart sessions, since each session
// answers one request at a time and a long station would otherwise load one dish after another.

import { readFileSync } from 'node:fs'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { parseMenuItems, type EatSmartResponse } from './parseEatSmart.ts'

function fixture(name: string): string {
  return readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8')
}

function jsonFixture(name: string): EatSmartResponse {
  return JSON.parse(fixture(name)) as EatSmartResponse
}

// A stand-in for EatSmart that, like the real site, only gives labels for the menu the session selected.
class FakeSession {
  static opened: FakeSession[] = []
  labelsAsked = 0
  private selectedMenu: number | null = null

  static async open(): Promise<FakeSession> {
    const session = new FakeSession()
    FakeSession.opened.push(session)
    return session
  }

  // One station, Grillworks, so the test covers a station with a known menu.
  async selectDiningHall(): Promise<EatSmartResponse> {
    const html = `<a onclick="javascript:NetNutrition.UI.childUnitsSelectUnit(1);">Grillworks</a>`
    return { panels: [{ id: 'childUnitsPanel', html }] }
  }

  async selectStation(): Promise<EatSmartResponse> {
    return jsonFixture('grillworksMenuList.json')
  }

  async selectMenu(menuOid: number): Promise<EatSmartResponse> {
    this.selectedMenu = menuOid
    return jsonFixture('grillworksLunch.json')
  }

  async nutritionLabel(_detailOid: number, menuOid: number): Promise<string> {
    if (this.selectedMenu !== menuOid) throw new Error('this session has not selected that menu')
    this.labelsAsked += 1
    return fixture('cornbreadLabel.html')
  }
}

vi.mock('./eatSmartClient.js', () => ({ EatSmartSession: FakeSession }))

const { getHallMeal } = await import('./diningMenu.ts')
const { DINING_HALLS } = await import('../shared/menuTypes.ts')

describe('getHallMeal', () => {
  beforeEach(() => {
    FakeSession.opened = []
  })

  it('splits a station of 11 dishes over sessions of at most 6 labels, keeping every dish in order', async () => {
    const menu = await getHallMeal(DINING_HALLS[0], '2026-10-13', 'Lunch')

    const dishes = menu.stations.flatMap((station) => station.dishes)
    const expectedNames = parseMenuItems(jsonFixture('grillworksLunch.json')).map((item) => item.name)
    expect(dishes.map((dish) => dish.name)).toEqual(expectedNames)
    expect(dishes.every((dish) => dish.nutrition !== null)).toBe(true)
    expect(Math.max(...FakeSession.opened.map((session) => session.labelsAsked))).toBeLessThanOrEqual(6)
  })

  it('runs whenFetched once per menu, not again when the recent answer is reused', async () => {
    const fetchedDates: string[] = []
    const whenFetched = async (menu: { date: string }) => {
      fetchedDates.push(menu.date)
    }
    await getHallMeal(DINING_HALLS[1], '2026-10-14', 'Lunch', whenFetched)
    await getHallMeal(DINING_HALLS[1], '2026-10-14', 'Lunch', whenFetched)
    expect(fetchedDates).toEqual(['2026-10-14'])
  })
})
