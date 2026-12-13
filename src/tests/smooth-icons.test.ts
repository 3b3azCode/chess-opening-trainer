import { describe, expect, it } from 'vitest'

const files = import.meta.glob<string>('/src/**/*.tsx', { query: '?raw', import: 'default', eager: true })

describe('icons', () => {
  it('are drawn through SmoothIcon, so their edges are smooth on normal screens', () => {
    const direct: string[] = []
    for (const [path, source] of Object.entries(files)) {
      if (path.includes('/tests/')) continue
      const names = [...source.matchAll(/import \{([^}]*)\} from 'lucide-react'/g)]
        .flatMap((match) => (match[1] ?? '').split(','))
        .map((name) => name.trim().split(' as ').pop() ?? '')
        .filter((name) => name !== '' && !name.startsWith('type '))
      for (const name of names) if (new RegExp(`<${name}[\\s/>]`).test(source)) direct.push(`${path}: <${name}>`)
    }
    expect(Object.keys(files).length).toBeGreaterThan(50)
    expect(direct).toEqual([])
  })
})
