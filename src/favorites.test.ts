import { describe, expect, it } from 'vitest'
import { parseFavorites, toggledFavorite } from './favorites.ts'

describe('favorites', () => {
  it('adds a dish, then removes it on a second tap', () => {
    const once = toggledFavorite(new Set(), 'Halal Butter Chicken')
    expect([...once]).toEqual(['Halal Butter Chicken'])
    expect([...toggledFavorite(once, 'Halal Butter Chicken')]).toEqual([])
  })

  it('reads back saved favorites and ignores anything broken', () => {
    expect([...parseFavorites('["Farro","Naan"]')]).toEqual(['Farro', 'Naan'])
    expect([...parseFavorites(null)]).toEqual([])
    expect([...parseFavorites('{broken')]).toEqual([])
    expect([...parseFavorites('["Farro", 7, ""]')]).toEqual(['Farro'])
  })
})
