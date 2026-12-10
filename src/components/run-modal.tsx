"use client";
import { useEffect, useState } from "react";
import { ArrowRight, LoaderCircle, Plus } from "lucide-react";
import type { Dataset } from "@/lib/types";
import { Modal } from "./ui";
import { api } from "./web-api";

export function RunModal({
  datasets,
  initialDataset,
  onClose,
  onUpload,
  onCreated,
}: {
  datasets: Dataset[];
  initialDataset: string;
  onClose: () => void;
  onUpload: () => void;
  onCreated: (id: string) => Promise<void>;
}) {
  const [dataset, setDataset] = useState(
    initialDataset || datasets[0]?.id || "",
  );
  const [name, setName] = useState(""),
    [scenarioA, setScenarioA] = useState(""),
    [scenarioB, setScenarioB] = useState("");
  const [audience, setAudience] = useState(""),
    [size, setSize] = useState(1000);
  const [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(true),
    [error, setError] = useState("");
  useEffect(() => {
    if (!dataset) return;
    const controller = new AbortController();
    api<{ questions: { A?: string; B?: string } }>(`/api/datasets/${dataset}`, {
      signal: controller.signal,
    })
      .then((data) => {
        if (!controller.signal.aborted) {
          setScenarioA(data.questions.A || "");
          setScenarioB(data.questions.B || "");
        }
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [dataset]);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await api<{ id: string }>("/api/runs", {
        method: "POST",
        body: JSON.stringify({
          dataset_id: dataset,
          name,
          scenario_a: scenarioA,
          scenario_b: scenarioB,
          audience,
          population_size: size,
        }),
      });
      await onCreated(result.id);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title="New population evaluation"
      onClose={() => {
        if (!busy) onClose();
      }}
      wide
    >
      <p className="modal-description">
        Describe the same experiences shown to real customers. The black box
        simulates an independent population for A and B; the platform compares
        conversion rates with your uploaded ground truth.
      </p>
      <form onSubmit={(e) => void submit(e)}>
        <div className="form-grid">
          <div>
            <label className="field-label" htmlFor="evaluation-name">
              Evaluation name
            </label>
            <input
              id="evaluation-name"
              autoFocus
              placeholder="e.g. Checkout shipping experiment"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={120}
              required
            />
          </div>
          <div>
            <label className="field-label" htmlFor="run-dataset">
              Observed customer dataset
            </label>
            <select
              id="run-dataset"
              value={dataset}
              onChange={(e) => {
                setLoading(true);
                setError("");
                setScenarioA("");
                setScenarioB("");
                setDataset(e.target.value);
              }}
              required
            >
              {datasets.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} · {d.row_count} customers
                </option>
              ))}
            </select>
          </div>
        </div>
        <button
          type="button"
          className="text-button upload-another"
          onClick={onUpload}
          disabled={busy}
        >
          <Plus size={15} />
          Upload another dataset
        </button>
        <p className="caption">
          The first uploaded question in each variant is suggested below. Review
          and edit these into one complete scenario per variant. Use separate
          evaluations for unrelated experiments.
        </p>
        <div className="form-grid">
          <div>
            <label className="field-label" htmlFor="scenario-a">
              Variant A · Question or experience
            </label>
            <textarea
              id="scenario-a"
              value={scenarioA}
              onChange={(e) => setScenarioA(e.target.value)}
              minLength={5}
              maxLength={10000}
              required
              disabled={loading}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="scenario-b">
              Variant B · Question or experience
            </label>
            <textarea
              id="scenario-b"
              value={scenarioB}
              onChange={(e) => setScenarioB(e.target.value)}
              minLength={5}
              maxLength={10000}
              required
              disabled={loading}
            />
          </div>
        </div>
        <label className="field-label" htmlFor="audience">
          Audience / synthetic persona population
        </label>
        <textarea
          id="audience"
          placeholder="Describe the target customer base using pre-decision information: needs, demographics, devices, purchasing context…"
          value={audience}
          onChange={(e) => setAudience(e.target.value)}
          minLength={5}
          maxLength={5000}
          required
        />
        <label className="field-label" htmlFor="population-size">
          Synthetic people per variant
        </label>
        <input
          id="population-size"
          type="number"
          value={size}
          onChange={(e) => setSize(e.target.valueAsNumber)}
          min={10}
          max={10000}
          step={1}
          required
        />
        <p className="caption">
          A and B use the same audience definition and sample size. Actual
          customer responses and conversion labels are excluded from simulation
          requests.
        </p>
        {error ? (
          <p className="alert error" role="alert">
            {error}
          </p>
        ) : null}
        <div className="modal-actions">
          <button
            type="button"
            className="button"
            onClick={onClose}
            disabled={busy}
          >
            Cancel
          </button>
          <button
            className="button primary"
            disabled={busy || loading || !dataset || !name.trim()}
          >
            {busy || loading ? (
              <LoaderCircle size={16} className="spin" />
            ) : (
              <ArrowRight size={16} />
            )}
            {busy
              ? "Starting…"
              : loading
                ? "Loading dataset…"
                : "Start simulation"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
