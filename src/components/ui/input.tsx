import * as React from "react"
import { cn } from "@/lib/utils"

function Input({ className, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      className={cn(
        "flex h-11 w-full rounded-2xl border border-border/70 bg-white/80 px-4 text-sm text-foreground shadow-sm transition outline-none placeholder:text-muted-foreground focus:border-primary/40 focus:ring-4 focus:ring-primary/10",
        className
      )}
      {...props}
    />
  )
}

export { Input }
