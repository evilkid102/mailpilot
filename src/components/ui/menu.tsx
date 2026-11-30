'use client'

import { Check, ChevronDown } from 'lucide-react'
import {
  DropdownMenu as Menu,
  Popover as PopoverPrimitive,
  Select as SelectPrimitive,
  Tooltip as TooltipPrimitive,
} from 'radix-ui'
import type { ComponentProps, ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { fieldBase } from './input'

const popSurface =
  'z-50 min-w-44 overflow-hidden rounded-lg border border-border bg-surface p-1 text-sm shadow-pop data-[state=open]:animate-pop-in data-[state=closed]:animate-pop-out'
const itemBase =
  'relative flex cursor-default select-none items-center gap-2 rounded-md px-2 py-1.5 text-[13px] outline-none transition-colors data-[disabled]:pointer-events-none data-[disabled]:opacity-50 data-[highlighted]:bg-surface-muted [&_svg]:size-4 [&_svg]:text-muted-foreground'

export const DropdownMenu = Menu.Root
export const DropdownMenuTrigger = Menu.Trigger
export const DropdownMenuGroup = Menu.Group

export function DropdownMenuContent({
  className,
  sideOffset = 6,
  ...props
}: ComponentProps<typeof Menu.Content>) {
  return (
    <Menu.Portal>
      <Menu.Content
        sideOffset={sideOffset}
        className={cn(
          popSurface,
          'origin-[var(--radix-dropdown-menu-content-transform-origin)]',
          className,
        )}
        {...props}
      />
    </Menu.Portal>
  )
}

export function DropdownMenuItem({
  className,
  isDestructive,
  ...props
}: ComponentProps<typeof Menu.Item> & { isDestructive?: boolean }) {
  return (
    <Menu.Item
      className={cn(
        itemBase,
        isDestructive &&
          'text-red-600 data-[highlighted]:bg-red-50 dark:data-[highlighted]:bg-red-500/10 [&_svg]:text-red-500',
        className,
      )}
      {...props}
    />
  )
}

export function DropdownMenuLabel({ className, ...props }: ComponentProps<typeof Menu.Label>) {
  return (
    <Menu.Label
      className={cn('text-muted-foreground px-2 py-1.5 text-[11.5px] font-medium', className)}
      {...props}
    />
  )
}

export function DropdownMenuSeparator() {
  return <Menu.Separator className="bg-border -mx-1 my-1 h-px" />
}

export const Popover = PopoverPrimitive.Root
export const PopoverTrigger = PopoverPrimitive.Trigger

export function PopoverContent({
  className,
  sideOffset = 6,
  align = 'end',
  ...props
}: ComponentProps<typeof PopoverPrimitive.Content>) {
  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Content
        sideOffset={sideOffset}
        align={align}
        className={cn(
          popSurface,
          'origin-[var(--radix-popover-content-transform-origin)] p-0',
          className,
        )}
        {...props}
      />
    </PopoverPrimitive.Portal>
  )
}

interface SelectOption {
  value: string
  label: ReactNode
}

interface SelectProps {
  value: string
  onValueChange: (value: string) => void
  options: SelectOption[]
  placeholder?: string
  id?: string
  'aria-label'?: string
  className?: string
  size?: 'sm' | 'md'
  disabled?: boolean
}

export function Select({
  value,
  onValueChange,
  options,
  placeholder,
  id,
  className,
  size = 'md',
  disabled,
  ...aria
}: SelectProps) {
  return (
    <SelectPrimitive.Root value={value} onValueChange={onValueChange} disabled={disabled}>
      <SelectPrimitive.Trigger
        id={id}
        aria-label={aria['aria-label']}
        className={cn(
          fieldBase,
          'flex items-center justify-between gap-2 text-left',
          size === 'sm' ? 'h-8 text-[13px]' : 'h-9',
          className,
        )}
      >
        <SelectPrimitive.Value placeholder={placeholder}>
          <span className="truncate">{options.find((o) => o.value === value)?.label}</span>
        </SelectPrimitive.Value>
        <SelectPrimitive.Icon>
          <ChevronDown className="text-muted-foreground size-4" />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          position="popper"
          sideOffset={6}
          className={cn(
            popSurface,
            'max-h-72 w-[var(--radix-select-trigger-width)] origin-[var(--radix-select-content-transform-origin)]',
          )}
        >
          <SelectPrimitive.Viewport>
            {options.map((o) => (
              <SelectPrimitive.Item key={o.value} value={o.value} className={cn(itemBase, 'pr-8')}>
                <SelectPrimitive.ItemText>{o.label}</SelectPrimitive.ItemText>
                <SelectPrimitive.ItemIndicator className="absolute right-2">
                  <Check />
                </SelectPrimitive.ItemIndicator>
              </SelectPrimitive.Item>
            ))}
          </SelectPrimitive.Viewport>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  )
}

export const TooltipProvider = TooltipPrimitive.Provider

export function Tooltip({
  content,
  children,
  side = 'top',
}: {
  content: ReactNode
  children: ReactNode
  side?: 'top' | 'right' | 'bottom' | 'left'
}) {
  return (
    <TooltipPrimitive.Root>
      <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content
          side={side}
          sideOffset={6}
          className="bg-ink-900 shadow-pop data-[state=delayed-open]:animate-pop-in data-[state=closed]:animate-pop-out z-50 rounded-md px-2 py-1 text-[12px] font-medium text-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
        >
          {content}
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  )
}
