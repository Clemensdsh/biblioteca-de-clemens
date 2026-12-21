import { BrowserOfficeClient, type FetchFn } from './engine/browser/client'
import { resolveOfficium1960BundleBaseUrl } from './engineConfig'
import { ManifestLoadError } from './runtime/errors'
import type { FetchLike } from './runtime/types'

export interface CreateOfficium1960ClientOptions {
  baseUrl?: string
  basePath?: string
  fetch?: FetchLike
}

function wrapFetch(fetchImpl: FetchLike): FetchFn {
  return async (url: string) => {
    let response: Response
    try {
      response = await fetchImpl(url, { headers: { Accept: 'application/json' } })
    }
    catch (cause) {
      throw new ManifestLoadError(`Network error loading ${url}`, { path: url, cause })
    }
    if (!response.ok)
      throw new ManifestLoadError(`HTTP ${response.status} loading ${url}`, { path: url, status: response.status })
    return {
      ok: response.ok,
      status: response.status,
      json: async () => {
        try {
          return await response.json()
        }
        catch (cause) {
          throw new ManifestLoadError(`Invalid JSON in ${url}`, { path: url, cause })
        }
      },
    }
  }
}

export function createOfficium1960Client(options: CreateOfficium1960ClientOptions = {}): BrowserOfficeClient {
  const baseUrl = options.baseUrl ?? resolveOfficium1960BundleBaseUrl(options.basePath)
  const fetchImpl = options.fetch ?? globalThis.fetch.bind(globalThis)
  return new BrowserOfficeClient({
    baseUrl,
    fetch: wrapFetch(fetchImpl),
  })
}

let sharedClient: BrowserOfficeClient | undefined
let sharedBaseUrl: string | undefined

/** Shared browser singleton so `/officium-1962/` and `/dies/` reuse loaded 1960 shards in SPA memory. */
export function getSharedOfficium1960Client(options: CreateOfficium1960ClientOptions = {}): BrowserOfficeClient {
  if (options.fetch || options.baseUrl)
    return createOfficium1960Client(options)
  const baseUrl = resolveOfficium1960BundleBaseUrl(options.basePath)
  if (!sharedClient || sharedBaseUrl !== baseUrl) {
    sharedBaseUrl = baseUrl
    sharedClient = createOfficium1960Client({ baseUrl })
  }
  return sharedClient
}
