import Link from "next/link";
import { getSession } from "@/lib/auth";
import { listStations, listSubstations } from "@/lib/csv/stations";
import { StatCard } from "@/components/ui/stat-card";
import { buttonVariants } from "@/components/ui/button";
import { formatNumber } from "@/lib/utils";

export default async function AdminOverviewPage() {
  const session = await getSession();
  const stations = listStations();
  const substations = listSubstations();

  return (
    <div className="flex flex-col gap-6 max-w-5xl">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">
          Welcome back, {session!.full_name}
        </h1>
        <p className="text-sm text-muted-foreground">
          Overview of your factory configuration.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard label="Active Stations" value={formatNumber(stations.length)} />
        <StatCard label="Active Substations" value={formatNumber(substations.length)} />
        <StatCard
          label="Factory Dashboard"
          value="View"
          sublabel="See live production status"
        />
      </div>

      <div>
        <Link href="/dashboard" className={buttonVariants({ size: "lg" })}>
          Go to Factory Dashboard
        </Link>
      </div>
    </div>
  );
}
