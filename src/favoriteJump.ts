// A tap on a favorite's hall and meal switches the whole menu on Plan, which can surprise someone who was reading
// another hall's menu, so Plan offers a way back until they move on.

import { findHall, type HallId } from '../shared/menuTypes.ts'
import { shortDayLabel } from './dateLabels.ts'
import type { MealChoice } from './mealSchedule.ts'

/** A hall and meal on the Plan tab. */
export interface PlanPlace {
  hall: HallId
  choice: MealChoice
}

/** Where Plan was before a favorite's button was tapped, and where that tap took it. */
export interface FavoriteJump {
  from: PlanPlace
  to: PlanPlace
}

function samePlace(a: PlanPlace, b: PlanPlace): boolean {
  return a.hall === b.hall && a.choice.date === b.choice.date && a.choice.meal === b.choice.meal
}

/** The jump to remember for a tap, or none when the tap opened the place already on screen. */
export function jumpFor(from: PlanPlace, to: PlanPlace): FavoriteJump | null {
  return samePlace(from, to) ? null : { from, to }
}

/** Where "← Back" goes: only while Plan still shows the place the favorite opened. */
export function backPlaceFor(jump: FavoriteJump | null, now: PlanPlace): PlanPlace | null {
  return jump !== null && samePlace(jump.to, now) ? jump.from : null
}

/** "PAR Dinner", with the day when it isn't the day on screen: "PAR Dinner, Sun 15". */
export function backLabel(back: PlanPlace, now: PlanPlace): string {
  const name = `${findHall(back.hall)?.shortName ?? back.hall} ${back.choice.meal}`
  return back.choice.date === now.choice.date ? name : `${name}, ${shortDayLabel(back.choice.date)}`
}
