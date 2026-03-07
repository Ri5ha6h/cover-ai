import * as React from "react"
import { cn } from "@/lib/utils"

function Badge({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border border-border/70 bg-secondary/80 px-3 py-1 text-[0.7rem] font-semibold tracking-[0.18em] text-secondary-foreground uppercase",
        className
      )}
      {...props}
    />
  )
}

export { Badge }
