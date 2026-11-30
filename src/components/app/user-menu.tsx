'use client'

import { CreditCard, LogOut, Moon, Settings } from 'lucide-react'
import Link from 'next/link'
import { signOut } from '@/app/(auth)/actions'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/menu'
import { Avatar } from '@/components/ui/misc'
import { toggleTheme } from './theme'

export function UserMenu({ user, slug }: { user: { name: string; email: string }; slug: string }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="hover:ring-border ml-1 rounded-full transition-shadow hover:ring-2"
        aria-label="Account menu"
      >
        <Avatar name={user.name} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <div className="px-2 py-2">
          <p className="truncate text-[13px] font-medium">{user.name}</p>
          <p className="text-muted-foreground truncate text-[12px]">{user.email}</p>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href={`/w/${slug}/settings`}>
            <Settings /> Workspace settings
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href={`/w/${slug}/settings/billing`}>
            <CreditCard /> Plan & billing
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={toggleTheme}>
          <Moon /> Toggle dark mode
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void signOut()}>
          <LogOut /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
