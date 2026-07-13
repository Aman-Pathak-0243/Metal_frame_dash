import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { AppShell } from "@/components/nav/app-shell";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/login");

  const navItems =
    session.role === "admin"
      ? [
          { href: "/admin", label: "Admin" },
          { href: "/dashboard", label: "Factory Dashboard" },
        ]
      : [
          { href: "/manager", label: "My Stations" },
          { href: "/dashboard", label: "Factory Dashboard" },
        ];

  return (
    <AppShell user={session} navItems={navItems}>
      {children}
    </AppShell>
  );
}
