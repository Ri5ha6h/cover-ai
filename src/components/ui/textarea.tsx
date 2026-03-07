import * as React from "react"
import { cn } from "@/lib/utils"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      className={cn(
        "flex min-h-[160px] w-full rounded-[1.5rem] border border-border/70 bg-white/80 px-4 py-3 text-sm leading-6 text-foreground shadow-sm transition outline-none placeholder:text-muted-foreground focus:border-primary/40 focus:ring-4 focus:ring-primary/10",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
