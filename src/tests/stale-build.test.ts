import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { importOrReload, reloadForNewBuild } from '@/app/routing/stale-build'

describe('stale build reload', () => {
  const reload = vi.fn()
  beforeEach(() => {
    window.sessionStorage.clear()
    reload.mockReset()
    vi.stubGlobal('location', { ...window.location, reload })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('reloads once, then not again within a minute', () => {
    expect(reloadForNewBuild(1_000_000)).toBe(true)
    expect(reload).toHaveBeenCalledTimes(1)
    expect(reloadForNewBuild(1_030_000)).toBe(false)
    expect(reload).toHaveBeenCalledTimes(1)
    expect(reloadForNewBuild(1_061_000)).toBe(true)
    expect(reload).toHaveBeenCalledTimes(2)
  })

  it('passes a loaded module through and reloads when its file is gone', async () => {
    await expect(importOrReload(async () => 'module')).resolves.toBe('module')
    expect(reload).not.toHaveBeenCalled()

    let settled = false
    void importOrReload(() => Promise.reject(new TypeError('Failed to fetch dynamically imported module'))).finally(() => {
      settled = true
    })
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(reload).toHaveBeenCalledTimes(1)
    expect(settled).toBe(false)
  })

  it('rethrows when it already reloaded a moment ago', async () => {
    reloadForNewBuild()
    const error = new TypeError('Failed to fetch dynamically imported module')
    await expect(importOrReload(() => Promise.reject(error))).rejects.toBe(error)
    expect(reload).toHaveBeenCalledTimes(1)
  })
})
