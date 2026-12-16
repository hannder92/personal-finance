import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import vm from 'node:vm'
import { describe, expect, it, vi } from 'vitest'

interface MockCache {
  addAll: ReturnType<typeof vi.fn>
  put: ReturnType<typeof vi.fn>
  match: ReturnType<typeof vi.fn>
}

interface SwHarness {
  listeners: Record<string, (event: unknown) => void>
  cachesStore: Map<string, Map<string, Response>>
  skipWaiting: ReturnType<typeof vi.fn>
  claim: ReturnType<typeof vi.fn>
  fetchMock: ReturnType<typeof vi.fn>
}

function loadServiceWorker(): SwHarness {
  const source = readFileSync(resolve(process.cwd(), 'public/sw.js'), 'utf8')
  const listeners: Record<string, (event: unknown) => void> = {}
  const cachesStore = new Map<string, Map<string, Response>>()
  const skipWaiting = vi.fn()
  const claim = vi.fn().mockResolvedValue(undefined)
  const fetchMock = vi.fn()

  function getOrCreateCache(name: string): Map<string, Response> {
    let entries = cachesStore.get(name)
    if (!entries) {
      entries = new Map()
      cachesStore.set(name, entries)
    }
    return entries
  }

  function cacheKey(req: Request | string): string {
    return typeof req === 'string' ? req : new URL(req.url).pathname
  }

  const cachesApi = {
    open: vi.fn(async (name: string): Promise<MockCache> => {
      const entries = getOrCreateCache(name)
      return {
        addAll: vi.fn(async (urls: string[]) => {
          for (const u of urls) {
            entries.set(
              u,
              new Response(`cached:${u}`, { headers: { 'content-type': 'text/html' } })
            )
          }
        }),
        put: vi.fn(async (req: Request | string, res: Response) => {
          entries.set(cacheKey(req), res)
        }),
        match: vi.fn(async (req: Request | string) => entries.get(cacheKey(req))),
      }
    }),
    keys: vi.fn(async () => Array.from(cachesStore.keys())),
    delete: vi.fn(async (name: string) => cachesStore.delete(name)),
    match: vi.fn(async (req: Request | string) => {
      const key = cacheKey(req)
      for (const entries of cachesStore.values()) {
        if (entries.has(key)) return entries.get(key)
      }
      return undefined
    }),
  }

  const selfObj = {
    location: { origin: 'https://misfinanzas.test' },
    skipWaiting,
    clients: { claim },
    addEventListener: (type: string, fn: (event: unknown) => void) => {
      listeners[type] = fn
    },
  }

  const context = vm.createContext({
    self: selfObj,
    caches: cachesApi,
    fetch: fetchMock,
    URL,
    Response,
    Promise,
  })
  vm.runInContext(source, context)

  return { listeners, cachesStore, skipWaiting, claim, fetchMock }
}

describe('public/sw.js', () => {
  it('precaches the app shell on install without calling skipWaiting()', async () => {
    const sw = loadServiceWorker()
    let pending: Promise<unknown> | undefined
    sw.listeners.install!({ waitUntil: (p: Promise<unknown>) => (pending = p) })
    await pending

    expect(sw.skipWaiting).not.toHaveBeenCalled()
    expect(sw.cachesStore.get('shell-dev')?.has('/')).toBe(true)
    expect(sw.cachesStore.get('shell-dev')?.has('/manifest.webmanifest')).toBe(true)
  })

  it('deletes stale caches on activate while preserving current shell and assets caches', async () => {
    const sw = loadServiceWorker()
    sw.cachesStore.set('shell-old', new Map())
    sw.cachesStore.set('assets-old', new Map())
    sw.cachesStore.set('shell-dev', new Map())
    sw.cachesStore.set('assets-dev', new Map())

    let pending: Promise<unknown> | undefined
    sw.listeners.activate!({ waitUntil: (p: Promise<unknown>) => (pending = p) })
    await pending

    expect(Array.from(sw.cachesStore.keys()).sort()).toEqual(['assets-dev', 'shell-dev'])
    expect(sw.claim).toHaveBeenCalledOnce()
  })

  it('caches HTML navigations under "/" but never overwrites "/" with non-HTML files', async () => {
    const sw = loadServiceWorker()
    const htmlRes = new Response('<html>SPA</html>', {
      status: 200,
      headers: { 'content-type': 'text/html; charset=utf-8' },
    })
    sw.fetchMock.mockResolvedValueOnce(htmlRes)

    let responded: Promise<Response> | undefined
    sw.listeners.fetch!({
      request: { method: 'GET', mode: 'navigate', url: 'https://misfinanzas.test/debts' },
      respondWith: (p: Promise<Response>) => (responded = p),
    })
    expect(await (await responded)!.text()).toBe('<html>SPA</html>')
    await new Promise((r) => setTimeout(r, 0))
    expect(await sw.cachesStore.get('shell-dev')?.get('/')?.clone().text()).toBe('<html>SPA</html>')

    // Direct navigation to /robots.txt must NOT overwrite the cached SPA document at '/'.
    const txtRes = new Response('User-agent: *\nAllow: /', {
      status: 200,
      headers: { 'content-type': 'text/plain' },
    })
    sw.fetchMock.mockResolvedValueOnce(txtRes)
    sw.listeners.fetch!({
      request: { method: 'GET', mode: 'navigate', url: 'https://misfinanzas.test/robots.txt' },
      respondWith: (p: Promise<Response>) => (responded = p),
    })
    expect(await (await responded)!.text()).toContain('User-agent')
    await new Promise((r) => setTimeout(r, 0))
    expect(await sw.cachesStore.get('shell-dev')?.get('/')?.clone().text()).toBe('<html>SPA</html>')
  })

  it('serves the cached shell when a navigation fails offline', async () => {
    const sw = loadServiceWorker()
    sw.cachesStore.set(
      'shell-dev',
      new Map([['/', new Response('<html>OFFLINE</html>', { status: 200 })]])
    )
    sw.fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))

    let responded: Promise<Response> | undefined
    sw.listeners.fetch!({
      request: { method: 'GET', mode: 'navigate', url: 'https://misfinanzas.test/goals' },
      respondWith: (p: Promise<Response>) => (responded = p),
    })
    expect(await (await responded)!.text()).toBe('<html>OFFLINE</html>')
  })
})
