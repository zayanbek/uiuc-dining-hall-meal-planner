import { useState } from 'react'
import { ratedDishes, searchRatedDishes, type MyRatings } from '../ratings.ts'

interface RatedDishesListProps {
  myRatings: MyRatings
}

/** At the bottom of the Log tab: every dish the viewer has rated, with their stars, and a search to narrow it. */
export default function RatedDishesList({ myRatings }: RatedDishesListProps) {
  // Starts empty each time the Log tab opens.
  const [search, setSearch] = useState('')
  const dishes = ratedDishes(myRatings)
  if (dishes.length === 0) return null
  const shown = searchRatedDishes(dishes, search)
  const count = shown.length === dishes.length ? `${dishes.length}` : `${shown.length} of ${dishes.length}`

  return (
    <section aria-labelledby="rated-dishes-title">
      <h2 id="rated-dishes-title" className="section-title section-heading">
        Dishes you've rated ({count})
      </h2>
      <p className="plate-hint">Your highest first. Change a rating with the stars under a logged plate.</p>
      <div className="search-box">
        <span className="search-box-icon" aria-hidden="true">
          🔍
        </span>
        <input
          type="search"
          className="search-box-input"
          placeholder="Search your rated dishes"
          aria-label="Search your rated dishes"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        {search && (
          <button type="button" className="search-box-clear" aria-label="Clear search" onClick={() => setSearch('')}>
            ✕
          </button>
        )}
      </div>
      {shown.length === 0 ? (
        <p className="plate-hint" role="status">
          No rated dishes match "{search.trim()}".
        </p>
      ) : (
        <ul className="rated-dish-list">
          {shown.map((dish) => (
            <li key={dish.name} className="rated-dish-row">
              <span className="rated-dish-row-name">{dish.name}</span>
              <span className="dish-rating rated-dish-row-stars">{dish.myStars}★</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
