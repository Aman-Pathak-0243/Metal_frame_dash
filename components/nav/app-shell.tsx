import Link from "next/link";
import { Factory, LogOut } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { logoutAction } from "@/app/actions";
import type { SessionUser } from "@/lib/types";

export interface NavItem {
  href: string;
  label: string;
}

export function AppShell({
  user,
  navItems,
  children,
}: {
  user: SessionUser;
  navItems: NavItem[];
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-background md:flex-row">
      <aside className="flex shrink-0 flex-col border-b border-border bg-surface md:w-64 md:border-b-0 md:border-r">
        <div className="flex items-center gap-2 border-b border-border px-5 py-4">
          <Factory className="h-6 w-6 text-primary" />
          <div>
            <p className="text-sm font-semibold leading-tight">Metal Frame MES</p>
            <p className="text-xs text-muted-foreground leading-tight">Production Monitor</p>
          </div>
        </div>
        <nav className="flex flex-1 flex-row gap-1 overflow-x-auto p-3 md:flex-col md:overflow-visible">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="whitespace-nowrap rounded-lg px-3 py-2.5 text-sm font-medium text-foreground hover:bg-surface-muted"
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="border-t border-border p-3">
          <p className="px-3 text-xs text-muted-foreground">Signed in as</p>
          <p className="px-3 pb-2 text-sm font-medium">
            {user.full_name} <span className="text-xs text-muted-foreground">({user.role})</span>
          </p>
          <form action={logoutAction}>
            <Button type="submit" variant="ghost" size="sm" className="w-full justify-start">
              <LogOut className="h-4 w-4" /> Log out
            </Button>
          </form>
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-end border-b border-border bg-surface px-5 py-3">
          <ThemeToggle />
        </header>
        <main className="flex-1 overflow-y-auto p-4 md:p-8">{children}</main>
      </div>
    </div>
  );
}
