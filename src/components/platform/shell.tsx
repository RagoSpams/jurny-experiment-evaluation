"use client";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  FlaskConical,
  LayoutDashboard,
  Download,
  ArrowUpRight,
} from "lucide-react";
export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  if (path === "/customer-data") return <>{children}</>;
  const nav = [
    { href: "/", label: "Overview", icon: LayoutDashboard },
    { href: "/experiments", label: "Experiments", icon: FlaskConical },
    { href: "/benchmarks", label: "Benchmarks", icon: BarChart3 },
  ];
  return (
    <div className="platform">
      <aside className="platform-sidebar">
        <Link className="official-brand" href="/" aria-label="Jurny overview">
          <Image
            src="/brand/jurny-logo.png"
            width={1418}
            height={491}
            alt="Jurny"
            unoptimized
            priority
          />
        </Link>
        <p className="app-name">Experiment Evaluation</p>
        <nav aria-label="Primary navigation">
          {nav.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              aria-current={
                (n.href === "/" ? path === "/" : path.startsWith(n.href))
                  ? "page"
                  : undefined
              }
            >
              <n.icon size={18} />
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="sidebar-resources">
          <span>Reviewer resources</span>
          <a href="/api/examples?format=csv">
            <Download size={15} />
            Example experiments CSV
          </a>
          <a href="/api/examples?format=json">
            <Download size={15} />
            Example experiments JSON
          </a>
          <Link href="/customer-data">
            Customer-level CSV workflow
            <ArrowUpRight size={14} />
          </Link>
        </div>
        <div className="sidebar-bottom">
          <span className="mock-dot" />
          Mock simulation provider<p>Credential-free demonstration</p>
        </div>
      </aside>
      <div className="platform-content">
        <header className="platform-topbar">
          <span>Jurny / Experiment Evaluation</span>
          <span className="mock-label">Mock outputs · Fictional data only</span>
        </header>
        <main className="platform-main">{children}</main>
        <footer className="prototype-footer">
          <span>Independent technical take-home prototype</span>
          <span>
            Fictional examples · Not an official Jurny production release
          </span>
        </footer>
      </div>
    </div>
  );
}
