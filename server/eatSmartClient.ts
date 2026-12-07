// Talks to EatSmart (the university's NetNutrition menu site) the same way its own page does.

import type { EatSmartResponse } from './parseEatSmart.js'

const EATSMART_URL = 'https://eatsmart.housing.illinois.edu/NetNutrition/46'

// Node's fetch sends "Accept-Language: *" by default, which makes EatSmart fail with
// a "Start-up Error" page, so every request names a real language.
const BASE_HEADERS = { 'Accept-Language': 'en-US' }

export class EatSmartError extends Error {}

/**
 * One EatSmart browsing session. The site remembers what you selected in a cookie,
 * and answers one request at a time per session, so use several sessions to go faster.
 */
export class EatSmartSession {
  private readonly cookie: string

  private constructor(cookie: string) {
    this.cookie = cookie
  }

  static async open(): Promise<EatSmartSession> {
    // The first visit sets the session cookie and redirects back to the same page;
    // the session only starts once that second visit is made with the cookie.
    const first = await fetch(EATSMART_URL, { redirect: 'manual', headers: BASE_HEADERS })
    const cookie = first.headers.getSetCookie().map((header) => header.split(';')[0]).join('; ')
    if (!cookie) throw new EatSmartError('EatSmart did not start a session')
    await fetch(EATSMART_URL, { headers: { ...BASE_HEADERS, cookie } })
    return new EatSmartSession(cookie)
  }

  private async post(path: string, form: Record<string, string | number>): Promise<string> {
    const body = new URLSearchParams(Object.entries(form).map(([key, value]) => [key, String(value)]))
    const response = await fetch(`${EATSMART_URL}${path}`, {
      method: 'POST',
      headers: { ...BASE_HEADERS, cookie: this.cookie, 'X-Requested-With': 'XMLHttpRequest' },
      body,
    })
    if (!response.ok) throw new EatSmartError(`EatSmart answered ${response.status} for ${path}`)
    return response.text()
  }

  private async postForPanels(path: string, form: Record<string, string | number>): Promise<EatSmartResponse> {
    const text = await this.post(path, form)
    try {
      return JSON.parse(text) as EatSmartResponse
    } catch {
      throw new EatSmartError(`EatSmart sent a page instead of data for ${path}`)
    }
  }

  selectDiningHall(unitOid: number): Promise<EatSmartResponse> {
    return this.postForPanels('/Unit/SelectUnitFromSideBar', { unitOid })
  }

  selectStation(unitOid: number): Promise<EatSmartResponse> {
    return this.postForPanels('/Unit/SelectUnitFromChildUnitsList', { unitOid })
  }

  /** Only works after this session has selected a station (any station). */
  selectMenu(menuOid: number): Promise<EatSmartResponse> {
    return this.postForPanels('/Menu/SelectMenu', { menuOid })
  }

  /** Only works for items on the menu this session selected most recently. */
  async nutritionLabel(detailOid: number, menuOid: number): Promise<string> {
    const html = await this.post('/NutritionDetail/ShowItemNutritionLabel', { detailOid, menuOid })
    if (html.includes("id='errorPanel'")) throw new EatSmartError(`EatSmart had no label for item ${detailOid}`)
    return html
  }
}
