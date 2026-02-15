"use client";

import Link from "next/link";

export default function Landing() {
  return (
    <div className="shell">
      <div className="card" style={{ textAlign: "center", padding: 32 }}>
        <p className="pill">Quick Launch</p>
        <h1>Budget Calculator</h1>
        <p className="muted">
          This is the lightweight landing page. Head to the dashboard to manage budgets, import bank CSVs, and view
          recent activity.
        </p>
        <div className="cta-row" style={{ justifyContent: "center", marginTop: 12 }}>
          <Link href="/">
            <button>Open Dashboard</button>
          </Link>
          <a href="http://localhost:3003" style={{ display: "inline-flex" }}>
            <button className="secondary">Localhost:3003</button>
          </a>
        </div>
      </div>
    </div>
  );
}
