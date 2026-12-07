// Checks the security headers in vercel.json. The content security policy only lets the page run the inline
// script in index.html (the one that picks light or dark colors) if it lists that script's SHA-256 hash, so
// editing the script without updating the hash would silently stop it on the live site.

import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const read = (file: string) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')

interface VercelConfig {
  headers: { source: string; headers: { key: string; value: string }[] }[]
}

function headersForEveryPage(): Record<string, string> {
  const config = JSON.parse(read('vercel.json')) as VercelConfig
  const everyPage = config.headers.find((rule) => rule.source === '/(.*)')
  return Object.fromEntries((everyPage?.headers ?? []).map(({ key, value }) => [key, value]))
}

describe('security headers', () => {
  it("allow index.html's inline script, and only that one", () => {
    const inlineScripts = [...read('index.html').matchAll(/<script>([\s\S]*?)<\/script>/g)].map((match) => match[1])
    const policy = headersForEveryPage()['Content-Security-Policy']
    const allowedHashes = policy.match(/'sha256-[^']+'/g) ?? []
    expect(allowedHashes).toEqual(
      inlineScripts.map((script) => `'sha256-${createHash('sha256').update(script).digest('base64')}'`),
    )
  })

  it("stop other sites from framing the app, and keep scripts and data to the app's own site", () => {
    const headers = headersForEveryPage()
    expect(headers['X-Frame-Options']).toBe('DENY')
    expect(headers['X-Content-Type-Options']).toBe('nosniff')
    expect(headers['Content-Security-Policy']).toContain("frame-ancestors 'none'")
    expect(headers['Content-Security-Policy']).toContain("connect-src 'self'")
    expect(headers['Content-Security-Policy']).not.toContain('unsafe-inline')
  })
})
