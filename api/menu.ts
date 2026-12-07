// The hosted version of /api/menu (a serverless function on Vercel).
// Files this function loads import each other with `.js` endings: Vercel compiles each file to .js and runs it
// without a bundler, so a `.ts` import would point at a file that isn't there.

import { handleMenuRequest } from '../server/menuHandler.js'
import { ratingStoreFromEnvironment } from '../server/ratingStore.js'

// The menu's dishes are remembered in the ratings database, so only real dishes can be rated.
const ratingStore = ratingStoreFromEnvironment(process.env)

export function GET(request: Request): Promise<Response> {
  return handleMenuRequest(new URL(request.url), { ratingStore })
}
