"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FileUp, LoaderCircle } from "lucide-react";
import { Modal } from "../ui";
import { api } from "../web-api";
import type { ExperimentInput, ExperimentRecord } from "@/evaluation/domain";
import { percent } from "@/lib/format";

export function ImportDialog({
  onClose,
  onSaved,
}: {
  onClose: () => void;
  onSaved?: () => void;
}) {
  const router = useRouter(),
    file = useRef<HTMLInputElement>(null);
  const [records, setRecords] = useState<ExperimentInput[]>([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function load(selected?: File) {
    if (!selected) return;
    setRecords([]);
    setError("");
    if (!/\.(csv|json)$/i.test(selected.name)) {
      setError("Choose a CSV or JSON experiment file.");
      return;
    }
    if (selected.size > 2 * 1024 * 1024) {
      setError("Choose a file smaller than 2 MB.");
      return;
    }
    setBusy(true);
    try {
      const data = await api<{ records: ExperimentInput[] }>(
        "/api/experiments/import?preview=true",
        {
          method: "POST",
          body: JSON.stringify({
            format: selected.name.toLowerCase().endsWith(".json")
              ? "json"
              : "csv",
            contents: await selected.text(),
          }),
        },
      );
      setRecords(data.records);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
      if (file.current) file.current.value = "";
    }
  }
  async function save() {
    setBusy(true);
    setError("");
    try {
      const data = await api<{ experiments: ExperimentRecord[] }>(
        "/api/experiments/import",
        {
          method: "POST",
          body: JSON.stringify({
            format: "json",
            contents: JSON.stringify(records),
          }),
        },
      );
      onSaved?.();
      onClose();
      router.push(`/experiments/${data.experiments[0].id}`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title="Upload experiments"
      onClose={() => {
        if (!busy) onClose();
      }}
      wide
    >
      <p className="modal-description">
        One aggregate A/B experiment per record. Preview counts and conversion
        rates before anything is saved.
      </p>
      <input
        type="file"
        ref={file}
        className="visually-hidden"
        aria-label="Experiment file"
        accept=".csv,.json,text/csv,application/json"
        onChange={(e) => void load(e.target.files?.[0])}
      />
      <button
        className="dropzone"
        disabled={busy}
        onClick={() => file.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          void load(e.dataTransfer.files[0]);
        }}
      >
        {busy ? (
          <LoaderCircle className="spin" size={25} />
        ) : (
          <FileUp size={25} />
        )}
        <strong>
          {busy ? "Validating file…" : "Choose a CSV or JSON file"}
        </strong>
        <span>Up to 100 experiments · 2 MB</span>
      </button>
      <div className="import-links">
        <a href="/api/examples?format=csv&template=true">CSV template</a>
        <a href="/api/examples?format=json&template=true">JSON template</a>
        <a href="/api/examples?format=csv">Example experiments</a>
      </div>
      {error ? (
        <p className="platform-alert error" role="alert">
          {error} Identical imports are rejected; edit the preview name to
          create an intentional fictional copy.
        </p>
      ) : null}
      {records.length ? (
        <>
          <h3 className="preview-title">
            Validated preview · {records.length}{" "}
            {records.length === 1 ? "experiment" : "experiments"}
          </h3>
          <div className="table-scroll bordered">
            <table>
              <thead>
                <tr>
                  <th>Experiment name (editable)</th>
                  <th>Human A</th>
                  <th>Human B</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {records.map((r, i) => (
                  <tr key={i}>
                    <td>
                      <input
                        aria-label={`Imported name ${i + 1}`}
                        value={r.name}
                        maxLength={120}
                        onChange={(e) =>
                          setRecords((prev) =>
                            prev.map((r, j) =>
                              j === i ? { ...r, name: e.target.value } : r,
                            ),
                          )
                        }
                      />
                    </td>
                    <td>
                      {r.variant_a.actual
                        ? `${r.variant_a.actual.conversions}/${r.variant_a.actual.participants} · ${percent(r.variant_a.actual.conversions / r.variant_a.actual.participants)}`
                        : "Not provided"}
                    </td>
                    <td>
                      {r.variant_b.actual
                        ? `${r.variant_b.actual.conversions}/${r.variant_b.actual.participants} · ${percent(r.variant_b.actual.conversions / r.variant_b.actual.participants)}`
                        : "Not provided"}
                    </td>
                    <td>{r.end_date || r.start_date || "Upload date"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="caption">
            Examples are fictional. Imported experiments are saved first; choose
            a simulation configuration on the report page.
          </p>
        </>
      ) : null}
      <div className="modal-actions">
        <button className="button" disabled={busy} onClick={onClose}>
          Cancel
        </button>
        <button
          className="button primary"
          disabled={
            busy ||
            !records.length ||
            records.some((r) => r.name.trim().length < 3)
          }
          onClick={() => void save()}
        >
          {busy
            ? "Saving…"
            : `Import ${records.length || ""} ${records.length === 1 ? "experiment" : "experiments"}`}
        </button>
      </div>
    </Modal>
  );
}
