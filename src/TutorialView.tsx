import type { ReactNode } from 'react'
import type { Tab } from './tabs.ts'
import { TABS } from './tabs.ts'
import { TUTORIAL_SECTIONS, type TutorialSectionId } from './tutorialSections.ts'

interface TutorialViewProps {
  onOpenTab: (tab: Tab) => void
  onBack: () => void
}

/** A label drawn like the button it names, so the reader can spot it on screen. */
function Key({ children }: { children: ReactNode }) {
  return <span className="tutorial-key">{children}</span>
}

const BODIES: Record<TutorialSectionId, ReactNode> = {
  start: (
    <>
      <p>
        This app shows what's on today at ISR, Ikenberry, PAR, and LAR, marks which dishes fit your diet, and builds a
        balanced plate from them. Everything starts from the bar at the top:
      </p>
      <ul className="tutorial-list">
        <li>
          <Key>Hall</Key> picks the dining hall whose menu you see.
        </li>
        <li>
          <Key>Diet</Key> picks what you eat (Halal, Vegetarian, Vegan, Jain, Kosher…). Every dish is checked against
          it. In <Key>⚙️</Key> Settings, your diet opens to show exactly what it checks: turn on allergies like{' '}
          <Key>Gluten</Key> or <Key>Milk &amp; dairy</Key>, or change the diet itself (say, add low salt) and save your
          version; <Key>↺ Back to the default</Key> undoes that. <Key>Build your own</Key> starts from nothing.
        </li>
        <li>
          <Key>☀️</Key> / <Key>🌙</Key> switches between light and dark, and <Key>⚙️</Key> opens Settings.
        </li>
        <li>
          The four tabs underneath, <Key>🍽️ Plan</Key> <Key>📅 Ahead</Key> <Key>📈 Log</Key> <Key>🎯 Goals</Key>, are
          explained one by one below.
        </li>
      </ul>
    </>
  ),
  menu: (
    <>
      <p>
        Plan opens on your next meal: breakfast until 9 am, lunch until noon, dinner until 7 pm, then tomorrow's
        breakfast. Use <Key>Day</Key> and <Key>Meal</Key> to look at another one. The first load of a meal can take
        10–20 seconds while every dish's ingredients are checked.
      </p>
      <p>
        Under <strong>Full menu</strong>, dishes are grouped by station. Tap a station to open it. Each dish has a
        badge:
      </p>
      <ul className="tutorial-list">
        <li>
          <span className="badge badge-ok">✓ OK</span> fits your diet.
        </li>
        <li>
          <span className="badge badge-check">? Check</span> might not: the labels and ingredients disagree or aren't
          clear. The reason is written under the dish; tap <Key>Ingredients</Key> or ask the dining staff.
        </li>
        <li>
          <span className="badge badge-avoid">✕ Avoid</span> doesn't fit. These are hidden; tick{' '}
          <Key>Show dishes to avoid</Key> to see them.
        </li>
      </ul>
      <p>
        Each dish also shows its calories and protein per serving, and its star rating once people have rated it
        (for example "4★ you · 3.8★ from 5 people"). In each station, dishes rated well by many people come first,
        after your favorites. A <Key>🛠 Build your own</Key> station is a bar where you put a
        dish together yourself; its parts are listed as Base, Protein, Toppings, and Sauces.
      </p>
    </>
  ),
  plate: (
    <>
      <p>There are two ways to put a meal together, and both are drawn as a MyPlate circle: grains, protein, vegetables, and fruit.</p>
      <h3 className="tutorial-subheading">Let the app suggest a plate</h3>
      <ol className="tutorial-list">
        <li>
          Tap <Key>Build my plate</Key>.
        </li>
        <li>
          Pick the main dish you want most, or <Key>🎲 Surprise me</Key> to let the app choose everything.
        </li>
        <li>
          The rest of the plate is filled in from dishes that fit your diet. Tap a section of the circle to see which
          station serves each dish and to swap it for another.
        </li>
        <li>
          <Key>Try another</Key> keeps your main and picks new sides; <Key>Change main</Key> goes back to step 2.
        </li>
      </ol>
      <p>
        Each plate has one main. When the main already holds the grain, like pizza, pasta, or a sandwich, the Grains
        section says "In your main". The plate aims for a protein target, shown under it: 30 g per meal at first, or
        your own once you set up Goals. If the main falls short, a protein side such as eggs, tofu, or salad-bar chicken
        is added. It counts what you've already logged today.
      </p>
      <h3 className="tutorial-subheading">Or pick the dishes yourself</h3>
      <p>
        Tap <Key>＋</Key> next to any dish in the full menu. It goes into <strong>🍴 My meal</strong> at the top of Plan,
        and the ＋ turns into a red <Key>✕</Key> that takes it out again. Turn on <Key>Show calories and macros</Key>{' '}
        there if you want the totals.
      </p>
      <h3 className="tutorial-subheading">Then log it</h3>
      <p>
        Once you've eaten, tap <Key>🍽️ I ate this plate</Key> (or <Key>🍽️ I ate this</Key> under My meal). It's saved
        to the Log tab, with <Key>Undo</Key> in case you tapped by mistake. Plates you rated 4★ or more come back under{' '}
        <strong>↻ Have it again</strong> when every dish is served at the meal you're looking at.
      </p>
    </>
  ),
  favorites: (
    <>
      <p>
        Tap <Key>☆</Key> next to a dish to make it a favorite <Key>★</Key>. Favorites are listed first in their station,
        in the swap lists, and when you pick a main.
      </p>
      <p>
        At the top of Plan, <strong>★ Your favorites today</strong> checks every hall for meals that haven't ended yet
        and lists where your favorites are served. Tap a button like <Key>PAR · Dinner</Key> to open that menu. The card
        hides itself when none of your favorites are on. When one is, the card slides out from the side instead, once each
        time you open the app, and goes back to the top when you close it. Tap <Key>Stop these pop-ups</Key> there, or use
        ⚙️ Settings, to keep it at the top.
      </p>
    </>
  ),
  ahead: (
    <p>
      Pick today or one of the next two days, and a meal. Every hall gets a card with how many dishes fit your diet,
      whether there's halal meat, which favorites are served, and the best plate you could make there with its protein.
      The hall that suits you best is marked <Key>⭐ Best pick</Key>. Tap <Key>Open full menu →</Key> to go to that
      hall's menu on Plan.
    </p>
  ),
  log: (
    <>
      <p>
        On Sundays, a <Key>🎁 Your week on a plate</Key> button at the top plays a few slides about that Monday to
        Sunday: meals, halls, protein, calories, and new dishes you loved. Tap the right side for the next slide and
        the left to go back. In <Key>⚙️</Key> Settings you can see the latest week's recap any day, or turn it off.
      </p>
      <p>
        Every plate you logged, newest first. Tap the stars under a dish to rate it from 1 to 5. Your rating stays on
        your phone, and everyone's average shows next to the dish on Plan, without names. <Key>Delete</Key> removes a
        plate after you confirm.
      </p>
      <p>
        Once you've logged meals on 2 different days, <Key>Show charts</Key> draws your daily calories, protein, carbs,
        and fiber for the last 7 or 30 days, with your targets as lines.
      </p>
      <p>
        At the bottom, <strong>Dishes you've rated</strong> lists every dish you've given stars, your highest first.
        Type part of a name in <Key>🔍 Search your rated dishes</Key> to find one, and tap <Key>✕</Key> to see them
        all again.
      </p>
    </>
  ),
  goals: (
    <p>
      With <Key>Work them out for me</Key>, enter your height, weight, age, sex, activity level, and whether you want
      to lose weight, maintain, or build muscle, and the app works out your daily calories and protein. If you already
      know your numbers, pick <Key>I know my numbers</Key> and type them in; calories can be left empty if you only
      track protein. Then tap <Key>Save goals</Key>: Build my plate aims for them and the Log charts show them. These
      are general estimates, not medical advice.{' '}
      <Key>Clear goals</Key> goes back to the default of 30 g of protein per plate.
    </p>
  ),
  data: (
    <p>
      There's no account. Your diet and diet plans, favorites, meal log, ratings, and goals are saved only in this
      browser on this device, so another phone, a private tab, or the app added to your home screen starts fresh. Your
      star ratings are also added to everyone's averages without your name. To erase what's saved here (all but your
      diet and allergies), open <Key>⚙️</Key> Settings and use <Key>Clear my data…</Key>.
    </p>
  ),
}

/** Opened from Settings: one scrolling page explaining the top bar and every tab, read top to bottom. */
export default function TutorialView({ onOpenTab, onBack }: TutorialViewProps) {
  return (
    <>
      <div className="settings-header">
        <h1>How to use the app</h1>
        <button type="button" className="small-button" onClick={onBack}>
          ← Back
        </button>
      </div>
      <p className="subtitle">A two-minute read, top to bottom.</p>

      {TUTORIAL_SECTIONS.map((section) => (
        <section key={section.id} className="tutorial-section" aria-labelledby={`tutorial-${section.id}-title`}>
          <h2 id={`tutorial-${section.id}-title`} className="section-title">
            {section.title}
          </h2>
          {BODIES[section.id]}
          {'tab' in section && (
            <button type="button" className="small-button tutorial-open" onClick={() => onOpenTab(section.tab)}>
              Open {TABS.find((tab) => tab.id === section.tab)?.label} →
            </button>
          )}
        </section>
      ))}

      <button type="button" className="choice-button stacked-button" onClick={onBack}>
        ← Back to Settings
      </button>
    </>
  )
}
