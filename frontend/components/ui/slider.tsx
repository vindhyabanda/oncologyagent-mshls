'use client'

import * as React from 'react'
import { cn } from '@/lib/utils'

interface SliderProps extends React.InputHTMLAttributes<HTMLInputElement> {
  className?: string
  defaultValue?: number
  value?: number
  min?: number
  max?: number
  step?: number
}

const Slider = React.forwardRef<HTMLInputElement, SliderProps>(
  ({ className, defaultValue, value, min = 0, max = 100, step = 1, ...props }, ref) => {
    return (
      <div className={cn('relative flex w-full touch-none items-center select-none', className)}>
        <input
          type="range"
          ref={ref}
          min={min}
          max={max}
          step={step}
          defaultValue={defaultValue}
          value={value}
          className="w-full h-1.5 bg-muted rounded-full appearance-none cursor-pointer"
          {...props}
        />
      </div>
    )
  }
)

Slider.displayName = "Slider"

export { Slider }
