"use client";
import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Download, Search } from "lucide-react";
import type { ObservedCustomer } from "@/lib/types";
export function ObservedTable({
  rows,
  runId,
}: {
  rows: ObservedCustomer[];
  runId: string;
}) {
  const [search, setSearch] = useState(""),
    [variant, setVariant] = useState("all"),
    [outcome, setOutcome] = useState("all"),
    [page, setPage] = useState(0);
  const filtered = useMemo(
    () =>
      rows.filter(
        (r) =>
          (variant === "all" || r.variant === variant) &&
          (outcome === "all" || String(r.converted) === outcome) &&
          `${r.customer_id} ${r.question} ${r.customer_response || ""} ${r.input}`
            .toLowerCase()
            .includes(search.toLowerCase()),
      ),
    [rows, search, variant, outcome],
  );
  const pages = Math.max(1, Math.ceil(filtered.length / 10)),
    current = Math.min(page, pages - 1);
  return (
    <section className="predictions">
      <div className="section-heading">
        <div>
          <h2>Observed customer responses</h2>
          <p className="caption">
            Uploaded ground truth. Synthetic people are evaluated as a separate
            population.
          </p>
        </div>
        <a className="button" href={`/api/runs/${runId}/export?kind=customers`}>
          <Download size={16} />
          Export responses
        </a>
      </div>
      <div className="filters">
        <label className="search-field">
          <Search size={16} />
          <input
            aria-label="Search customers"
            placeholder="Search questions or responses…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
          />
        </label>
        <select
          aria-label="Filter by variant"
          value={variant}
          onChange={(e) => {
            setVariant(e.target.value);
            setPage(0);
          }}
        >
          <option value="all">All variants</option>
          <option>A</option>
          <option>B</option>
        </select>
        <select
          aria-label="Filter by outcome"
          value={outcome}
          onChange={(e) => {
            setOutcome(e.target.value);
            setPage(0);
          }}
        >
          <option value="all">All outcomes</option>
          <option value="1">Converted</option>
          <option value="0">Did not convert</option>
        </select>
      </div>
      <div className="table-scroll bordered">
        <table className="customer-table">
          <thead>
            <tr>
              <th>Customer ID</th>
              <th>Variant</th>
              <th>Question / experience</th>
              <th>Customer response</th>
              <th>Actual outcome</th>
            </tr>
          </thead>
          <tbody>
            {filtered.slice(current * 10, (current + 1) * 10).map((r) => (
              <tr key={r.id}>
                <td className="mono">{r.customer_id}</td>
                <td>
                  <span
                    className={`variant-tag variant-${r.variant.toLowerCase()}`}
                  >
                    {r.variant}
                  </span>
                </td>
                <td className="context-cell">
                  {r.question}
                  {r.input && r.input !== r.question ? (
                    <small>{r.input}</small>
                  ) : null}
                </td>
                <td className="response-cell">
                  {r.customer_response || (
                    <span className="muted">Not provided in legacy CSV</span>
                  )}
                </td>
                <td>
                  <span className={r.converted ? "converted" : "muted"}>
                    {r.converted ? "Converted" : "Did not convert"}
                  </span>
                </td>
              </tr>
            ))}
            {!filtered.length ? (
              <tr>
                <td colSpan={5} className="no-results">
                  No customers match these filters.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
      <div className="pagination">
        <span>
          {filtered.length.toLocaleString()} customers
          {filtered.length
            ? ` · Showing ${current * 10 + 1}–${Math.min((current + 1) * 10, filtered.length)}`
            : ""}
        </span>
        <div>
          <button
            className="icon-button"
            aria-label="Previous page"
            disabled={current === 0}
            onClick={() => setPage(current - 1)}
          >
            <ChevronLeft size={17} />
          </button>
          <span>
            {current + 1} / {pages}
          </span>
          <button
            className="icon-button"
            aria-label="Next page"
            disabled={current + 1 >= pages}
            onClick={() => setPage(current + 1)}
          >
            <ChevronRight size={17} />
          </button>
        </div>
      </div>
    </section>
  );
}
