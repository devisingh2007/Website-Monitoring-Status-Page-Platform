"use client";

import { useCallback, useEffect, useState } from "react";
import {
	Activity,
	AlertCircle,
	CheckCircle2,
	ChevronLeft,
	ChevronRight,
	Clock3,
	RefreshCw,
	XCircle,
} from "lucide-react";

type CheckStatus = "success" | "failure";
type TimeRange = "24h" | "7d" | "30d" | "all";

interface HistoryMonitor {
	_id: string;
	name: string;
	url: string;
}

interface CheckEntry {
	_id: string;
	status: CheckStatus;
	statusCode: number | null;
	responseTime: number | null;
	errorMessage: string;
	checkedAt: string;
	monitorId: HistoryMonitor | null;
}

interface HistoryResponse {
	success: boolean;
	message?: string;
	data: CheckEntry[];
	monitors: HistoryMonitor[];
	pagination: {
		page: number;
		limit: number;
		total: number;
		totalPages: number;
	};
	summary: {
		total: number;
		successes: number;
		failures: number;
		averageResponseTime: number | null;
	};
}

const pageSize = 25;

function formatDate(date: string) {
	return new Date(date).toLocaleString("en-IN", {
		day: "2-digit",
		month: "short",
		year: "numeric",
		hour: "2-digit",
		minute: "2-digit",
	});
}

export default function HistoryPage() {
	const [checks, setChecks] = useState<CheckEntry[]>([]);
	const [monitors, setMonitors] = useState<HistoryMonitor[]>([]);
	const [page, setPage] = useState(1);
	const [monitorId, setMonitorId] = useState("all");
	const [status, setStatus] = useState("all");
	const [timeRange, setTimeRange] = useState<TimeRange>("7d");
	const [refreshKey, setRefreshKey] = useState(0);
	const [pagination, setPagination] = useState({
		page: 1,
		limit: pageSize,
		total: 0,
		totalPages: 0,
	});
	const [summary, setSummary] = useState<HistoryResponse["summary"]>({
		total: 0,
		successes: 0,
		failures: 0,
		averageResponseTime: null,
	});
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState("");

	const getHistory = useCallback(async (signal: AbortSignal) => {
		const query = new URLSearchParams({
			page: String(page),
			limit: String(pageSize),
			range: timeRange,
		});
		if (monitorId !== "all") query.set("monitorId", monitorId);
		if (status !== "all") query.set("status", status);

		try {
			const response = await fetch(`/api/check-results/history?${query}`, {
				cache: "no-store",
				signal,
			});
			const result: HistoryResponse = await response.json();

			if (!response.ok || !result.success) {
				throw new Error(result.message || "Failed to load check history");
			}

			return result;
		} catch (err) {
			if (err instanceof Error && err.name === "AbortError") return;
			throw err;
		}
	}, [monitorId, page, status, timeRange]);

	useEffect(() => {
		const controller = new AbortController();
		let isCurrent = true;

		getHistory(controller.signal)
			.then((result) => {
				if (!isCurrent || !result) return;
				setChecks(result.data);
				setMonitors(result.monitors);
				setPagination(result.pagination);
				setSummary(result.summary);
				setError("");
			})
			.catch((err: unknown) => {
				if (!isCurrent) return;
				setError(err instanceof Error ? err.message : "Unable to load history");
			})
			.finally(() => {
				if (isCurrent) setLoading(false);
			});

		return () => {
			isCurrent = false;
			controller.abort();
		};
	}, [getHistory, refreshKey]);

	const updateFilter = (update: () => void) => {
		setLoading(true);
		setPage(1);
		update();
	};

	const changePage = (nextPage: number) => {
		if (nextPage < 1 || nextPage > pagination.totalPages) return;
		setLoading(true);
		setPage(nextPage);
	};

	const successRate = summary.total
		? Math.round((summary.successes / summary.total) * 100)
		: null;

	return (
		<div className="space-y-6 p-4 sm:p-6 lg:p-8">
			<header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
				<div>
					<p className="text-sm font-semibold text-blue-700">MONITORING</p>
					<h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
						Check history
					</h1>
					<p className="mt-2 text-sm text-slate-500">
						Review recent health checks across your monitors.
					</p>
				</div>
				<button
					type="button"
					onClick={() => {
						setLoading(true);
						setRefreshKey((current) => current + 1);
					}}
					disabled={loading}
					className="inline-flex items-center justify-center gap-2 rounded-md border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
				>
					<RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
					Refresh
				</button>
			</header>

			<section aria-label="Check summary" className="grid grid-cols-1 border-y border-slate-200 sm:grid-cols-3">
				<div className="flex items-center gap-3 border-b border-slate-200 py-4 sm:border-b-0 sm:border-r sm:px-5 sm:first:pl-0">
					<Activity className="h-5 w-5 text-blue-600" />
					<div>
						<p className="text-xs font-medium text-slate-500">Checks in range</p>
						<p className="mt-0.5 text-xl font-semibold text-slate-900">{summary.total}</p>
					</div>
				</div>
				<div className="flex items-center gap-3 border-b border-slate-200 py-4 sm:border-b-0 sm:border-r sm:px-5">
					<CheckCircle2 className="h-5 w-5 text-emerald-600" />
					<div>
						<p className="text-xs font-medium text-slate-500">Success rate</p>
						<p className="mt-0.5 text-xl font-semibold text-slate-900">
							{successRate === null ? "—" : `${successRate}%`}
						</p>
					</div>
				</div>
				<div className="flex items-center gap-3 py-4 sm:px-5">
					<Clock3 className="h-5 w-5 text-orange-600" />
					<div>
						<p className="text-xs font-medium text-slate-500">Avg. response time</p>
						<p className="mt-0.5 text-xl font-semibold text-slate-900">
							{summary.averageResponseTime === null
								? "—"
								: `${Math.round(summary.averageResponseTime)} ms`}
						</p>
					</div>
				</div>
			</section>

			<section className="space-y-4">
				<div className="flex flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-end sm:justify-between">
					<div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
						<label className="text-xs font-medium text-slate-600">
							Monitor
							<select
								value={monitorId}
								onChange={(event) => updateFilter(() => setMonitorId(event.target.value))}
								className="mt-1.5 block min-w-48 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
							>
								<option value="all">All monitors</option>
								{monitors.map((monitor) => (
									<option key={monitor._id} value={monitor._id}>{monitor.name}</option>
								))}
							</select>
						</label>
						<label className="text-xs font-medium text-slate-600">
							Result
							<select
								value={status}
								onChange={(event) => updateFilter(() => setStatus(event.target.value))}
								className="mt-1.5 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
							>
								<option value="all">All results</option>
								<option value="success">Successful</option>
								<option value="failure">Failed</option>
							</select>
						</label>
						<label className="text-xs font-medium text-slate-600">
							Time range
							<select
								value={timeRange}
								onChange={(event) => updateFilter(() => setTimeRange(event.target.value as TimeRange))}
								className="mt-1.5 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
							>
								<option value="24h">Last 24 hours</option>
								<option value="7d">Last 7 days</option>
								<option value="30d">Last 30 days</option>
								<option value="all">All time</option>
							</select>
						</label>
					</div>
					<p className="shrink-0 text-sm text-slate-500">
						{pagination.total} {pagination.total === 1 ? "check" : "checks"}
					</p>
				</div>

				{error && (
					<div role="alert" className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700">
						<AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
						<p>{error}</p>
					</div>
				)}

				<div className="overflow-hidden rounded-md border border-slate-200 bg-white">
					{loading && checks.length === 0 ? (
						<div className="flex min-h-56 items-center justify-center gap-3 text-sm text-slate-500">
							<RefreshCw className="h-5 w-5 animate-spin text-blue-600" />
							Loading check history...
						</div>
					) : !loading && !error && checks.length === 0 ? (
						<div className="flex min-h-56 flex-col items-center justify-center px-5 text-center">
							<Activity className="h-8 w-8 text-slate-300" />
							<h2 className="mt-3 font-semibold text-slate-800">No checks found</h2>
							<p className="mt-1 text-sm text-slate-500">
								Try another monitor or time range, or check back after monitoring runs.
							</p>
						</div>
					) : (
						<div className="overflow-x-auto">
							<table className="w-full min-w-[850px] text-left">
								<thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
									<tr>
										<th className="px-4 py-3">Result</th>
										<th className="px-4 py-3">Monitor</th>
										<th className="px-4 py-3">HTTP</th>
										<th className="px-4 py-3">Response</th>
										<th className="px-4 py-3">Checked at</th>
										<th className="px-4 py-3">Details</th>
									</tr>
								</thead>
								<tbody className="divide-y divide-slate-100">
									{checks.map((check) => (
										<tr key={check._id} className="hover:bg-slate-50/70">
											<td className="whitespace-nowrap px-4 py-3">
												{check.status === "success" ? (
													<span className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700">
														<CheckCircle2 className="h-4 w-4" /> Success
													</span>
												) : (
													<span className="inline-flex items-center gap-1.5 text-sm font-medium text-red-700">
														<XCircle className="h-4 w-4" /> Failure
													</span>
												)}
											</td>
											<td className="max-w-64 px-4 py-3">
												{check.monitorId ? (
													<div className="min-w-0">
														<p className="truncate text-sm font-medium text-slate-800">{check.monitorId.name}</p>
														<p className="truncate text-xs text-slate-500">{check.monitorId.url}</p>
													</div>
												) : <span className="text-sm text-slate-500">Monitor removed</span>}
											</td>
											<td className="px-4 py-3 text-sm text-slate-700">{check.statusCode ?? "—"}</td>
											<td className="whitespace-nowrap px-4 py-3 text-sm text-slate-700">
												{check.responseTime === null ? "—" : `${check.responseTime} ms`}
											</td>
											<td className="whitespace-nowrap px-4 py-3 text-sm text-slate-600">{formatDate(check.checkedAt)}</td>
											<td className="max-w-56 px-4 py-3 text-sm text-slate-500">
												<span className="block truncate" title={check.errorMessage || undefined}>
													{check.errorMessage || "—"}
												</span>
											</td>
										</tr>
									))}
								</tbody>
							</table>
						</div>
					)}

					{pagination.totalPages > 0 && (
						<div className="flex flex-col gap-3 border-t border-slate-200 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
							<p className="text-sm text-slate-500">
								Showing {(pagination.page - 1) * pagination.limit + 1}–{Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total}
							</p>
							<div className="flex items-center gap-2">
								<button
									type="button"
									onClick={() => changePage(page - 1)}
									disabled={page <= 1 || loading}
									className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
								>
									<ChevronLeft className="h-4 w-4" /> Previous
								</button>
								<span className="min-w-20 text-center text-sm text-slate-600">
									Page {page} of {pagination.totalPages}
								</span>
								<button
									type="button"
									onClick={() => changePage(page + 1)}
									disabled={page >= pagination.totalPages || loading}
									className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
								>
									Next <ChevronRight className="h-4 w-4" />
								</button>
							</div>
						</div>
					)}
				</div>
			</section>
		</div>
	);
}
