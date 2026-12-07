// Checks that real EatSmart serving sizes become amounts with a hand comparison, and that labels which
// don't describe one serving fall back to the weight.

import { describe, expect, it } from 'vitest'
import { isSmallServing, servingGuide } from './servingGuide.ts'

describe('servingGuide', () => {
  it('compares cups to a cupped hand or a fist', () => {
    expect(servingGuide('1/2 Cup (85g)')).toBe('½ cup · about a cupped hand')
    expect(servingGuide('1 cup (245g)')).toBe('1 cup · about a fist')
    expect(servingGuide('1/4 Cup (60g)')).toBe('¼ cup · about a golf ball')
    expect(servingGuide('1 1/2 Cups (300g)')).toBe('1½ cups · about a fist and a half')
  })

  it('compares ounces to your palm, however the label writes them', () => {
    expect(servingGuide('4oz (108g)')).toBe('4 oz · about your palm')
    expect(servingGuide('3 oz (81g)')).toBe('3 oz · about your palm')
    expect(servingGuide('4 Ounces (137g)')).toBe('4 oz · about your palm')
    expect(servingGuide('6oz (175g)')).toBe('6 oz · about a palm and a half')
    expect(servingGuide('8 ounce (221g)')).toBe('8 oz · about 2 palms')
  })

  it('compares spoonfuls to a thumb', () => {
    expect(servingGuide('2 Tbsp (34g)')).toBe('2 tbsp · about 2 thumbs')
    expect(servingGuide('1 tbsp (15g)')).toBe('1 tbsp · about your thumb')
  })

  it('counts pieces', () => {
    expect(servingGuide('Each (74g)')).toBe('1 piece')
    expect(servingGuide('1 Slice (40g)')).toBe('1 slice')
  })

  it("gives the weight when the label isn't one serving or can't be read", () => {
    expect(servingGuide('1/96 Slice (31g)')).toBe('about 31 g')
    expect(servingGuide('1 Pan (2400g)')).toBe('about 2400 g')
    expect(servingGuide('Bowl')).toBeNull()
    expect(servingGuide('')).toBeNull()
  })
})

describe('isSmallServing', () => {
  it('calls a quarter cup, a spoonful, or an ounce small, as the real vegetable labels write them', () => {
    expect(isSmallServing('1/4 Cup (24g)')).toBe(true)
    expect(isSmallServing('Ounce (28g)')).toBe(true)
    expect(isSmallServing('Tablespoon (8g)')).toBe(true)
    expect(isSmallServing('Teaspoon (4g)')).toBe(true)
  })

  it('keeps half a cup and more, ounces of salad, and pieces full-sized', () => {
    expect(isSmallServing('1/2 Cup (113g)')).toBe(false)
    expect(isSmallServing('1/2cup (37g)')).toBe(false)
    expect(isSmallServing('Cup (28g)')).toBe(false)
    expect(isSmallServing('4 oz (109g)')).toBe(false)
    expect(isSmallServing('3 Each (50g)')).toBe(false)
    expect(isSmallServing('Serving (125g)')).toBe(false)
    expect(isSmallServing('')).toBe(false)
  })
})
