interface NavigatorGpuLike {
  requestAdapter(options?: {
    powerPreference?: string
    forceFallbackAdapter?: boolean
    compatibilityMode?: boolean
    featureLevel?: string
  }): Promise<object | null>
}

export interface WebGpuAdapterResult {
  adapter: object & { features?: { has(name: string): boolean } }
  strategy: string
}

export async function requestWebGpuAdapter(): Promise<WebGpuAdapterResult> {
  const gpu = (navigator as unknown as { gpu?: NavigatorGpuLike }).gpu
  if (!gpu) throw new Error('navigator.gpu is undefined')
  const strategies: Array<[string, Parameters<NavigatorGpuLike['requestAdapter']>[0]]> = [
    ['default', undefined],
    ['high-performance', { powerPreference: 'high-performance' }],
    ['low-power', { powerPreference: 'low-power' }],
    ['featureLevel-compat', { featureLevel: 'compatibility' }],
    ['compatibilityMode-legacy', { compatibilityMode: true }],
    ['fallback', { forceFallbackAdapter: true }],
  ]
  const errors: string[] = []
  for (let round = 0; round < 3; round++) {
    for (const [name, options] of strategies) {
      try {
        const adapter = await gpu.requestAdapter(options)
        if (adapter) return { adapter, strategy: name }
      } catch (error) {
        errors.push(`${name}: ${error instanceof Error ? error.message : String(error)}`)
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 300))
  }
  throw new Error(
    `No WebGPU adapter returned for any request (tried default/high-power/low-power/compatibility/fallback). ${errors.slice(-2).join('; ')}`,
  )
}
