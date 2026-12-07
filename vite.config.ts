import type { ServerResponse } from 'node:http'
import react from '@vitejs/plugin-react'
import { defineConfig, type Connect, type Plugin } from 'vite'

/** A Node request as a web Request, the kind the hosted functions receive. */
async function toWebRequest(request: Connect.IncomingMessage): Promise<Request> {
  const method = request.method ?? 'GET'
  const chunks: Buffer[] = []
  if (method !== 'GET' && method !== 'HEAD') {
    for await (const chunk of request) chunks.push(chunk as Buffer)
  }
  return new Request(new URL(request.originalUrl ?? request.url ?? '', 'http://localhost'), {
    method,
    headers: { 'Content-Type': request.headers['content-type'] ?? 'application/json' },
    body: chunks.length > 0 ? Buffer.concat(chunks) : undefined,
  })
}

async function sendWebResponse(answer: Response, response: ServerResponse): Promise<void> {
  response.statusCode = answer.status
  answer.headers.forEach((value, key) => response.setHeader(key, value))
  response.end(await answer.text())
}

/**
 * Serves /api/menu and /api/ratings during `npm run dev`, using the same code as the hosted functions.
 * Ratings are kept in memory here, so they reset when the dev server restarts.
 */
function apiDuringDev(): Plugin {
  return {
    name: 'api-during-dev',
    configureServer(server) {
      // One store for both, so dishes on a menu loaded here can be rated here.
      let ratingStore: unknown = null
      async function devRatingStore(): Promise<unknown> {
        if (!ratingStore) {
          const { memoryRatingStore } = await server.ssrLoadModule('/server/ratingStore.ts')
          ratingStore = memoryRatingStore()
        }
        return ratingStore
      }
      server.middlewares.use('/api/menu', async (request, response) => {
        const { handleMenuRequest } = await server.ssrLoadModule('/server/menuHandler.ts')
        const url = new URL(request.originalUrl ?? '', 'http://localhost')
        await sendWebResponse(await handleMenuRequest(url, { ratingStore: await devRatingStore() }), response)
      })
      server.middlewares.use('/api/ratings', async (request, response) => {
        const { handleRatingsRequest } = await server.ssrLoadModule('/server/ratingsHandler.ts')
        try {
          const answer = await handleRatingsRequest(await toWebRequest(request), await devRatingStore())
          await sendWebResponse(answer, response)
        } catch (error) {
          // The page cancelled the request before it was read; there is no one left to answer.
          if (!request.destroyed) throw error
        }
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), apiDuringDev()],
})
