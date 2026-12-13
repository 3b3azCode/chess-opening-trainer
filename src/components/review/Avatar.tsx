/** Original local avatar: a rounded square with the player's initial on a stable, name-based tint. No remote images. */
const TINTS = ['#4a6c90', '#7a5aa0', '#9c5c54', '#47785a', '#80683a', '#3c7979', '#8a4d6f', '#646f3d']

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
      className="inline-flex shrink-0 select-none items-center justify-center rounded-[30%] font-semibold text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.22)]"
      style={{ width: size, height: size, backgroundColor: tintFor(name), fontSize: size * 0.46 }}
    >
      {initial}
    </span>
  )
}
