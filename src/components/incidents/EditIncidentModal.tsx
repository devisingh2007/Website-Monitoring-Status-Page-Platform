"use client";

import { RefreshCw, Save, X } from "lucide-react";
import type { IncidentSeverity } from "@/types/incident";

interface EditIncidentModalProps {
  error: string;
  editLoading: boolean;
  editTitle: string;
  editDescription: string;
  editSeverity: IncidentSeverity;
  onTitleChange: (value: string) => void;
  onDescriptionChange: (value: string) => void;
  onSeverityChange: (value: IncidentSeverity) => void;
  onClose: () => void;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
}

/**
 * Renders the modal dialog for editing incident metadata.
 */
export default function EditIncidentModal({
  error,
  editLoading,
  editTitle,
  editDescription,
  editSeverity,
  onTitleChange,
  onDescriptionChange,
  onSeverityChange,
  onClose,
  onSubmit,
}: EditIncidentModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !editLoading) {
          onClose();
        }
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-incident-title"
        className="w-full max-w-xl rounded-lg bg-white p-5 shadow-xl sm:p-6"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="edit-incident-title"
              className="text-lg font-semibold text-slate-900"
            >
              Edit incident
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Update the incident details.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={editLoading}
            aria-label="Close edit incident dialog"
            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        <form onSubmit={onSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="edit-incident-title-input"
              className="block text-sm font-medium text-slate-700"
            >
              Title
            </label>
            <input
              id="edit-incident-title-input"
              value={editTitle}
              onChange={(event) => onTitleChange(event.target.value)}
              required
              minLength={3}
              maxLength={150}
              className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label
              htmlFor="edit-incident-description"
              className="block text-sm font-medium text-slate-700"
            >
              Description
            </label>
            <textarea
              id="edit-incident-description"
              value={editDescription}
              onChange={(event) => onDescriptionChange(event.target.value)}
              required
              minLength={3}
              maxLength={1000}
              rows={5}
              className="mt-1.5 w-full resize-y rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label
              htmlFor="edit-incident-severity"
              className="block text-sm font-medium text-slate-700"
            >
              Severity
            </label>
            <select
              id="edit-incident-severity"
              value={editSeverity}
              onChange={(event) =>
                onSeverityChange(event.target.value as IncidentSeverity)
              }
              className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm capitalize text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            >
              {(["minor", "major", "critical"] as const).map((severity) => (
                <option key={severity} value={severity}>
                  {severity}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={editLoading}
              className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={editLoading}
              className="inline-flex items-center justify-center gap-2 rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {editLoading ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {editLoading ? "Saving..." : "Save changes"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
