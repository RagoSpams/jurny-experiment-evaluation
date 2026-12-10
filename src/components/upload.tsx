"use client";
import { useRef, useState } from "react";
import { FileCheck2, FileUp, LoaderCircle } from "lucide-react";
import type { Customer, Dataset } from "@/lib/types";
import { Modal } from "./ui";
import { api } from "./web-api";
export function PreviewTable({ rows }: { rows: Customer[] }) {
  return (
    <div className="table-scroll bordered">
      <table className="preview-table">
        <thead>
          <tr>
            <th>Customer ID</th>
            <th>Variant</th>
            <th>Question / experience</th>
            <th>Customer response</th>
            <th>Converted</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.customer_id}>
              <td className="mono">{row.customer_id}</td>
              <td>{row.variant}</td>
              <td className="context-cell">{row.question}</td>
              <td className="response-cell">
                {row.customer_response || "Not provided (legacy CSV)"}
              </td>
              <td>{row.converted}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function UploadModal({
  onClose,
  onSaved,
}: {
  onClose: () => void;
  onSaved: (dataset: Dataset) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [csv, setCsv] = useState(""),
    [name, setName] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [dragging, setDragging] = useState(false);
  const [preview, setPreview] = useState<{
    preview: Customer[];
    row_count: number;
    counts: { A: number; B: number };
  } | null>(null);
  async function load(file?: File) {
    if (!file || busy) return;
    setError("");
    setPreview(null);
    setCsv("");
    if (!file.name.toLowerCase().endsWith(".csv")) {
      setError("Choose a .csv file.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("CSV exceeds the 5 MB limit.");
      return;
    }
    setBusy(true);
    try {
      const contents = await file.text();
      const datasetName = file.name.replace(/\.csv$/i, "").slice(0, 120);
      const result = await api<typeof preview>("/api/datasets?preview=true", {
        method: "POST",
        body: JSON.stringify({ name: datasetName, csv: contents }),
      });
      setCsv(contents);
      setName(datasetName);
      setPreview(result);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }
  async function save() {
    setBusy(true);
    setError("");
    try {
      const result = await api<{ dataset: Dataset }>("/api/datasets", {
        method: "POST",
        body: JSON.stringify({ name, csv }),
      });
      onSaved(result.dataset);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal title="Upload customer data" onClose={onClose} wide>
      <p className="modal-description">
        One row per observed customer. Include both variants, the question or
        experience shown, the actual response and a binary conversion outcome.
        Define conversion consistently across A and B.
      </p>
      <input
        ref={fileRef}
        type="file"
        accept=".csv,text/csv"
        className="visually-hidden"
        aria-label="Customer CSV file"
        onChange={(e) => void load(e.target.files?.[0])}
      />
      <button
        className={`dropzone ${dragging ? "dragging" : ""}`}
        disabled={busy}
        onClick={() => fileRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void load(e.dataTransfer.files[0]);
        }}
      >
        {busy ? (
          <LoaderCircle size={28} className="spin" />
        ) : preview ? (
          <FileCheck2 size={28} />
        ) : (
          <FileUp size={28} />
        )}
        <strong>
          {busy
            ? "Validating customer data…"
            : preview
              ? "CSV validated · Choose another file"
              : "Choose a CSV or drop it here"}
        </strong>
        <span>Up to 10,000 customers · 5 MB maximum</span>
      </button>
      <div className="csv-format">
        <code>
          customer_id, variant, question, customer_response, converted
        </code>
        <div className="csv-links">
          <a href="/api/template">Download template</a>
          <a href="/api/demo">Download demo CSV</a>
        </div>
      </div>
      {error ? (
        <p className="alert error" role="alert">
          {error}
        </p>
      ) : null}
      {preview ? (
        <div className="preview-section">
          <label className="field-label" htmlFor="dataset-name">
            Dataset name
          </label>
          <input
            id="dataset-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={120}
          />
          <div className="preview-heading">
            <h3>Preview</h3>
            <span>
              {preview.row_count.toLocaleString()} customers · A:{" "}
              {preview.counts.A} · B: {preview.counts.B}
            </span>
          </div>
          <PreviewTable rows={preview.preview} />
          <p className="caption">
            Showing the first {preview.preview.length} rows. Responses and
            conversion labels are ground truth. They are never sent to the
            population simulator.
          </p>
        </div>
      ) : null}
      <div className="modal-actions">
        <button className="button" onClick={onClose}>
          Cancel
        </button>
        <button
          className="button primary"
          disabled={!preview || !name.trim() || busy}
          onClick={() => void save()}
        >
          {busy ? "Working…" : "Save dataset & continue"}
        </button>
      </div>
    </Modal>
  );
}
