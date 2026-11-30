"use client"

import { cn } from "@/lib/utils"

interface SegmentedControlOption<T extends string> {
  value: T
  label: string
}

interface SegmentedControlProps<T extends string> {
  value: T | null
  options: ReadonlyArray<SegmentedControlOption<T>>
  onChange: (value: T) => void
  label: string
  className?: string
}

export function SegmentedControl<T extends string>({
  value,
  options,
  onChange,
  label,
  className,
}: SegmentedControlProps<T>) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn("mara-segment", className)}
    >
      {options.map((option) => {
        const pressed = value !== null && option.value === value
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={pressed}
            onClick={() => onChange(option.value)}
            className="mara-segment__btn"
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
