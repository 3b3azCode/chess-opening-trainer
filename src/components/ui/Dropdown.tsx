import { Check, ChevronDown } from 'lucide-react'
import { SmoothIcon } from '@/components/ui/SmoothIcon'
import type { LucideIcon } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent } from 'react'

export interface DropdownOption<T extends string> {
  readonly value: T
  readonly label: string
  readonly icon?: LucideIcon
  /** Icon colour (any CSS colour). */
  readonly tint?: string
}

interface DropdownProps<T extends string> {
  /** Accessible name of the control (also shown to screen readers before the value). */
  label: string
  value: T
  options: readonly DropdownOption<T>[]
  onChange: (value: T) => void
  id?: string
  className?: string
}

/**
 * Themed single-select dropdown (WAI-ARIA "select-only combobox" pattern): a button that opens a
 * listbox. Keyboard: Arrow keys / Home / End move, Enter or Space selects, Escape or Tab closes,
 * typing a letter jumps to the next matching option. A click outside closes it. Focus returns to
 * the button after a choice.
 */
export function Dropdown<T extends string>({ label, value, options, onChange, id, className = '' }: DropdownProps<T>) {
  const autoId = useId()
  const baseId = id ?? `dropdown-${autoId.replace(/:/g, '')}`
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const listRef = useRef<HTMLUListElement>(null)

  const selectedIndex = Math.max(0, options.findIndex((option) => option.value === value))
  const selected = options[selectedIndex]

  useEffect(() => {
    if (!open) return
    listRef.current?.focus()
    const onPointer = (event: PointerEvent) => {
      if (!(rootRef.current?.contains(event.target as Node) ?? false)) setOpen(false)
    }
    document.addEventListener('pointerdown', onPointer)
    return () => document.removeEventListener('pointerdown', onPointer)
  }, [open])

  useEffect(() => {
    // Keep the active option visible by scrolling the list only (never the page).
    const list = listRef.current
    const item = list?.querySelector<HTMLElement>(`[data-index="${active}"]`)
    if (!open || list == null || item == null) return
    if (item.offsetTop < list.scrollTop) list.scrollTop = item.offsetTop
    else if (item.offsetTop + item.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = item.offsetTop + item.offsetHeight - list.clientHeight
  }, [open, active])

  const openAt = (index: number): void => {
    setActive(index)
    setOpen(true)
  }
  const close = (refocus: boolean): void => {
    setOpen(false)
    if (refocus) buttonRef.current?.focus()
  }
  const choose = (index: number): void => {
    const option = options[index]
    if (option !== undefined && option.value !== value) onChange(option.value)
    close(true)
  }

  const onButtonKey = (event: KeyboardEvent<HTMLButtonElement>): void => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      openAt(selectedIndex)
    }
  }

  const onListKey = (event: KeyboardEvent<HTMLUListElement>): void => {
    const last = options.length - 1
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault()
        setActive((index) => Math.min(last, index + 1))
        break
      case 'ArrowUp':
        event.preventDefault()
        setActive((index) => Math.max(0, index - 1))
        break
      case 'Home':
        event.preventDefault()
        setActive(0)
        break
      case 'End':
        event.preventDefault()
        setActive(last)
        break
      case 'Enter':
      case ' ':
        event.preventDefault()
        choose(active)
        break
      case 'Escape':
        event.preventDefault()
        close(true)
        break
      case 'Tab':
        close(false)
        break
      default:
        if (event.key.length === 1 && /\S/.test(event.key)) {
          const key = event.key.toLocaleLowerCase()
          const order = [...options.slice(active + 1), ...options.slice(0, active + 1)]
          const match = order.find((option) => option.label.toLocaleLowerCase().startsWith(key))
          if (match !== undefined) setActive(options.indexOf(match))
        }
    }
  }

  const SelectedIcon = selected?.icon
  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        ref={buttonRef}
        id={baseId}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${baseId}-list`}
        aria-label={`${label}: ${selected?.label ?? ''}`}
        onClick={() => (open ? close(false) : openAt(selectedIndex))}
        onKeyDown={onButtonKey}
        className={`flex h-9 w-full items-center gap-2 rounded-xl border bg-app/60 ps-3 pe-2.5 text-xs font-semibold text-fg transition duration-200 hover:border-fg-subtle/40 focus-visible:border-secondary/60 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-secondary/15 ${
          open ? 'border-secondary/60 ring-4 ring-secondary/15' : 'border-line'
        }`}
      >
        {SelectedIcon !== undefined && <SmoothIcon icon={SelectedIcon} color={selected?.tint} className="size-4" />}
        <span className="min-w-0 flex-1 truncate text-start">{selected?.label}</span>
        <SmoothIcon icon={ChevronDown} className={`size-4 shrink-0 text-fg-subtle transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <ul
          ref={listRef}
          id={`${baseId}-list`}
          role="listbox"
          tabIndex={-1}
          aria-label={label}
          aria-activedescendant={`${baseId}-opt-${active}`}
          onKeyDown={onListKey}
          className="dropdown-pop absolute end-0 top-full z-30 mt-2 max-h-80 min-w-full w-max overflow-y-auto rounded-xl border border-line bg-panel p-1.5 shadow-xl focus:outline-none"
        >
          {options.map((option, index) => {
            const Icon = option.icon
            const isSelected = option.value === value
            return (
              <li
                key={option.value}
                id={`${baseId}-opt-${index}`}
                role="option"
                aria-selected={isSelected}
                data-index={index}
                onPointerMove={() => setActive(index)}
                onClick={() => choose(index)}
                style={{ '--tint': option.tint ?? 'var(--color-fg-muted)' } as CSSProperties}
                className={`flex h-9 cursor-pointer select-none items-center gap-2.5 rounded-lg ps-2 pe-3 text-[13px] transition-colors duration-150 ${
                  index === active ? 'bg-elevated text-fg' : 'text-fg-muted'
                } ${isSelected ? 'font-semibold text-fg' : 'font-medium'}`}
              >
                {Icon !== undefined && (
                  <span className="grid size-6 shrink-0 place-items-center rounded-md bg-[color-mix(in_srgb,var(--tint)_16%,transparent)] text-[var(--tint)]">
                    <SmoothIcon icon={Icon} className="size-3.5" />
                  </span>
                )}
                <span className="flex-1 whitespace-nowrap">{option.label}</span>
                <SmoothIcon icon={Check} className={`size-4 shrink-0 text-secondary transition-opacity ${isSelected ? 'opacity-100' : 'opacity-0'}`} />
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
