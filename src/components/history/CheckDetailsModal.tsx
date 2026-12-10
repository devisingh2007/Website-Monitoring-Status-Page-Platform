"use client";

import Link from "next/link";
import { ExternalLink, X } from "lucide-react";
import type { HistoryCheckEntry } from "@/lib/queries/history";

const MODAL_DATE_FORMATTER = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

function formatModalDate(date: string) {
  const parsed = new Date(date);
  return Number.isNaN(parsed.getTime())
    ? date
    : MODAL_DATE_FORMATTER.format(parsed);
}

interface CheckDetailsModalProps {
  selectedCheck: HistoryCheckEntry;
  onClose: () => void;
}

/**
 * Lazy-loaded modal displaying metadata and diagnostic output for one check execution.
 */
export default function CheckDetailsModal({
  selectedCheck,
  onClose,
}: CheckDetailsModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="check-detail-title"
        className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2
              id="check-detail-title"
              className="text-lg font-bold text-slate-900"
            >
              Check Execution Details
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              ID: {selectedCheck._id}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close check details"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X size={18} />
          </button>
        </div>

        <div className="mt-5 space-y-4 text-sm">
          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-xl bg-slate-50 p-3.5">
              <p className="text-xs font-medium text-slate-500">Status</p>
              <p
                className={`mt-1 font-semibold capitalize ${
                  selectedCheck.status === "success"
                    ? "text-emerald-700"
                    : "text-red-700"
                }`}
              >
                {selectedCheck.status}
              </p>
            </div>

            <div className="rounded-xl bg-slate-50 p-3.5">
              <p className="text-xs font-medium text-slate-500">
                HTTP Status Code
              </p>
              <p className="mt-1 font-semibold text-slate-900">
                {selectedCheck.statusCode ?? "N/A"}
              </p>
            </div>

            <div className="rounded-xl bg-slate-50 p-3.5">
              <p className="text-xs font-medium text-slate-500">
                Response Time
              </p>
              <p className="mt-1 font-semibold text-slate-900">
                {selectedCheck.responseTime !== null
                  ? `${selectedCheck.responseTime} ms`
                  : "N/A"}
              </p>
            </div>

            <div className="rounded-xl bg-slate-50 p-3.5">
              <p className="text-xs font-medium text-slate-500">Checked At</p>
              <p className="mt-1 font-semibold text-slate-900">
                {formatModalDate(selectedCheck.checkedAt)}
              </p>
            </div>
          </div>

          {selectedCheck.monitorId && (
            <div className="rounded-xl border border-slate-200 p-4">
              <p className="text-xs font-medium text-slate-500">Monitor</p>
              <p className="mt-1 font-semibold text-slate-900">
                {selectedCheck.monitorId.name}
              </p>
              <p className="mt-1 break-all text-xs text-slate-500">
                {selectedCheck.monitorId.url}
              </p>
            </div>
          )}

          <div>
            <p className="text-xs font-medium text-slate-500">
              Response / Error Message
            </p>
            <div
              className={`mt-1.5 rounded-xl border p-3.5 text-sm ${
                selectedCheck.errorMessage
                  ? "border-red-200 bg-red-50 text-red-800"
                  : "border-emerald-200 bg-emerald-50 text-emerald-800"
              }`}
            >
              {selectedCheck.errorMessage ||
                "Endpoint responded within expected parameters."}
            </div>
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-2.5 border-t border-slate-100 pt-4">
          {selectedCheck.monitorId && (
            <Link
              href={`/monitors/${selectedCheck.monitorId._id}`}
              onClick={onClose}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold !text-white hover:bg-blue-700"
            >
              Open Monitor
              <ExternalLink size={14} />
            </Link>
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Close
          </button>
        </div>
      </section>
    </div>
  );
}
