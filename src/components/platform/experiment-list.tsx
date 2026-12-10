"use client";
import { useState } from "react";
import Link from "next/link";
import {
  CreationActions,
  DataState,
  DateFilters,
  NoData,
  PageTitle,
  StateBadge,
  usePlatform,
  ConfigurationName,
} from "./shared";
import { ImportDialog } from "./import-dialog";
import { percent } from "@/lib/format";
export function ExperimentList() {
  const { data, error, refresh } = usePlatform(),
    [upload, setUpload] = useState(false),
    [search, setSearch] = useState(""),
    [from, setFrom] = useState(""),
    [to, setTo] = useState(""),
    [status, setStatus] = useState("all");
  const filtered =
    data?.experiments
      .filter(
        (e) =>
          `${e.name} ${e.product_context} ${e.description}`
            .toLowerCase()
            .includes(search.toLowerCase()) &&
          (!from || e.occurred_on >= from) &&
          (!to || e.occurred_on <= to),
      )
      .filter((e) => {
        const latest = data.runs.find((r) => r.experiment_id === e.id);
        return (
          status === "all" ||
          (status === "none" ? !latest : latest?.status === status)
        );
      }) || [];
  return (
    <>
      <PageTitle
        title="Experiments"
        description="Observed A/B tests, simulation runs and conversion evaluation reports."
        actions={<CreationActions onImport={() => setUpload(true)} />}
      />
      <div className="platform-filterbar">
        <label className="search-label">
          Search
          <input
            aria-label="Search experiments"
            placeholder="Search experiments or context…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <label>
          Status
          <select
            aria-label="Experiment status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="all">All statuses</option>
            <option value="completed">Completed</option>
            <option value="queued">Queued</option>
            <option value="running">Running</option>
            <option value="partial">Partial failure</option>
            <option value="failed">Failed</option>
            <option value="none">Not evaluated</option>
          </select>
        </label>
        <DateFilters {...{ from, to, setFrom, setTo }} />
      </div>
      {!data ? (
        <DataState error={error} onRetry={() => void refresh()} />
      ) : filtered.length ? (
        <div className="table-scroll platform-table-wrap">
          <table className="experiment-table">
            <thead>
              <tr>
                <th>Experiment</th>
                <th>Actual A</th>
                <th>Actual B</th>
                <th>Latest configuration</th>
                <th>Status</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((e) => {
                const run = data.runs.find((r) => r.experiment_id === e.id);
                return (
                  <tr key={e.id}>
                    <td>
                      <Link href={`/experiments/${e.id}`}>{e.name}</Link>
                      <small>
                        {e.source === "demo" ? "Fictional demo · " : ""}
                        {e.conversion_objective}
                      </small>
                    </td>
                    <td>
                      {e.variant_a.actual
                        ? percent(
                            e.variant_a.actual.conversions /
                              e.variant_a.actual.participants,
                          )
                        : "Not provided"}
                    </td>
                    <td>
                      {e.variant_b.actual
                        ? percent(
                            e.variant_b.actual.conversions /
                              e.variant_b.actual.participants,
                          )
                        : "Not provided"}
                    </td>
                    <td>
                      {run ? (
                        <ConfigurationName id={run.configuration_id} />
                      ) : (
                        "—"
                      )}
                    </td>
                    <td>
                      <StateBadge run={run} />
                    </td>
                    <td>{e.occurred_on}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <NoData
          title={
            data.experiments.length
              ? "No matching experiments"
              : "Create your first experiment"
          }
        >
          <p>
            {data.experiments.length
              ? "Adjust your search, status or date filters."
              : "Enter aggregate human results manually, or import the CSV/JSON template."}
          </p>
          <Link className="button primary" href="/experiments/new">
            Create experiment
          </Link>
        </NoData>
      )}
      <p className="method-note">
        {filtered.length} experiments · Rates use human participant counts.
        Dates use experiment end date, then start date, then creation date.
      </p>
      {upload ? (
        <ImportDialog
          onClose={() => setUpload(false)}
          onSaved={() => void refresh()}
        />
      ) : null}
    </>
  );
}
