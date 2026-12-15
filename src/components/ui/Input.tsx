import * as React from "react"
import { twMerge as cn } from "tailwind-merge"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "h-11 w-full min-w-0 rounded-md border border-[var(--border)] bg-white px-3 py-1 text-base font-normal md:text-sm",
        "focus-visible:outline-2 focus-visible:outline-[var(--accent)] disabled:opacity-50",
        className
      )}
      {...props}
    />
  )
}

export { Input }
