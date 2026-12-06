/** Original local avatar: a rounded square with the player's initial on a stable, name-based tint. No remote images. */
const TINTS = ['#5d7fa3', '#8a6bb0', '#b0736b', '#6b9a7d', '#a38a5d', '#5d9a9a', '#9a5d7f', '#7f8a5d']

function tintFor(name: string): string {
  let h = 0
  for (let i = 0; i < name.length; i += 1) h = (h * 31 + name.charCodeAt(i)) >>> 0
  return TINTS[h % TINTS.length] as string
}

export function Avatar({ name, size = 28 }: { name: string; size?: number }) {
  const initial = Array.from(name.trim())[0]?.toUpperCase() ?? '?'
  return (
    <span
      aria-hidden="true"
      data-testid="avatar"
      className="inline-flex shrink-0 select-none items-center justify-center rounded-sm font-bold text-white"
      style={{ width: size, height: size, backgroundColor: tintFor(name), fontSize: size * 0.5 }}
    >
      {initial}
    </span>
  )
}
