import type { Metadata } from "next";
import "./globals.css";
import "./platform.css";
import { AppShell } from "@/components/platform/shell";
export const metadata: Metadata = {
  title: "Jurny — Experiment Evaluation",
  description:
    "Compare synthetic population conversion rates with observed customer A/B results.",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
