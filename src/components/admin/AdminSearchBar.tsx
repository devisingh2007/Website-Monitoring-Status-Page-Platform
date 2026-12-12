"use client";

import { useState } from "react";
import { Search } from "lucide-react";

interface AdminSearchBarProps {
  placeholder: string;
  initialValue?: string;
  onSearchSubmit: (trimmedQuery: string) => void;
}

/**
 * Isolated search input component so typing keystrokes do not re-render parent admin tables.
 */
export default function AdminSearchBar({
  placeholder,
  initialValue = "",
  onSearchSubmit,
}: AdminSearchBarProps) {
  const [searchInput, setSearchInput] = useState(initialValue);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSearchSubmit(searchInput.trim());
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex min-w-60 flex-1 items-center gap-2"
    >
      <div className="relative flex-1">
        <Search
          size={16}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
        />
        <input
          type="text"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder={placeholder}
          className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-blue-500"
        />
      </div>
      <button
        type="submit"
        className="rounded-xl bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-800"
      >
        Search
      </button>
    </form>
  );
}
