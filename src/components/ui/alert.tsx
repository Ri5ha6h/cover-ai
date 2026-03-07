import * as React from "react"
import { cn } from "@/lib/utils"

function Alert({
  className,
  tone = "default",
  ...props
}: React.ComponentProps<"div"> & {
  tone?: "default" | "destructive"
}) {
  return (
    <div
      role="alert"
      className={cn(
        "rounded-[1.5rem] border px-4 py-4 text-sm leading-6",
        tone === "destructive"
          ? "border-destructive/30 bg-destructive/8 text-foreground"
          : "border-border/70 bg-secondary/50 text-foreground",
        className
      )}
      {...props}
    />
  )
}

function AlertTitle({ className, ...props }: React.ComponentProps<"h4">) {
  return <h4 className={cn("font-semibold", className)} {...props} />
}

function AlertDescription({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      className={cn("mt-2 text-sm text-muted-foreground", className)}
      {...props}
    />
  )
}

export { Alert, AlertDescription, AlertTitle }
