import { useEffect, useMemo, useRef, useState } from 'react'
import { CornerDownLeft, Languages, Moon, Search, Sparkles, Sun, Volume2 } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { NAV_ITEMS } from '@/app/navigation'
import { useI18n, useLocaleStore } from '@/i18n'
import { backdropStore } from '@/stores/backdrop.store'
import { useSoundStore } from '@/stores/sound.store'
import { themeStore, useThemeStore } from '@/stores/theme.store'

const TEXT = {
  en: {
    placeholder: 'Go to a page or run a command…',
    empty: 'Nothing matches.',
    pages: 'Pages',
    actions: 'Actions',
    freeBoard: 'Free analysis board',
    theme: 'Switch theme',
    language: 'Switch language (English / العربية)',
    sound: 'Toggle piece sounds',
    backdrop: 'Toggle animated background',
    hint: 'Search',
    label: 'Command palette',
  },
  ar: {
    placeholder: 'اذهب إلى صفحة أو نفّذ أمرًا…',
    empty: 'لا نتائج.',
    pages: 'الصفحات',
    actions: 'أوامر',
    freeBoard: 'لوحة التحليل الحرة',
    theme: 'تبديل المظهر',
    language: 'تبديل اللغة (English / العربية)',
    sound: 'تشغيل/إيقاف أصوات القطع',
    backdrop: 'تشغيل/إيقاف الخلفية المتحركة',
    hint: 'بحث',
    label: 'لوحة الأوامر',
  },
} as const

interface Command {
  id: string
  group: 'pages' | 'actions'
  label: string
  image?: string
  icon?: typeof Sun
  run: () => void
}

/** Ctrl/Cmd+K: jump to any page or flip a setting without touching the mouse. */
export function CommandPalette() {
  const { m, locale } = useI18n()
  const t = TEXT[locale === 'ar' ? 'ar' : 'en']
  const navigate = useNavigate()
  const onHome = useLocation().pathname === '/'
  const setLocale = useLocaleStore((s) => s.setLocale)
  const toggleSound = useSoundStore((s) => s.toggleSound)
  const theme = useThemeStore((s) => s.theme)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setOpen((value) => !value)
        setQuery('')
        setActive(0)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    if (open) inputRef.current?.focus()
  }, [open])

  const commands = useMemo<Command[]>(() => {
    const go = (path: string) => () => navigate(path)
    const pages: Command[] = NAV_ITEMS.map((item) => ({
      id: item.path,
      group: 'pages',
      label: m.nav[item.path]?.label ?? item.label,
      image: item.image,
      run: go(item.path),
    }))
    pages.push({ id: '/analysis/free', group: 'pages', label: t.freeBoard, image: '/icons/nav/analysis.svg', run: go('/analysis/free') })
    return [
      ...pages,
      { id: 'theme', group: 'actions', label: t.theme, icon: theme === 'dark' ? Sun : Moon, run: () => themeStore.getState().toggle() },
      { id: 'language', group: 'actions', label: t.language, icon: Languages, run: () => setLocale(locale === 'ar' ? 'en' : 'ar') },
      { id: 'sound', group: 'actions', label: t.sound, icon: Volume2, run: () => toggleSound() },
      // The flying pieces are only shown on Home.
      ...(onHome ? [{ id: 'backdrop', group: 'actions' as const, label: t.backdrop, icon: Sparkles, run: () => backdropStore.getState().toggle() }] : []),
    ]
  }, [m, t, theme, locale, navigate, setLocale, toggleSound, onHome])

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return q === '' ? commands : commands.filter((c) => c.label.toLowerCase().includes(q))
  }, [commands, query])

  if (!open) return null

  const choose = (command: Command | undefined): void => {
    if (!command) return
    setOpen(false)
    command.run()
  }

  const onInputKey = (event: React.KeyboardEvent): void => {
    if (event.key === 'Escape') setOpen(false)
    else if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActive((i) => Math.min(i + 1, shown.length - 1))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActive((i) => Math.max(i - 1, 0))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      choose(shown[active])
    }
  }

  let lastGroup = ''
  return (
    <div role="dialog" aria-modal="true" aria-label={t.label} className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 px-4 pt-[14vh] backdrop-blur-sm" onMouseDown={() => setOpen(false)}>
      <div className="w-full max-w-lg animate-pop overflow-hidden rounded-xl border border-line bg-panel shadow-lg" onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Search className="size-4 shrink-0 text-fg-subtle" aria-hidden="true" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setActive(0)
            }}
            onKeyDown={onInputKey}
            placeholder={t.placeholder}
            aria-label={t.placeholder}
            className="h-12 w-full bg-transparent text-sm outline-none placeholder:text-fg-subtle"
          />
          <kbd className="rounded border border-line px-1.5 py-0.5 text-[10px] text-fg-subtle">Esc</kbd>
        </div>
        <ul role="listbox" className="max-h-80 overflow-y-auto p-2">
          {shown.length === 0 && <li className="px-3 py-6 text-center text-sm text-fg-muted">{t.empty}</li>}
          {shown.map((command, index) => {
            const header = command.group !== lastGroup
            lastGroup = command.group
            const Icon = command.icon
            return (
              <li key={command.id} role="presentation">
                {header && <div className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">{t[command.group]}</div>}
                <button
                  type="button"
                  role="option"
                  aria-selected={index === active}
                  onMouseEnter={() => setActive(index)}
                  onClick={() => choose(command)}
                  className={`flex h-10 w-full items-center gap-3 rounded-md px-3 text-start text-sm ${index === active ? 'bg-elevated text-fg' : 'text-fg-muted'}`}
                >
                  {command.image ? <img src={command.image} alt="" className="size-5" /> : Icon && <Icon className="size-5 text-fg-muted" aria-hidden="true" />}
                  <span className="flex-1 truncate">{command.label}</span>
                  {index === active && <CornerDownLeft className="size-3.5 text-fg-subtle" aria-hidden="true" />}
                </button>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}

/** Sidebar search field that opens the palette by dispatching its shortcut. */
export function PaletteHint({ label }: { label: string }) {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }))}
      className="hidden h-10 w-full items-center gap-2.5 rounded-md bg-fg/5 px-3 text-sm text-fg-subtle outline-none transition-colors hover:bg-fg/8 hover:text-fg focus-visible:ring-2 focus-visible:ring-accent lg:flex"
    >
      <Search className="size-4" aria-hidden="true" />
      <span className="flex-1 text-start">{label}</span>
      <kbd className="rounded bg-fg/8 px-1.5 py-0.5 font-sans text-[11px] font-medium">Ctrl K</kbd>
    </button>
  )
}
