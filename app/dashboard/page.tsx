import Home from "../page";

// Dedicated dashboard-only view (hero, stats, weekly budget).
export default function DashboardPage() {
  return <Home initialSection="dashboard" visibleSections={["dashboard"]} />;
}
