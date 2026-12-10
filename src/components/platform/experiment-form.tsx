"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { LoaderCircle } from "lucide-react";
import { api } from "../web-api";
import { configurations, PageTitle } from "./shared";
import { ImportDialog } from "./import-dialog";
import type { ExperimentRecord } from "@/evaluation/domain";

export function ExperimentForm() {
  const router = useRouter(),
    [truth, setTruth] = useState(true),
    [evaluate, setEvaluate] = useState(true),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [importOpen, setImportOpen] = useState(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget),
      value = (k: string) => String(form.get(k) || "").trim();
    const arm = (id: "a" | "b") => ({
      description: value(`description_${id}`),
      url: value(`url_${id}`) || null,
      actual: truth
        ? {
            participants: Number(value(`participants_${id}`)),
            conversions: Number(value(`conversions_${id}`)),
          }
        : null,
    });
    const body = {
      name: value("name"),
      description: value("description"),
      product_context: value("product_context"),
      audience: value("audience"),
      conversion_objective: value("objective"),
      variant_a: arm("a"),
      variant_b: arm("b"),
      start_date: value("start_date") || null,
      end_date: value("end_date") || null,
    };
    try {
      const { experiment } = await api<{ experiment: ExperimentRecord }>(
        "/api/experiments",
        { method: "POST", body: JSON.stringify(body) },
      );
      let run = "";
      if (evaluate) {
        try {
          const result = await api<{ id: string }>(
            `/api/experiments/${experiment.id}`,
            {
              method: "POST",
              body: JSON.stringify({
                configuration_id: value("configuration"),
                seed: 42,
                request_key: crypto.randomUUID(),
              }),
            },
          );
          run = `?run=${result.id}`;
        } catch {
          router.push(`/experiments/${experiment.id}?notice=queue-failed`);
          return;
        }
      }
      router.push(`/experiments/${experiment.id}${run}`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <PageTitle
        title="Create experiment"
        description="Define the A/B experience and observed results. Ground truth stays in the evaluation layer."
        actions={
          <button className="button" onClick={() => setImportOpen(true)}>
            Upload CSV or JSON
          </button>
        }
      />
      <form className="experiment-form" onSubmit={(e) => void submit(e)}>
        <section className="form-section">
          <h2>Experiment context</h2>
          <div className="form-grid">
            <label>
              Experiment name
              <input
                name="name"
                minLength={3}
                maxLength={120}
                placeholder="e.g. Simplified checkout"
                required
              />
            </label>
            <label>
              Conversion objective
              <input
                name="objective"
                minLength={3}
                maxLength={2000}
                placeholder="e.g. Completed purchase within 7 days"
                required
              />
            </label>
          </div>
          <label>
            Product or client context
            <textarea
              name="product_context"
              minLength={3}
              maxLength={5000}
              placeholder="Describe the product and decision being tested."
              required
            />
          </label>
          <label>
            Description <span className="optional">Optional</span>
            <textarea
              name="description"
              maxLength={5000}
              placeholder="Hypothesis and relevant experiment context."
            />
          </label>
          <label>
            Target audience or population reference{" "}
            <span className="optional">Optional</span>
            <textarea
              name="audience"
              maxLength={5000}
              placeholder="Audience characteristics or a reference understood by your simulation service."
            />
          </label>
          <div className="form-grid">
            <label>
              Start date <span className="optional">Optional</span>
              <input name="start_date" type="date" />
            </label>
            <label>
              End date <span className="optional">Optional</span>
              <input name="end_date" type="date" />
            </label>
          </div>
        </section>
        <section className="form-section">
          <div className="section-heading">
            <div>
              <h2>Variants & human results</h2>
              <p>
                Use the same conversion objective and observation window for A
                and B.
              </p>
            </div>
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={truth}
                onChange={(e) => setTruth(e.target.checked)}
              />
              Human results available
            </label>
          </div>
          {!truth ? (
            <p className="platform-alert info">
              This will be a prediction-only experiment. Prediction errors,
              winner agreement and benchmark metrics require actual human
              results.
            </p>
          ) : null}
          <div className="variant-form-grid">
            {(["a", "b"] as const).map((id) => (
              <fieldset key={id}>
                <legend>Variant {id.toUpperCase()}</legend>
                <label>
                  Variant {id.toUpperCase()} description
                  <textarea
                    name={`description_${id}`}
                    minLength={5}
                    maxLength={10000}
                    required
                    placeholder="Describe the experience shown to customers."
                  />
                </label>
                <label>
                  Variant {id.toUpperCase()} URL{" "}
                  <span className="optional">
                    Optional; stored, not fetched
                  </span>
                  <input
                    name={`url_${id}`}
                    type="url"
                    placeholder="https://example.com/variant"
                  />
                </label>
                {truth ? (
                  <div className="form-grid">
                    <label>
                      Human participants {id.toUpperCase()}
                      <input
                        name={`participants_${id}`}
                        type="number"
                        min={1}
                        max={1000000000}
                        step={1}
                        required
                      />
                    </label>
                    <label>
                      Human conversions {id.toUpperCase()}
                      <input
                        name={`conversions_${id}`}
                        type="number"
                        min={0}
                        max={1000000000}
                        step={1}
                        required
                      />
                    </label>
                  </div>
                ) : null}
              </fieldset>
            ))}
          </div>
        </section>
        <section className="form-section">
          <h2>Simulation</h2>
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={evaluate}
              onChange={(e) => setEvaluate(e.target.checked)}
            />
            Run a mock evaluation after saving
          </label>
          {evaluate ? (
            <label>
              Simulation configuration
              <select name="configuration" defaultValue="reference-v1">
                {configurations.map((c) => (
                  <option value={c.id} key={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <p className="caption">
            The credential-free stub returns aggregate rates. It does not
            generate personas or perform LLM inference.
          </p>
        </section>
        {error ? (
          <div className="platform-alert error" role="alert">
            {error}
          </div>
        ) : null}
        <div className="form-submit">
          <Link className="button" href="/experiments">
            Cancel
          </Link>
          <button className="button primary" disabled={busy}>
            {busy ? <LoaderCircle size={16} className="spin" /> : null}
            {busy
              ? "Saving experiment…"
              : evaluate
                ? "Create & evaluate"
                : "Create experiment"}
          </button>
        </div>
      </form>
      {importOpen ? (
        <ImportDialog onClose={() => setImportOpen(false)} />
      ) : null}
    </>
  );
}
