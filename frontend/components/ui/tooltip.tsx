"use client"

import * as React from "react"
import {
  Tooltip as TooltipPrimitive,
  TooltipContent as TooltipContentPrimitive,
  TooltipProvider as TooltipProviderPrimitive,
  TooltipTrigger as TooltipTriggerPrimitive,
} from "@radix-ui/react-tooltip"

import { cn } from "@/lib/utils"

const TooltipProvider = TooltipProviderPrimitive

const Tooltip = TooltipPrimitive

const TooltipTrigger = TooltipTriggerPrimitive

interface TooltipContentProps extends React.ComponentProps<typeof TooltipContentPrimitive> {
  className?: string
  side?: "top" | "right" | "bottom" | "left"
  align?: "center" | "start" | "end"
}

const TooltipContent = React.forwardRef<React.ElementRef<typeof TooltipContentPrimitive>, TooltipContentProps>(
  ({ className, side = "top", align = "center", ...props }, ref) => (
    <TooltipContentPrimitive
      ref={ref}
      side={side}
      align={align}
      className={cn(
        "z-50 overflow-hidden rounded-md border bg-popover px-3 py-1.5 text-sm text-popover-foreground shadow-md animate-in fade-in-0 zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2",
        className
      )}
      {...props}
    />
  )
)
TooltipContent.displayName = "TooltipContent"

export { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger }