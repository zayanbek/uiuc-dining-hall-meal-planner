import type { MealMenu, MenuItem, Verdict } from '../shared/menuTypes.ts'
import type { RatingSummaries } from '../shared/ratingTypes.ts'
import FavoriteButton from './FavoriteButton.tsx'
import MyMealButton from './plate/MyMealButton.tsx'
import { buildYourOwnInfo, isBarHeader, partRole, ROLE_LABEL, ROLE_ORDER } from './plate/buildYourOwn.ts'
import { sortStationDishes } from './menuOrder.ts'
import { ratingLabel, type MyRatings } from './ratings.ts'

const VERDICT_BADGE: Record<Verdict, string> = { ok: '✓ OK', check: '? Check', avoid: '✕ Avoid' }

interface MenuViewProps {
  menu: MealMenu
  showAvoided: boolean
  onToggleAvoided: (show: boolean) => void
  favorites: Set<string>
  onToggleFavorite: (dishName: string) => void
  myMealNames: Set<string>
  onToggleMyMeal: (item: MenuItem) => void
  myRatings: MyRatings
  ratingSummaries: RatingSummaries
}

/** Every station's dishes for one meal, with dishes to avoid hidden unless asked for. */
export default function MenuView({
  menu,
  showAvoided,
  onToggleAvoided,
  favorites,
  onToggleFavorite,
  myMealNames,
  onToggleMyMeal,
  myRatings,
  ratingSummaries,
}: MenuViewProps) {
  // Bar header dishes ("Bi Bim Bap Bar") only name a bar, so they are not counted or listed as dishes.
  const allItems = menu.stations.flatMap((station) => station.items).filter((item) => !isBarHeader(item))
  const count = (verdict: Verdict) => allItems.filter((item) => item.verdict === verdict).length
  const avoidCount = count('avoid')

  return (
    <>
      <h2 className="section-title section-heading">Full menu</h2>
      <p className="summary">
        <strong>{count('ok')}</strong> dishes you can eat · <strong>{count('check')}</strong> to check ·{' '}
        <strong>{avoidCount}</strong> {showAvoided ? 'to avoid' : 'hidden'}
      </p>
      <p className="plate-hint">Tap a station to open or close its dishes.</p>
      {favorites.size === 0 && <p className="plate-hint">Tap ☆ next to a dish to save it as a favorite.</p>}
      {myMealNames.size === 0 && (
        <p className="plate-hint">Tap ＋ next to dishes to build your own meal instead of a suggested plate.</p>
      )}
      {avoidCount > 0 && (
        <label className="toggle">
          <input type="checkbox" checked={showAvoided} onChange={(event) => onToggleAvoided(event.target.checked)} />
          Show {avoidCount} dishes to avoid
        </label>
      )}
      {menu.stations.map((station) => {
        const buildYourOwn = buildYourOwnInfo(station)
        const shown = station.items.filter((item) => !isBarHeader(item) && (showAvoided || item.verdict !== 'avoid'))
        // A build-your-own bar keeps its parts in the menu's order; other stations list the best rated first.
        const items = sortStationDishes(shown, favorites, ratingSummaries, !buildYourOwn)
        if (items.length === 0) return null
        const dishRow = (item: MenuItem) => (
          <DishRow
            key={item.name}
            item={item}
            isFavorite={favorites.has(item.name)}
            onToggleFavorite={() => onToggleFavorite(item.name)}
            inMyMeal={myMealNames.has(item.name)}
            onToggleMyMeal={() => onToggleMyMeal(item)}
            rating={ratingLabel(myRatings[item.name], ratingSummaries[item.name])}
          />
        )
        const favoritesHere = items.filter((item) => favorites.has(item.name))
        // Stations start closed so the ones at the bottom are reachable without scrolling past every dish.
        // The closed header still shows what a station is building and any favorites it is serving.
        return (
          <details key={station.stationName} className="station">
            <summary>
              <h3>
                {station.stationName}
                {buildYourOwn && (
                  // Spoken as "ISR, Build your own: Tacos"; the badge's emoji isn't read, and hidden punctuation
                  // keeps the three parts from running together.
                  <span className="byo-heading">
                    <span className="visually-hidden">, </span>
                    <span className="byo-badge">
                      <span aria-hidden="true">🛠 </span>Build your own
                    </span>
                    <span className="visually-hidden">: </span>
                    <span className="byo-name">{buildYourOwn.comboName}</span>
                  </span>
                )}
                {favoritesHere.length > 0 && (
                  <span className="station-favorites">
                    <span className="visually-hidden">, favorites: </span>
                    <span aria-hidden="true">★ </span>
                    {favoritesHere.map((item) => item.name).join(' · ')}
                  </span>
                )}
              </h3>
            </summary>
            {buildYourOwn ? (
              // Parts are grouped by what they are for, so it is clear how they go together.
              ROLE_ORDER.map((role) => {
                const parts = items.filter((item) => partRole(item) === role)
                if (parts.length === 0) return null
                return (
                  <div key={role}>
                    <h4 className="byo-role">{ROLE_LABEL[role]}</h4>
                    <ul>{parts.map(dishRow)}</ul>
                  </div>
                )
              })
            ) : (
              <ul>{items.map(dishRow)}</ul>
            )}
          </details>
        )
      })}
    </>
  )
}

interface DishRowProps {
  item: MenuItem
  isFavorite: boolean
  onToggleFavorite: () => void
  inMyMeal: boolean
  onToggleMyMeal: () => void
  /** "4★ you · 3.8★ from 5 people", or null if nobody has rated it. */
  rating: string | null
}

function DishRow({ item, isFavorite, onToggleFavorite, inMyMeal, onToggleMyMeal, rating }: DishRowProps) {
  const { nutrition } = item
  return (
    <li className={`dish dish-${item.verdict}`}>
      <div className="dish-top">
        <span className={`badge badge-${item.verdict}`}>{VERDICT_BADGE[item.verdict]}</span>
        <span className="dish-name">{item.name}</span>
        <FavoriteButton dishName={item.name} isFavorite={isFavorite} onToggle={onToggleFavorite} />
        {/* The diet still applies when building your own, so dishes to avoid cannot be added. */}
        {item.verdict !== 'avoid' && (
          <MyMealButton dishName={item.name} inMyMeal={inMyMeal} onToggle={onToggleMyMeal} />
        )}
      </div>
      <p className="dish-detail">
        {item.reasons.join(' · ')}
        {nutrition?.calories != null && (
          <>
            {' '}
            · {nutrition.calories} cal · {nutrition.proteinGrams ?? '?'} g protein
            {nutrition.servingSize && ` per ${nutrition.servingSize}`}
          </>
        )}
      </p>
      {rating && <p className="dish-rating">{rating}</p>}
      {item.ingredients && (
        <details>
          <summary>Ingredients</summary>
          <p className="ingredients">{item.ingredients}</p>
        </details>
      )}
    </li>
  )
}
