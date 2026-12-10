"use client";
import Link from "next/link";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  BarChart3,
  CircleAlert,
  Database,
  Download,
  FileSpreadsheet,
  FlaskConical,
  Laptop,
  LoaderCircle,
  Plus,
  RefreshCw,
  Upload,
  X,
} from "lucide-react";
import type { Customer, Dataset, Run, RunDetail } from "@/lib/types";
import { Empty, Modal, Status } from "./ui";
import { PreviewTable, UploadModal } from "./upload";
import { Results } from "./results";
import { api } from "./web-api";
import { RunModal } from "./run-modal";
import { DEMO_RUN_ID } from "@/lib/demo-ids";

export function Dashboard() {
  const [view, setView] = useState<"evaluations" | "datasets">("evaluations");
  const [datasets, setDatasets] = useState<Dataset[]>([]),
    [runs, setRuns] = useState<Run[]>([]);
  const [selected, setSelected] = useState(""),
    [rawDetail, setDetail] = useState<RunDetail | null>(null);
  const [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [sampleBusy, setSampleBusy] = useState(false),
    [revision, setRevision] = useState(0);
  const [uploadOpen, setUploadOpen] = useState(false),
    [runOpen, setRunOpen] = useState(false),
    [datasetChoice, setDatasetChoice] = useState("");
  const [preview, setPreview] = useState<{
    dataset: Dataset;
    preview: Customer[];
  } | null>(null);
  const initial = useRef(true);
  const refresh = useCallback(async () => {
    const [ds, rs] = await Promise.all([
      api<Dataset[]>("/api/datasets"),
      api<Run[]>("/api/runs"),
    ]);
    setDatasets(ds);
    setRuns(rs);
    if (initial.current) {
      let previous = "";
      try {
        previous = localStorage.getItem("jurny.selected-run.v2") || "";
      } catch {
        /* storage may be disabled */
      }
      setSelected(
        rs.some((r) => r.id === previous)
          ? previous
          : rs.find((r) => r.id === DEMO_RUN_ID)?.id || rs[0]?.id || "",
      );
      initial.current = false;
    }
    return { ds, rs };
  }, []);
  useEffect(() => {
    let active = true;
    Promise.all([api<Dataset[]>("/api/datasets"), api<Run[]>("/api/runs")])
      .then(([ds, rs]) => {
        if (!active) return;
        setDatasets(ds);
        setRuns(rs);
        let previous = "";
        try {
          previous = localStorage.getItem("jurny.selected-run.v2") || "";
        } catch {}
        setSelected(
          rs.some((r) => r.id === previous)
            ? previous
            : rs.find((r) => r.id === DEMO_RUN_ID)?.id || rs[0]?.id || "",
        );
        initial.current = false;
      })
      .catch((e) => {
        if (active) setError(e.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refresh]);
  useEffect(() => {
    if (!selected) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    try {
      localStorage.setItem("jurny.selected-run.v2", selected);
    } catch {
      /* optional persistence */
    }
    async function poll() {
      try {
        const data = await api<RunDetail>(`/api/runs/${selected}`, {
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        setDetail(data);
        setRuns((previous) =>
          previous.map((r) => (r.id === data.run.id ? data.run : r)),
        );
        if (data.run.status === "running" || data.run.status === "queued")
          timer = setTimeout(poll, 1000);
      } catch (e) {
        if (!controller.signal.aborted) {
          setError((e as Error).message);
          timer = setTimeout(poll, 4000);
        }
      }
    }
    void poll();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [selected, revision]);
  async function startSample() {
    setSampleBusy(true);
    setError("");
    try {
      const { id } = await api<{ id: string }>("/api/demo", { method: "POST" });
      await refresh();
      setView("evaluations");
      setSelected(id);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSampleBusy(false);
    }
  }
  async function showDataset(dataset: Dataset) {
    try {
      setPreview(await api(`/api/datasets/${dataset.id}`));
    } catch (e) {
      setError((e as Error).message);
    }
  }
  const detail = rawDetail?.run.id === selected ? rawDetail : null;
  const active =
    detail?.run.status === "queued" || detail?.run.status === "running";
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link className="brand" href="/" aria-label="Jurny overview">
          <Image
            src="/brand/jurny-logo.png"
            width={1418}
            height={491}
            alt="Jurny"
            unoptimized
            style={{ width: 136, height: "auto" }}
          />
        </Link>
        <div className="workspace-label">Evaluation workspace</div>
        <nav aria-label="Workspace">
          <button
            className={view === "evaluations" ? "selected" : ""}
            onClick={() => setView("evaluations")}
          >
            <BarChart3 size={19} />
            Evaluations
          </button>
          <button
            className={view === "datasets" ? "selected" : ""}
            onClick={() => setView("datasets")}
          >
            <Database size={19} />
            Datasets<span className="nav-count">{datasets.length}</span>
          </button>
        </nav>
        <div className="local-workspace">
          <Laptop size={17} />
          <span>
            Local workspace<small>Population evaluation</small>
          </span>
        </div>
      </aside>
      <main>
        <div className="topbar">
          <span>
            Workspace <span className="breadcrumb-slash">/</span>{" "}
            <strong>
              {view === "evaluations" ? "Evaluations" : "Datasets"}
            </strong>
          </span>
          <span className="adapter-label">
            <span className="status-dot" />
            {detail?.run.config.mode === "http" ? "Black-box API" : "API stub"}
          </span>
        </div>
        <header className="page-heading">
          <div>
            <h1>
              {view === "evaluations"
                ? "A/B conversion evaluation"
                : "Customer datasets"}
            </h1>
            <p>
              {view === "evaluations"
                ? "Compare synthetic population behavior with observed customer conversion."
                : "Manage the observed customer data behind your evaluations."}
            </p>
          </div>
          <div className="heading-actions">
            <a className="button" href="/api/template">
              <Download size={16} />
              Download template
            </a>
            <button
              className="button primary"
              onClick={() => {
                setDatasetChoice(datasets[0]?.id || "");
                if (datasets.length) setRunOpen(true);
                else setUploadOpen(true);
              }}
            >
              <Plus size={16} />
              New evaluation
            </button>
          </div>
        </header>
        {error ? (
          <div className="alert error global-error" role="alert">
            <CircleAlert size={18} />
            <span>{error}</span>
            <button
              className="text-button"
              onClick={() => {
                setError("");
                setRevision((n) => n + 1);
                void refresh().catch((e) => setError(e.message));
              }}
            >
              Retry
            </button>
            <button
              className="icon-button"
              aria-label="Dismiss error"
              onClick={() => setError("")}
            >
              <X size={16} />
            </button>
          </div>
        ) : null}
        <section className="upload-strip">
          <div>
            <h2>Start with your customer data</h2>
            <p>
              Upload questions, customer responses and conversion outcomes for A
              and B.
            </p>
          </div>
          <div>
            <button className="button" onClick={() => setUploadOpen(true)}>
              <Upload size={16} />
              Upload CSV
            </button>
            <button
              className="button"
              onClick={() => void startSample()}
              disabled={sampleBusy}
            >
              {sampleBusy ? <LoaderCircle size={16} className="spin" /> : null}
              {sampleBusy ? "Opening demo…" : "Open demo evaluation"}
            </button>
          </div>
        </section>
        <div className="demo-info">
          <span>
            <strong>Ready-to-use demo</strong> · 240 example customer
            observations · Standard vs free shipping
          </span>
          <a href="/api/demo">
            <Download size={14} />
            Download demo CSV
          </a>
        </div>
        <ol className="workflow-bar" aria-label="Evaluation workflow">
          <li>
            <span>1</span>Upload observed results
          </li>
          <li>
            <span>2</span>Describe A & B
          </li>
          <li>
            <span>3</span>Simulate an audience
          </li>
          <li>
            <span>4</span>Compare conversion
          </li>
        </ol>
        {detail?.run.source === "sample" && view === "evaluations" ? (
          <p className="demo-disclosure">
            Demo dataset · Observed responses and outcomes are illustrative
            fixtures. The simulator uses an independent synthetic population.
          </p>
        ) : null}
        {view === "datasets" ? (
          <section className="dataset-section">
            <div className="section-heading">
              <h2>Saved datasets</h2>
              <span className="caption">{datasets.length} datasets</span>
            </div>
            {datasets.length ? (
              <div className="table-scroll bordered">
                <table className="dataset-table">
                  <thead>
                    <tr>
                      <th>Dataset</th>
                      <th>Customers</th>
                      <th>Source</th>
                      <th>Uploaded</th>
                      <th>
                        <span className="visually-hidden">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {datasets.map((d) => (
                      <tr key={d.id}>
                        <td>
                          <button
                            className="dataset-name"
                            onClick={() => void showDataset(d)}
                          >
                            <FileSpreadsheet size={18} />
                            {d.name}
                          </button>
                        </td>
                        <td>{d.row_count.toLocaleString()}</td>
                        <td>
                          {d.source === "sample" ? "Sample data" : "CSV upload"}
                        </td>
                        <td>{new Date(d.created_at).toLocaleDateString()}</td>
                        <td>
                          <button
                            className="text-button"
                            onClick={() => {
                              setDatasetChoice(d.id);
                              setRunOpen(true);
                            }}
                          >
                            Evaluate
                            <ArrowRight size={15} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <Empty
                icon={<Database size={26} />}
                title="Your datasets will appear here"
              >
                Upload customer outcomes or try the sample dataset to get
                started.
              </Empty>
            )}
          </section>
        ) : (
          <section className="evaluation-section">
            <div className="overview-heading">
              <h2>Evaluation overview</h2>
              {runs.length ? (
                <div className="run-controls">
                  <select
                    aria-label="Select evaluation"
                    value={selected}
                    onChange={(e) => {
                      setSelected(e.target.value);
                      setError("");
                    }}
                  >
                    {runs.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} · {new Date(r.created_at).toLocaleString()}
                      </option>
                    ))}
                  </select>
                  {detail ? <Status status={detail.run.status} /> : null}
                  <button
                    className="icon-button"
                    aria-label="Refresh evaluation"
                    onClick={() => setRevision((n) => n + 1)}
                  >
                    <RefreshCw size={16} />
                  </button>
                </div>
              ) : null}
            </div>
            {loading || (selected && !detail) ? (
              <div className="loading" role="status">
                <LoaderCircle size={24} className="spin" />
                <p>Loading evaluations…</p>
              </div>
            ) : detail ? (
              <>
                {active ? (
                  <div className="run-progress" role="status">
                    <div>
                      <LoaderCircle size={16} className="spin" />
                      <strong>
                        {detail.run.status === "queued"
                          ? "Waiting for the evaluation worker"
                          : "Simulating synthetic populations"}
                      </strong>
                      <span>{detail.run.processed} / 2 variants</span>
                    </div>
                    <progress
                      value={detail.run.processed}
                      max={2}
                      aria-label="Evaluation progress"
                    />
                    {detail.run.status === "queued" ? (
                      <p>
                        The run is saved and will start when the worker is
                        available.
                      </p>
                    ) : null}
                  </div>
                ) : null}
                {detail.run.failures ? (
                  <div className="alert warning">
                    <CircleAlert size={18} />
                    <span>
                      {detail.run.failures} variant simulations failed after
                      retries. A failed request is not a non-conversion. Start
                      another evaluation to retry.
                    </span>
                    <button
                      className="text-button"
                      onClick={() => {
                        setDatasetChoice(detail.run.dataset_id);
                        setRunOpen(true);
                      }}
                    >
                      Run again
                    </button>
                  </div>
                ) : null}
                <Results data={detail} />
              </>
            ) : (
              <Empty
                icon={<FlaskConical size={28} />}
                title="Your first evaluation starts here"
              >
                Upload an A/B experiment with observed conversion outcomes, then
                simulate how a synthetic audience responds to the same variants.
                <button
                  className="button primary"
                  onClick={() => setUploadOpen(true)}
                >
                  <Upload size={16} />
                  Upload customer data
                </button>
                <button
                  className="text-button"
                  disabled={sampleBusy}
                  onClick={() => void startSample()}
                >
                  Open the demo experiment
                  <ArrowRight size={15} />
                </button>
              </Empty>
            )}
          </section>
        )}
        <footer>
          <span>Independent take-home prototype</span>
          Jurny
          <span>
            Conversion rates are compared within each uploaded variant.
            Synthetic and observed cohorts are compared at the population level.
          </span>
        </footer>
      </main>
      {uploadOpen ? (
        <UploadModal
          onClose={() => setUploadOpen(false)}
          onSaved={(d) => {
            setDatasets((prev) => [d, ...prev]);
            setUploadOpen(false);
            setDatasetChoice(d.id);
            setRunOpen(true);
          }}
        />
      ) : null}
      {runOpen ? (
        <RunModal
          datasets={datasets}
          initialDataset={datasetChoice}
          onClose={() => setRunOpen(false)}
          onUpload={() => {
            setRunOpen(false);
            setUploadOpen(true);
          }}
          onCreated={async (id) => {
            setRunOpen(false);
            await refresh();
            setSelected(id);
            setView("evaluations");
          }}
        />
      ) : null}
      {preview ? (
        <Modal
          title={preview.dataset.name}
          wide
          onClose={() => setPreview(null)}
        >
          <p className="modal-description">
            {preview.dataset.row_count.toLocaleString()} customers · Immutable
            dataset · Preview of the first {preview.preview.length} rows
          </p>
          <PreviewTable rows={preview.preview} />
          <div className="modal-actions">
            <button className="button" onClick={() => setPreview(null)}>
              Close
            </button>
            <button
              className="button primary"
              onClick={() => {
                setDatasetChoice(preview.dataset.id);
                setPreview(null);
                setRunOpen(true);
              }}
            >
              New evaluation
              <ArrowRight size={16} />
            </button>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
