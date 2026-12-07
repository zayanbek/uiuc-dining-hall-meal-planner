// Turns a nutrition label's serving size ("1/2 Cup (85g)", "4oz (108g)") into something you can picture on a
// tray: the amount, then a rough hand comparison, the kind MyPlate uses (a fist is about a cup, a palm about
// 3 to 4 ounces of meat, a thumb about a tablespoon). Labels that don't describe one serving, such as
// "1/96 Slice" for a whole sheet pan, fall back to the weight.

const FRACTIONS: Record<string, string> = { '1/4': '¼', '1/3': '⅓', '1/2': '½', '2/3': '⅔', '3/4': '¾' }

interface Amount {
  value: number
  /** How the label wrote it, with fractions like ½. */
  text: string
}

/** "1/2" → ½, "1 1/2" → 1½, "4" → 4; null if it isn't a number. */
function parseAmount(written: string): Amount | null {
  const match = written.match(/^(?:(\d+)\s+)?(\d+)\/(\d+)$|^(\d+(?:\.\d+)?)$/)
  if (!match) return null
  if (match[4] !== undefined) return { value: Number(match[4]), text: match[4] }
  const [whole, top, bottom] = [Number(match[1] ?? 0), Number(match[2]), Number(match[3])]
  if (bottom === 0) return null
  const fraction = FRACTIONS[`${top}/${bottom}`] ?? `${top}/${bottom}`
  return { value: whole + top / bottom, text: `${whole > 0 ? whole : ''}${fraction}` }
}

type Unit = 'cup' | 'oz' | 'tbsp' | 'tsp' | 'piece' | 'slice'

const UNITS: [RegExp, Unit][] = [
  [/^cups?$/, 'cup'],
  [/^(oz|ounces?)$/, 'oz'],
  [/^(tbsp|tablespoons?)$/, 'tbsp'],
  [/^(tsp|teaspoons?)$/, 'tsp'],
  [/^(each|ea|pieces?|pcs?|items?)$/, 'piece'],
  [/^slices?$/, 'slice'],
]

function parseUnit(written: string): Unit | null {
  const word = written.toLowerCase()
  return UNITS.find(([pattern]) => pattern.test(word))?.[1] ?? null
}

const count = (value: number, one: string, many: string) => {
  const rounded = Math.round(value)
  return rounded <= 1 ? one : `${rounded} ${many}`
}

function handComparison(unit: Unit, value: number): string | null {
  switch (unit) {
    case 'cup':
      if (value <= 0.3) return 'a golf ball'
      if (value <= 0.6) return 'a cupped hand'
      if (value <= 0.8) return 'a cupped hand and a half'
      if (value <= 1.2) return 'a fist'
      if (value <= 1.7) return 'a fist and a half'
      return count(value, 'a fist', 'fists')
    case 'oz':
      if (value <= 2) return 'half your palm'
      if (value <= 4.5) return 'your palm'
      if (value <= 6.5) return 'a palm and a half'
      return count(value / 3.5, 'your palm', 'palms')
    case 'tbsp':
      return count(value, 'your thumb', 'thumbs')
    case 'tsp':
      return count(value, 'a fingertip', 'fingertips')
    default:
      return null
  }
}

function amountWithUnit(amount: Amount, unit: Unit): string {
  const plural = amount.value > 1
  const names: Record<Unit, string> = {
    cup: plural ? 'cups' : 'cup',
    oz: 'oz',
    tbsp: 'tbsp',
    tsp: 'tsp',
    piece: plural ? 'pieces' : 'piece',
    slice: plural ? 'slices' : 'slice',
  }
  return `${amount.text} ${names[unit]}`
}

/** The label's amount and unit ("1/2 Cup (85g)" → ½ cup), or null when it doesn't say one. */
function parseServing(servingSize: string): { amount: Amount; unit: Unit } | null {
  const label = servingSize.replace(/\(.*?\)/g, '').trim()
  // The amount and the unit may be written together ("4oz") or apart ("1/2 Cup"); "Each" has no amount.
  const parts = label.match(/^(\d+(?:\s+\d+\/\d+|\/\d+|\.\d+)?)?\s*([a-z]+)\.?$/i)
  const unit = parts ? parseUnit(parts[2]) : null
  if (!parts || !unit) return null
  const amount = parts[1] === undefined ? { value: 1, text: '1' } : parseAmount(parts[1].trim())
  if (!amount || amount.value <= 0) return null
  return { amount, unit }
}

/**
 * Whether one serving is a garnish-sized amount rather than a vegetable side: ¼ cup or less, a spoonful, or an
 * ounce or less ("1/4 Cup (24g)" of Sautéed Mushrooms, "Ounce (28g)" of Arugula). "1/2 Cup" and "1 Cup" aren't.
 */
export function isSmallServing(servingSize: string): boolean {
  const serving = parseServing(servingSize)
  if (!serving) return false
  const { amount, unit } = serving
  if (unit === 'tbsp' || unit === 'tsp') return true
  if (unit === 'cup') return amount.value <= 0.25
  if (unit === 'oz') return amount.value <= 1
  return false
}

/**
 * One serving, said so it can be pictured: "½ cup · about a cupped hand", "4 oz · about your palm",
 * "1 piece", or "about 31 g" when the label's amount isn't one serving. Null when the label says nothing usable.
 */
export function servingGuide(servingSize: string): string | null {
  const grams = servingSize.match(/\((\d+(?:\.\d+)?)\s*g\)/i)?.[1]
  const byWeight = grams ? `about ${Math.round(Number(grams))} g` : null
  const serving = parseServing(servingSize)
  if (!serving) return byWeight
  const { amount, unit } = serving

  if (unit === 'piece' || unit === 'slice') {
    // "1/96 Slice" is a share of a whole pan, not something you can count out on a tray.
    if (!Number.isInteger(amount.value) && amount.value < 0.25) return byWeight
    return amountWithUnit(amount, unit)
  }
  const comparison = handComparison(unit, amount.value)
  return comparison ? `${amountWithUnit(amount, unit)} · about ${comparison}` : amountWithUnit(amount, unit)
}
