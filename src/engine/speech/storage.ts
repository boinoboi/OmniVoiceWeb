const CACHE = 'transformers-cache'

const matching = async (hfId: string) => {
  const cache = await caches.open(CACHE)
  const keys = await cache.keys()
  return { cache, reqs: keys.filter((r) => r.url.includes(hfId)) }
}

export const isModelCached = async (hfId: string): Promise<boolean> =>
  (await matching(hfId)).reqs.length > 0

export const deleteModel = async (hfId: string): Promise<void> => {
  const { cache, reqs } = await matching(hfId)
  await Promise.all(reqs.map((r) => cache.delete(r)))
}

export const cachedBytes = async (hfId?: string): Promise<number> => {
  const cache = await caches.open(CACHE)
  const reqs = (await cache.keys()).filter((r) => !hfId || r.url.includes(hfId))
  const sizes = await Promise.all(
    reqs.map(async (r) => {
      const res = await cache.match(r)
      return Number(res?.headers.get('content-length')) || 0
    }),
  )
  return sizes.reduce((a, b) => a + b, 0)
}
