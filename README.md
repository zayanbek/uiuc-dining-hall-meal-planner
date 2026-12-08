# Dining Hall Meal Planner

A web app for UIUC's residence dining halls (ISR, Ikenberry, PAR, and LAR). It shows the current menu, marks each
dish **OK**, **Check**, or **Avoid** for the diet you pick, builds a balanced MyPlate-style plate, and keeps a meal
log with daily nutrient charts.

<p align="center">
  <img src="docs/build-my-plate.png" alt="Build my plate on an iPhone: a MyPlate-style circle filled with fruit, grains, vegetables, and protein from ISR's dinner menu, with calories and protein totals" width="320">
</p>

- **Diets:** Halal (the default: halal meat or vegetarian, no pork, gelatin, or alcohol), Halal + Vegetarian,
  Vegetarian, Vegan, Jain, Kosher, or no restrictions, plus optional no-gluten and no-milk settings.
- **Plan tab:** the next meal at the chosen hall, favorites, and "Build my plate" with swappable items and an
  "I ate this plate" button.
- **Ahead tab:** compare all four halls for a meal today or in the next two days, with each hall's best plate and a best pick.
- **Log tab:** daily calories, protein, carbs, and fiber for the last 7 or 30 days, and the list of logged plates,
  where each dish you ate can be rated 1–5 stars. Everyone's average shows next to the dish on the Plan tab.
- **Goals tab:** personal daily calorie and protein targets from height, weight, age, activity, and goal.

Settings, favorites, the meal log, and goals are saved only in the browser on your device. Dish ratings are also
shared: each phone gets a random ID (no accounts) and one rating per dish, kept in an Upstash Redis database.

Menus, labels, nutrition, and ingredients come from [EatSmart](https://eatsmart.housing.illinois.edu/NetNutrition/46),
University Housing's menu site.

## Run it

Needs [Node.js](https://nodejs.org/) 24 or newer.

```bash
npm install
npm run dev
```

Then open http://localhost:5173.

## Live site

The app is hosted on Vercel at https://isr-meal-planner.vercel.app. Pushing to GitHub does not update it; deploy
from this folder with the [Vercel CLI](https://vercel.com/docs/cli):

```bash
npm install --global vercel
vercel login
vercel link --project isr-meal-planner
vercel deploy --prod
```

`vercel login` and `vercel link` are needed once per computer.

Ratings need an Upstash Redis database connected to the Vercel project (Vercel dashboard → the project → Storage →
Upstash for Redis). Connecting it adds `KV_REST_API_URL` and `KV_REST_API_TOKEN` to the project's environment; redeploy
afterwards. Without them, `/api/ratings` answers that ratings aren't set up. During `npm run dev`, ratings are kept in
memory instead and reset when the dev server restarts.

`vercel.json` adds security headers to every page on the live site (not during `npm run dev`). Its content security
policy only runs scripts from the site itself plus the one inline script in `index.html`, which it names by SHA-256
hash. If that inline script changes, `npm test` fails until the hash in `vercel.json` is updated to the one the test
expects.

## Test, lint, and build

```bash
npm test
npm run lint
npm run build
```

`npm run test:e2e` walks through a first-time classmate's three tasks (pick a diet, build and log a plate, see it on
Log, type your own targets on Goals) in a hidden browser at iPhone size, using the saved sample menu in
`e2e/fixtures` instead of the live dining site. It starts its own dev server. The first time on a new computer,
download its browser once with `npx playwright install chromium`.

## How it fits together

- `server/` — reads EatSmart (`eatSmartClient.ts`, `parseEatSmart.ts`) and builds one meal's dishes for a hall
  (`diningMenu.ts`), cached for 30 minutes. `fixtures/` holds saved EatSmart responses for the tests.
- `api/menu.ts` and `api/ratings.ts` — the `/api/menu` and `/api/ratings` endpoints when hosted; during `npm run dev`,
  `vite.config.ts` serves the same endpoints. `server/ratingStore.ts` keeps ratings in Upstash (or memory).
- `shared/` — data types and the diet rules (`dietCheck.ts`), used by both the server and the page. Diets are applied
  on the page, so switching diets is instant.
- `src/` — the page (React + TypeScript): `App.tsx` and the top bar, `plate/` (food groups and plate suggestions),
  `ahead/` (comparing halls), `log/` (meal log charts), `goals/` (personal targets), and `mealSchedule.ts` (which meal to show from the time).
- `public/manifest.webmanifest` and the tags in `index.html` — let the app be added to a phone's home screen and open
  full-screen. The icons `public/apple-touch-icon.png` (180 px), `icon-192.png`, and `icon-512.png` are drawn from
  `design/app-icon.svg`; to redraw one, open that SVG in a browser at the size needed and save a screenshot, e.g.
  `msedge --headless --hide-scrollbars --window-size=180,180 --screenshot=apple-touch-icon.png page.html` with a page
  that shows the SVG at 180 × 180.
