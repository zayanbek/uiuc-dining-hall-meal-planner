// The hosted version of /api/ratings (a serverless function on Vercel). See api/menu.ts for why imports end in .js.

import { handleRatingsRequest } from '../server/ratingsHandler.js'
import { ratingStoreFromEnvironment } from '../server/ratingStore.js'

const store = ratingStoreFromEnvironment(process.env)

export function GET(request: Request): Promise<Response> {
  return handleRatingsRequest(request, store)
}

export function POST(request: Request): Promise<Response> {
  return handleRatingsRequest(request, store)
}
