import { Loader2 } from "lucide-react";

export default function AdminLoading() {
  return (
    <div
      className="flex min-h-[50vh] items-center justify-center gap-3 text-sm text-slate-500"
      role="status"
      aria-live="polite"
    >
      <Loader2
        size={20}
        className="animate-spin text-blue-600"
        aria-hidden="true"
      />
      <span>Loading admin console...</span>
    </div>
  );
}
