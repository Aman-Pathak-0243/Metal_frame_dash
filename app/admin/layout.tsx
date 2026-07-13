import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { AppShell } from "@/components/nav/app-shell";

const NAV_ITEMS = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/stations", label: "Stations" },
  { href: "/admin/fields", label: "Dynamic Fields" },
  { href: "/admin/settings", label: "Settings" },
  { href: "/dashboard", label: "Dashboards" },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role !== "admin") redirect("/manager");

  return (
    <AppShell user={session} navItems={NAV_ITEMS}>
      {children}
    </AppShell>
  );
}
