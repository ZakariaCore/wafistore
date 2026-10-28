'use client'

import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { ChevronDown, Check } from 'lucide-react'

export type DropdownOption = { value: string; label: string; description?: string }

export type DropdownProps = {
  options: DropdownOption[]
  value?: string | null
  defaultValue?: string | null
  onChange?: (value: string) => void
  placeholder?: string
  label?: string
  maxMenuHeight?: number
  className?: string
  dir?: 'rtl' | 'ltr'
}

const SCROLL_CSS = `
.dd-list::-webkit-scrollbar { width: 6px; }
.dd-list::-webkit-scrollbar-track { background: transparent; }
.dd-list::-webkit-scrollbar-thumb { background: var(--deep); border-radius: 999px; }
.dd-list { scrollbar-width: thin; scrollbar-color: var(--deep) transparent; }
`

export default function Dropdown({
  options,
  value,
  defaultValue = null,
  onChange,
  placeholder = 'اختر من القائمة',
  label,
  maxMenuHeight = 256,
  className = '',
  dir = 'rtl',
}: DropdownProps) {
  const uid = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const itemRefs = useRef<(HTMLLIElement | null)[]>([])

  const isControlled = value !== undefined
  const [innerValue, setInnerValue] = useState<string | null>(defaultValue)
  const currentValue = isControlled ? value : innerValue

  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)

  const selectedIndex = options.findIndex((o) => o.value === currentValue)
  const selectedOption = selectedIndex >= 0 ? options[selectedIndex] : null
  const optionId = (i: number) => `${uid}-opt-${i}`

  const closeMenu = () => {
    setOpen(false)
    setActive(-1)
  }
  const openMenu = () => {
    setActive(selectedIndex >= 0 ? selectedIndex : 0)
    setOpen(true)
  }

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) closeMenu()
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])

  useEffect(() => {
    if (open && active >= 0) itemRefs.current[active]?.scrollIntoView({ block: 'nearest' })
  }, [open, active])

  const choose = (i: number) => {
    const option = options[i]
    if (!option) return
    if (!isControlled) setInnerValue(option.value)
    onChange?.(option.value)
    closeMenu()
  }

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    const last = options.length - 1
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault()
        if (!open) openMenu()
        else setActive((a) => Math.min(a + 1, last))
        break
      case 'ArrowUp':
        e.preventDefault()
        if (!open) openMenu()
        else setActive((a) => Math.max(a - 1, 0))
        break
      case 'Home':
        if (open) { e.preventDefault(); setActive(0) }
        break
      case 'End':
        if (open) { e.preventDefault(); setActive(last) }
        break
      case 'Enter':
      case ' ':
        if (open) { e.preventDefault(); if (active >= 0) choose(active); else closeMenu() }
        break
      case 'Escape':
        if (open) { e.preventDefault(); closeMenu() }
        break
      case 'Tab':
        if (open) closeMenu()
        break
    }
  }

  return (
    <div ref={rootRef} dir={dir} className={`relative w-full ${className}`}>
      <style>{SCROLL_CSS}</style>

      {label && (
        <span className="mb-2 block text-xs font-normal text-muted-foreground">{label}</span>
      )}

      <button
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-activedescendant={open && active >= 0 ? optionId(active) : undefined}
        onClick={() => (open ? closeMenu() : openMenu())}
        onKeyDown={onKeyDown}
        className={`flex h-10 min-w-0 w-full items-center justify-between gap-2 rounded-xl border-2 bg-card px-3.5 text-start text-sm font-medium outline-none transition-colors duration-150 hover:border-[var(--deep)] focus-visible:ring-4 focus-visible:ring-[var(--soft)] ${
          open ? 'border-[var(--deep)] ring-4 ring-[var(--soft)]' : 'border-border'
        }`}
      >
        <span className={selectedOption ? '' : 'font-normal text-muted-foreground'}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown
          aria-hidden
          className={`size-5 shrink-0 transition-transform duration-200 motion-reduce:transition-none ${
            open ? 'rotate-180 text-[var(--deep)]' : 'text-muted-foreground'
          }`}
        />
      </button>

      {open && (
        <ul
          role="listbox"
          style={{ maxHeight: maxMenuHeight }}
          className="dd-list absolute left-0 right-0 z-50 mt-2 w-full space-y-1 overflow-y-auto overscroll-contain rounded-xl border border-border bg-card p-1.5 shadow-xl"
        >
          {options.map((option, i) => {
            const isSelected = i === selectedIndex
            const isActive = i === active
            return (
              <li
                key={option.value}
                id={optionId(i)}
                ref={(el) => { itemRefs.current[i] = el }}
                role="option"
                aria-selected={isSelected}
                onClick={() => choose(i)}
                onMouseMove={() => setActive(i)}
                className={`relative flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 text-start transition-colors duration-150 ${
                  isSelected
                    ? 'bg-[var(--soft)] text-[var(--deep)]'
                    : isActive
                      ? 'bg-[var(--soft)]/50'
                      : ''
                }`}
              >
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-sm font-semibold">{option.label}</span>
                  {option.description && (
                    <span className={`text-xs font-normal ${isSelected ? 'text-[var(--deep)]' : 'text-muted-foreground'}`}>
                      {option.description}
                    </span>
                  )}
                </span>
                {isSelected && <Check aria-hidden strokeWidth={2.4} className="size-4 shrink-0 text-[var(--deep)]" />}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}