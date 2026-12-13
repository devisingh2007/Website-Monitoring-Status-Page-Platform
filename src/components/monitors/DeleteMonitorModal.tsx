"use client";

import { Loader2, Trash2, X } from "lucide-react";
import Modal from "@/components/ui/Modal";

interface DeleteMonitorModalProps {
  monitorName: string;
  monitorUrl: string;
  deleting: boolean;
  deleteError: string;
  onClose: () => void;
  onConfirm: () => void;
}

export default function DeleteMonitorModal({
  monitorName,
  monitorUrl,
  deleting,
  deleteError,
  onClose,
  onConfirm,
}: DeleteMonitorModalProps) {
  return (
    <Modal
      onClose={onClose}
      titleId="delete-monitor-dialog-title"
      zIndexClassName="z-[100]"
      closeDisabled={deleting}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-red-50 p-3 text-red-600">
            <Trash2 size={22} aria-hidden="true" />
          </div>

          <h2
            id="delete-monitor-dialog-title"
            className="text-lg font-bold text-slate-900"
          >
            Delete Monitor?
          </h2>
        </div>

        <button
          type="button"
          disabled={deleting}
          onClick={onClose}
          className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 disabled:opacity-50"
          aria-label="Close dialog"
        >
          <X size={19} aria-hidden="true" />
        </button>
      </div>

      <div className="mt-5 rounded-lg border border-red-100 bg-red-50 p-4">
        <p className="text-sm text-red-800">
          You are about to permanently delete:
        </p>

        <p className="mt-2 font-semibold text-red-900">{monitorName}</p>

        <p className="mt-1 break-all text-xs text-red-700">{monitorUrl}</p>
      </div>

      <p className="mt-4 text-sm leading-6 text-slate-600">
        All associated check results, incidents and incident histories will also
        be permanently deleted.
      </p>

      {deleteError && (
        <div
          role="alert"
          className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          {deleteError}
        </div>
      )}

      <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <button
          type="button"
          disabled={deleting}
          onClick={onClose}
          className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
        >
          Cancel
        </button>

        <button
          type="button"
          onClick={onConfirm}
          disabled={deleting}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
        >
          {deleting ? (
            <>
              <Loader2
                size={16}
                className="animate-spin motion-reduce:animate-none"
                aria-hidden="true"
              />
              Deleting...
            </>
          ) : (
            <>
              <Trash2 size={16} aria-hidden="true" />
              Delete Permanently
            </>
          )}
        </button>
      </div>
    </Modal>
  );
}
