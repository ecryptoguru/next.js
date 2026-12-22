import {
  NEXT_ROUTER_PREFETCH_HEADER,
  NEXT_ROUTER_SEGMENT_PREFETCH_HEADER,
  NEXT_ROUTER_STATE_TREE_HEADER,
  NEXT_RSC_UNION_QUERY,
  NEXT_URL,
} from '../app-router-headers'
import { setCacheBustingSearchParam } from './set-cache-busting-search-param'
import {
  computeCacheBustingSearchParam,
  computeLegacyCacheBustingSearchParam,
} from '../../../shared/lib/router/utils/cache-busting-search-param'

describe('setCacheBustingSearchParam', () => {
  const originalCryptoDescriptor = Object.getOwnPropertyDescriptor(
    globalThis,
    'crypto'
  )

  afterEach(() => {
    if (originalCryptoDescriptor) {
      Object.defineProperty(globalThis, 'crypto', originalCryptoDescriptor)
    }
  })

  it('encodes the digest as hex without double hyphens', async () => {
    // Base64url encoding of these bytes is `--2Iv7wznXiWvm51`.
    const digestBytes = new Uint8Array([
      0xfb, 0xed, 0x88, 0xbf, 0xbc, 0x33, 0x9d, 0x78, 0x96, 0xbe, 0x6e, 0x75,
    ])
    Object.defineProperty(globalThis, 'crypto', {
      configurable: true,
      value: {
        subtle: {
          digest: async () => digestBytes.buffer,
        },
      },
    })

    const url = new URL('https://example.com/')

    await setCacheBustingSearchParam(url, {
      [NEXT_ROUTER_PREFETCH_HEADER]: '1',
      [NEXT_ROUTER_SEGMENT_PREFETCH_HEADER]: '/_tree',
      [NEXT_ROUTER_STATE_TREE_HEADER]: '%5B%22%22%2C%7B%7D%5D',
      [NEXT_URL]: '/pcsta0',
    })

    const value = url.searchParams.get(NEXT_RSC_UNION_QUERY)
    expect(value).toBe('fbed88bfbc339d7896be6e75')
    expect(value).toMatch(/^[0-9a-zA-Z]+$/)
    expect(value).not.toContain('--')
    expect(Array.from(Buffer.from(value!, 'hex'))).toEqual(
      Array.from(digestBytes)
    )
  })

  it('matches the computed value and replaces an existing param', async () => {
    const headers = {
      [NEXT_ROUTER_PREFETCH_HEADER]: '1',
      [NEXT_ROUTER_SEGMENT_PREFETCH_HEADER]: '/_tree',
      [NEXT_ROUTER_STATE_TREE_HEADER]: '%5B%22%22%2C%7B%7D%5D',
      [NEXT_URL]: '/pcsta0',
    } as const
    const expected = await computeCacheBustingSearchParam(
      headers[NEXT_ROUTER_PREFETCH_HEADER],
      headers[NEXT_ROUTER_SEGMENT_PREFETCH_HEADER],
      headers[NEXT_ROUTER_STATE_TREE_HEADER],
      headers[NEXT_URL]
    )
    const url = new URL('https://example.com/path?foo=1&_rsc=old&bar=2#hash')

    await setCacheBustingSearchParam(url, headers)

    expect(expected).toMatch(/^[0-9a-f]{24}$/)
    expect(expected).not.toContain('--')
    expect(url.searchParams.get(NEXT_RSC_UNION_QUERY)).toBe(expected)
    expect(url.searchParams.get('foo')).toBe('1')
    expect(url.searchParams.get('bar')).toBe('2')
    expect(url.hash).toBe('#hash')
  })

  it('falls back to the legacy hash when Web Crypto is unavailable', async () => {
    Object.defineProperty(globalThis, 'crypto', {
      configurable: true,
      value: {},
    })

    const headers = {
      [NEXT_ROUTER_PREFETCH_HEADER]: '1',
      [NEXT_ROUTER_SEGMENT_PREFETCH_HEADER]: '/_tree',
      [NEXT_ROUTER_STATE_TREE_HEADER]: '%5B%22%22%2C%7B%7D%5D',
      [NEXT_URL]: '/pcsta0',
    } as const
    const url = new URL('https://example.com/')

    await setCacheBustingSearchParam(url, headers)

    expect(url.searchParams.get(NEXT_RSC_UNION_QUERY)).toBe(
      computeLegacyCacheBustingSearchParam(
        headers[NEXT_ROUTER_PREFETCH_HEADER],
        headers[NEXT_ROUTER_SEGMENT_PREFETCH_HEADER],
        headers[NEXT_ROUTER_STATE_TREE_HEADER],
        headers[NEXT_URL]
      )
    )
  })
})
