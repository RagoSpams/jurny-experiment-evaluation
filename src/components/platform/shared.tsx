"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Upload, RefreshCw } from "lucide-react";
import { api } from "../web-api";
import type { PlatformData, EvaluationRun } from "@/evaluation/domain";
import { configurations } from "@/evaluation/providers-catalog";
export { configurations };
export function PageTitle({
  title,
  description,
  actions,
}: {
  title: string;
  description: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="platform-heading">
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {actions ? <div className="page-actions">{actions}</div> : null}
    </div>
  );
}
export function CreationActions({ onImport }: { onImport: () => void }) {
  return (
    <>
      <button className="button" onClick={onImport}>
        <Upload size={16} />
        Upload experiment
      </button>
      <Link className="button primary" href="/experiments/new">
        <Plus size={16} />
        Create experiment
      </Link>
    </>
  );
}
export function usePlatform() {
  const [data, setData] = useState<PlatformData | null>(null),
    [error, setError] = useState("");
  const refresh = useCallback(async () => {
    try {
      setData(await api<PlatformData>("/api/platform"));
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    api<PlatformData>("/api/platform", { signal: controller.signal })
      .then((result) => {
        setData(result);
        setError("");
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message);
      });
    return () => controller.abort();
  }, []);
  return { data, error, refresh };
}
export function DataState({
  error,
  onRetry,
}: {
  error: string;
  onRetry: () => void;
}) {
  return error ? (
    <div className="platform-alert error" role="alert">
      <strong>Could not load evaluation data</strong>
      <p>{error}</p>
      <button className="button" onClick={onRetry}>
        <RefreshCw size={15} />
        Retry
      </button>
    </div>
  ) : (
    <div
      className="skeleton-group"
      aria-label="Loading evaluation data"
      role="status"
    >
      <div />
      <div />
      <div />
    </div>
  );
}
export function MetricStrip({
  items,
}: {
  items: { label: string; value: string | number; note: string }[];
}) {
  return (
    <div className="platform-metrics">
      {items.map((i) => (
        <div key={i.label}>
          <span>{i.label}</span>
          <strong>{i.value}</strong>
          <small>{i.note}</small>
        </div>
      ))}
    </div>
  );
}
export function NoData({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="platform-empty">
      <h2>{title}</h2>
      <div>{children}</div>
    </div>
  );
}
export function ConfigurationName({ id }: { id: string }) {
  return <>{configurations.find((c) => c.id === id)?.label || id}</>;
}
export function runLabel(run: EvaluationRun | undefined) {
  return !run
    ? "Not evaluated"
    : run.status === "completed"
      ? run.metrics?.validated
        ? "Evaluated"
        : "Prediction only"
      : run.status === "partial"
        ? "Partial failure"
        : run.status[0].toUpperCase() + run.status.slice(1);
}
export function StateBadge({ run }: { run?: EvaluationRun }) {
  return (
    <span className={`evaluation-state ${run?.status || "none"}`}>
      {runLabel(run)}
    </span>
  );
}
export function DateFilters({
  from,
  to,
  setFrom,
  setTo,
}: {
  from: string;
  to: string;
  setFrom: (v: string) => void;
  setTo: (v: string) => void;
}) {
  return (
    <div className="date-filters">
      <label>
        From
        <input
          type="date"
          aria-label="From date"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
        />
      </label>
      <label>
        To
        <input
          type="date"
          aria-label="To date"
          value={to}
          onChange={(e) => setTo(e.target.value)}
        />
      </label>
      {from || to ? (
        <button
          className="text-button"
          onClick={() => {
            setFrom("");
            setTo("");
          }}
        >
          Clear dates
        </button>
      ) : null}
    </div>
  );
}
