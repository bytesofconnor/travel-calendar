'use client'

import * as React from 'react'
import * as SwitchPrimitive from '@radix-ui/react-switch'

import { cn } from '@/lib/utils'

function Switch({
  className,
  ...props
}: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        'peer group relative inline-flex h-11 min-h-11 w-11 min-w-11 shrink-0 items-center justify-center rounded-full border-0 bg-transparent shadow-none outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute h-[1.15rem] w-8 rounded-full border border-transparent bg-input shadow-xs transition-all group-data-[state=checked]:bg-primary dark:bg-input/80"
      />
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className="bg-background dark:data-[state=unchecked]:bg-foreground dark:data-[state=checked]:bg-primary-foreground pointer-events-none relative z-10 block size-4 rounded-full ring-0 transition-transform data-[state=checked]:translate-x-1.5 data-[state=unchecked]:-translate-x-1.5"
      />
    </SwitchPrimitive.Root>
  )
}

export { Switch }
