import { describe, expect, it } from 'vitest'
import { DEFAULT_PROFILE, DIET_PRESETS } from '../shared/dietCheck.ts'
import { isWelcomePending, parseSavedProfile, parseSavedTheme, startingTheme } from './savedSettings.ts'

describe('parseSavedProfile', () => {
  it('reads back saved diet settings', () => {
    const saved = JSON.stringify({ diet: 'vegan', glutenFree: true, lactoseIntolerant: false })
    expect(parseSavedProfile(saved)).toEqual({ diet: 'vegan', glutenFree: true, lactoseIntolerant: false })
  })

  it('keeps a personalized diet and which listed diet it came from', () => {
    const custom = { ...DIET_PRESETS.halal, maxSodiumMg: 600 }
    const saved = JSON.stringify({ ...DEFAULT_PROFILE, diet: 'custom', custom, customBasedOn: 'halal' })
    expect(parseSavedProfile(saved)).toEqual({ ...DEFAULT_PROFILE, diet: 'custom', custom, customBasedOn: 'halal' })
  })

  it('falls back to the defaults when nothing or something broken was saved', () => {
    expect(parseSavedProfile(null)).toEqual(DEFAULT_PROFILE)
    expect(parseSavedProfile('{not json')).toEqual(DEFAULT_PROFILE)
    expect(parseSavedProfile(JSON.stringify({ diet: 'carnivore', glutenFree: 'yes' }))).toEqual(DEFAULT_PROFILE)
  })
})

describe('isWelcomePending', () => {
  const savedDiet = JSON.stringify(DEFAULT_PROFILE)

  it('asks a first-time visitor, who has no diet saved, and keeps asking after a reload until they pick', () => {
    expect(isWelcomePending(null, null)).toBe(true)
    // After the first load the app has saved the default diet, but the card is still waiting for a pick.
    expect(isWelcomePending(savedDiet, 'true')).toBe(true)
  })

  it('never asks a returning visitor or someone who already picked', () => {
    // Zayan's phone: a diet saved from before the card existed, and no welcome flag.
    expect(isWelcomePending(savedDiet, null)).toBe(false)
    expect(isWelcomePending(savedDiet, 'false')).toBe(false)
  })
})

describe('parseSavedTheme', () => {
  it('reads back a picked light or dark mode', () => {
    expect(parseSavedTheme('light')).toBe('light')
    expect(parseSavedTheme('dark')).toBe('dark')
  })

  it('returns null, meaning nothing was picked, when nothing or something unknown was saved', () => {
    expect(parseSavedTheme(null)).toBeNull()
    expect(parseSavedTheme('purple')).toBeNull()
  })
})

describe('startingTheme', () => {
  it('starts dark for a viewer who never picked, whatever their phone is set to', () => {
    expect(startingTheme(null)).toBe('dark')
  })

  it('keeps a viewer’s own pick', () => {
    expect(startingTheme('light')).toBe('light')
    expect(startingTheme('dark')).toBe('dark')
  })
})
