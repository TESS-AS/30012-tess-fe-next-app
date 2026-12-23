"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import {
	Tooltip,
	TooltipContent,
	TooltipProvider,
	TooltipTrigger,
} from "@/components/ui/tooltip";
import type { LocationNode } from "@/hooks/useGetHoseSystems";
import { type CountKey, useHoseOverview } from "@/hooks/useHoseOverview";
import { usePunchoutProfile } from "@/hooks/usePunchoutProfile";
import { downloadXlsx } from "@/lib/simple-xlsx";
import type { HoseOverviewRow } from "@/services/assets.service";
import {
	AlertTriangle,
	ArrowDown,
	ArrowRight,
	ArrowUp,
	Check,
	ChevronRight,
	ChevronsUpDown,
	CircleAlert,
	Clock,
	Columns3,
	Download,
	Search,
	X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "react-toastify";

/**
 * AB#4279 Hose Management (CW) – My overview (1.0–1.7).
 * One table of S1 systems (S2 below) with status and counts; every count
 * opens All hoses filtered on that system and meaning.
 */
type Status = "action" | "follow" | "ok";
type SortKey = "system" | "status" | CountKey;
type Group = "insp" | "repl" | "pt";

const COLUMNS: {
	key: CountKey;
	group: Group;
	kind: "failed" | "remarks" | "overdue" | "neutral";
}[] = [
	{ key: "failed", group: "insp", kind: "failed" },
	{ key: "remarks", group: "insp", kind: "remarks" },
	{ key: "inspOverdue", group: "insp", kind: "overdue" },
	{ key: "inspUpcoming", group: "insp", kind: "neutral" },
	{ key: "replOverdue", group: "repl", kind: "overdue" },
	{ key: "replUpcoming", group: "repl", kind: "neutral" },
	{ key: "ptOverdue", group: "pt", kind: "overdue" },
	{ key: "pt3", group: "pt", kind: "neutral" },
	{ key: "pt6", group: "pt", kind: "neutral" },
];
const DEFAULT_COLS = COLUMNS.filter((c) => c.group !== "pt").map((c) => c.key);
const STATUS_RANK: Record<Status, number> = { action: 0, follow: 1, ok: 2 };

/** Filter passed to All hoses when a count is clicked (1.7). */
export interface OverviewHoseFilter {
	s1Code?: string;
	s2Code?: string;
	filter?: CountKey;
}

interface Props {
	hoseSystems: {
		loading: boolean;
		locations: LocationNode[];
		selectedS1Code: string | undefined;
	};
	onOpenHoses?: (f: OverviewHoseFilter) => void;
}

function statusOf(r: HoseOverviewRow, ptShown: boolean): Status {
	const c = r.counts;
	if (
		c.failed ||
		c.notFound ||
		c.inspOverdue ||
		c.replOverdue ||
		(ptShown && c.ptOverdue)
	)
		return "action";
	if (c.remarks) return "follow";
	return "ok";
}

const sumRows = (rows: HoseOverviewRow[]) =>
	rows.reduce(
		(acc, r) => {
			(Object.keys(acc) as (keyof HoseOverviewRow["counts"])[]).forEach(
				(k) => (acc[k] += r.counts[k] ?? 0),
			);
			return acc;
		},
		{
			hoses: 0,
			failed: 0,
			remarks: 0,
			notFound: 0,
			inspOverdue: 0,
			inspUpcoming: 0,
			replOverdue: 0,
			replUpcoming: 0,
			ptOverdue: 0,
			pt3: 0,
			pt6: 0,
		},
	);

export default function HoseOverview({ onOpenHoses }: Props) {
	const t = useTranslations("HmOverview");
	const { data: profile } = usePunchoutProfile();
	const { rows, isLoading } = useHoseOverview();
	const prefsKey = `hm-overview-columns:${profile?.userId ?? "anon"}`;

	const [cols, setCols] = useState<CountKey[]>(DEFAULT_COLS);
	const [panelOpen, setPanelOpen] = useState(false);
	const [onlyDev, setOnlyDev] = useState(false);
	const [query, setQuery] = useState("");
	const [expanded, setExpanded] = useState<Set<string>>(new Set());
	const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({
		key: "status",
		dir: 1,
	});
	const [exporting, setExporting] = useState(false);
	const panelRef = useRef<HTMLDivElement>(null);

	// 1.2: choice saved per user in browser storage.
	useEffect(() => {
		try {
			const saved = JSON.parse(localStorage.getItem(prefsKey) ?? "null");
			if (Array.isArray(saved))
				setCols(saved.filter((k) => COLUMNS.some((c) => c.key === k)));
		} catch {
			/* ignore */
		}
	}, [prefsKey]);
	const saveCols = (next: CountKey[]) => {
		setCols(next);
		try {
			localStorage.setItem(prefsKey, JSON.stringify(next));
		} catch {
			/* ignore */
		}
	};

	useEffect(() => {
		if (!panelOpen) return;
		const onKey = (e: KeyboardEvent) =>
			e.key === "Escape" && setPanelOpen(false);
		const onClick = (e: MouseEvent) =>
			panelRef.current &&
			!panelRef.current.contains(e.target as Node) &&
			setPanelOpen(false);
		document.addEventListener("keydown", onKey);
		document.addEventListener("mousedown", onClick);
		return () => {
			document.removeEventListener("keydown", onKey);
			document.removeEventListener("mousedown", onClick);
		};
	}, [panelOpen]);

	const ptShown = cols.includes("ptOverdue");
	const shownCols = COLUMNS.filter((c) => cols.includes(c.key));
	const q = query.trim().toLowerCase();

	const compare = (a: HoseOverviewRow, b: HoseOverviewRow) => {
		if (sort.key === "system") return a.name.localeCompare(b.name) * sort.dir;
		if (sort.key === "status") {
			const d =
				STATUS_RANK[statusOf(a, ptShown)] - STATUS_RANK[statusOf(b, ptShown)];
			if (d) return d * sort.dir;
			const f =
				b.counts.failed +
				b.counts.notFound -
				(a.counts.failed + a.counts.notFound);
			if (f) return f;
			const r = b.counts.replOverdue - a.counts.replOverdue;
			if (r) return r;
			return a.name.localeCompare(b.name);
		}
		return (b.counts[sort.key] - a.counts[sort.key]) * sort.dir;
	};

	/** Rows after search (1.5) and "Only show deviations" (1.3), sorted. */
	const visible = useMemo(() => {
		const out: {
			row: HoseOverviewRow;
			children: HoseOverviewRow[];
			forceOpen: boolean;
		}[] = [];
		for (const r of rows) {
			let kids = r.children ?? [];
			let forceOpen = false;
			if (q) {
				const s1Match =
					r.name.toLowerCase().includes(q) || r.code.toLowerCase().includes(q);
				if (!s1Match) {
					kids = kids.filter(
						(k) =>
							k.name.toLowerCase().includes(q) ||
							k.code.toLowerCase().includes(q),
					);
					if (!kids.length) continue;
					forceOpen = true;
				}
			}
			if (onlyDev) {
				if (statusOf(r, ptShown) === "ok") continue;
				kids = kids.filter((k) => statusOf(k, ptShown) !== "ok");
			}
			out.push({ row: r, children: [...kids].sort(compare), forceOpen });
		}
		return out.sort((a, b) => compare(a.row, b.row));
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [rows, q, onlyDev, ptShown, sort]);

	const total = sumRows(visible.map((v) => v.row));
	const allHoses = sumRows(rows).hoses;
	const filtered = !!q || onlyDev;
	const allOpen =
		visible.length > 0 &&
		visible.every((v) => expanded.has(v.row.code) || v.forceOpen);

	const toggleSort = (key: SortKey) =>
		setSort((s) =>
			s.key === key ? { key, dir: (s.dir * -1) as 1 | -1 } : { key, dir: 1 },
		);

	const handleExport = async () => {
		setExporting(true);
		try {
			const header = [
				t("col.level"),
				t("col.system"),
				t("col.status"),
				t("col.hoses"),
				...shownCols.map((c) => t(`col.${c.key}`)),
			];
			const line = (
				lvl: string,
				r: { name: string; counts: HoseOverviewRow["counts"] },
				st: string,
			) => [
				lvl,
				r.name,
				st,
				String(r.counts.hoses),
				...shownCols.map((c) => String(r.counts[c.key])),
			];
			const out: string[][] = [
				line(
					t("total"),
					{ name: t("totalLabel", { n: visible.length }), counts: total },
					"",
				),
			];
			visible.forEach((v) => {
				out.push(line("S1", v.row, t(`status.${statusOf(v.row, ptShown)}`)));
				v.children.forEach((k) =>
					out.push(line("S2", k, t(`status.${statusOf(k, ptShown)}`))),
				);
			});
			const d = new Date();
			const date = `${String(d.getDate()).padStart(2, "0")}.${d.toLocaleString("en-GB", { month: "short" }).toUpperCase()}.${d.getFullYear()}`;
			downloadXlsx(
				`HM overview ${profile?.defaultCustomerNumber ?? ""} ${date}.xlsx`,
				"Overview",
				header,
				out,
			);
		} catch {
			toast.error(t("exportFailed"));
		} finally {
			setExporting(false);
		}
	};

	const SortIcon = ({ k }: { k: SortKey }) =>
		sort.key === k ? (
			sort.dir === 1 ? (
				<ArrowDown className="ml-1 h-3.5 w-3.5 text-[#009640]" />
			) : (
				<ArrowUp className="ml-1 h-3.5 w-3.5 text-[#009640]" />
			)
		) : (
			<ChevronsUpDown className="ml-1 h-3.5 w-3.5 text-[#C1C4C2]" />
		);

	const CountCell = ({
		value,
		kind,
		col,
		row,
		s1Code,
		first,
	}: {
		value: number;
		kind: (typeof COLUMNS)[number]["kind"] | "hoses";
		col: CountKey;
		row: string;
		s1Code?: string;
		first?: boolean;
	}) => {
		const s2Code = s1Code && row !== s1Code ? row : undefined;
		const border = first ? "border-l border-[#E8EAE9]" : "";
		const align = kind === "hoses" ? "text-right" : "text-center";
		if (!value)
			return (
				<td className={`px-3 py-3 text-sm text-[#9AA09D] ${align} ${border}`}>
					0
				</td>
			);
		const pill =
			kind === "hoses"
				? "border border-[#009640] bg-white text-[#0F1912]"
				: kind === "failed"
					? "border border-[#F5C2C2] bg-[#FDECEC] text-[#C62828]"
					: kind === "remarks"
						? "border border-[#F3E3A1] bg-[#FFF6D8] text-[#8A6D00]"
						: kind === "overdue"
							? "border border-[#F6D7B0] bg-[#FEF3E2] text-[#B45309]"
							: "border border-[#B7E0C2] bg-white text-[#0F1912]";
		const Icon =
			kind === "failed"
				? CircleAlert
				: kind === "remarks"
					? AlertTriangle
					: kind === "overdue"
						? Clock
						: ArrowRight;
		const iconColor =
			kind === "hoses" || kind === "neutral" ? "text-[#009640]" : "";
		const label = t("openCount", { n: value, what: t(`col.${col}`) });
		return (
			<td className={`px-3 py-3 ${align} ${border}`}>
				<Tooltip>
					<TooltipTrigger asChild>
						<button
							type="button"
							aria-label={label}
							onClick={(e) => {
								e.stopPropagation();
								onOpenHoses?.({
									s1Code: s1Code ?? (row === "total" ? undefined : row),
									s2Code,
									filter: col,
								});
							}}
							className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${pill}`}>
							{kind === "failed" || kind === "remarks" || kind === "overdue" ? (
								<Icon className={`h-3.5 w-3.5 ${iconColor}`} />
							) : null}
							{value.toLocaleString("nb-NO")}
							{kind === "hoses" || kind === "neutral" ? (
								<Icon className={`h-3.5 w-3.5 ${iconColor}`} />
							) : null}
						</button>
					</TooltipTrigger>
					<TooltipContent>{label}</TooltipContent>
				</Tooltip>
			</td>
		);
	};

	const StatusPill = ({ s }: { s: Status }) => {
		const Icon =
			s === "action" ? CircleAlert : s === "follow" ? AlertTriangle : Check;
		return (
			<span
				className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${
					s === "action"
						? "border-[#F5C2C2] bg-[#FDECEC] text-[#C62828]"
						: s === "follow"
							? "border-[#F3E3A1] bg-[#FFF6D8] text-[#8A6D00]"
							: "border-[#B7E0C2] bg-[#EAF8EE] text-[#1C6D2C]"
				}`}>
				<Icon className="h-3.5 w-3.5" />
				{t(`status.${s}`)}
			</span>
		);
	};

	const groupSpan = (g: Group) => shownCols.filter((c) => c.group === g).length;
	const firstOfGroup = (key: CountKey) =>
		shownCols.find((c) => c.group === COLUMNS.find((x) => x.key === key)!.group)
			?.key === key;

	const toggleCol = (key: CountKey) =>
		saveCols(
			cols.includes(key) ? cols.filter((k) => k !== key) : [...cols, key],
		);
	const toggleGroup = (g: Group) => {
		const keys = COLUMNS.filter((c) => c.group === g).map((c) => c.key);
		const all = keys.every((k) => cols.includes(k));
		saveCols(
			all
				? cols.filter((k) => !keys.includes(k))
				: [...new Set([...cols, ...keys])],
		);
	};
	const groupState = (g: Group): boolean | "indeterminate" => {
		const keys = COLUMNS.filter((c) => c.group === g).map((c) => c.key);
		const n = keys.filter((k) => cols.includes(k)).length;
		return n === 0 ? false : n === keys.length ? true : "indeterminate";
	};

	return (
		<TooltipProvider>
			<div className="space-y-5">
				<div className="flex items-center justify-between">
					<h1 className="!text-[28px] !leading-8 font-semibold text-[#0F1912]">
						{t("title")}
					</h1>
					<Tooltip>
						<TooltipTrigger asChild>
							<Button
								variant="outline"
								className="h-9 gap-1.5 border-[#009640] bg-white px-3 text-[#0F1912] hover:bg-[#F0FCF2]"
								onClick={handleExport}
								disabled={exporting || isLoading}>
								<Download className="text-[#009640]" /> {t("export")}
							</Button>
						</TooltipTrigger>
						<TooltipContent>{t("exportTooltip")}</TooltipContent>
					</Tooltip>
				</div>

				<section className="min-h-[520px] rounded-xl border border-[#E6E7E6] bg-white shadow-sm">
					<div className="flex flex-wrap items-baseline gap-2 px-5 pt-4">
						<h2 className="text-base font-semibold text-[#0F1912]">
							{t("cardTitle")}
						</h2>
						<span className="text-sm text-[#5A615D]">
							{filtered
								? t("countsFiltered", {
										s1: visible.length,
										h: total.hoses.toLocaleString("nb-NO"),
										hAll: allHoses.toLocaleString("nb-NO"),
									})
								: t("counts", {
										s1: rows.length,
										h: allHoses.toLocaleString("nb-NO"),
									})}
						</span>
					</div>
					<div className="flex flex-wrap items-center gap-4 px-5 py-4">
						<div className="relative">
							<Search className="absolute top-2.5 left-3 h-4 w-4 text-[#8A8F8C]" />
							<Input
								value={query}
								onChange={(e) => setQuery(e.target.value)}
								placeholder={t("searchPlaceholder")}
								className="h-9 w-[240px] border-[#C1C4C2] bg-white pl-9 shadow-none"
							/>
						</div>
						<label className="flex items-center gap-2 text-sm text-[#0F1912]">
							<Switch
								checked={onlyDev}
								onCheckedChange={setOnlyDev}
								aria-label={t("onlyDeviations")}
								className="data-[state=checked]:bg-[#009640] data-[state=unchecked]:bg-[#D5D9D7]"
							/>
							{t("onlyDeviations")}
						</label>
						<div className="ml-auto flex items-center gap-2">
							<Button
								variant="outline"
								size="sm"
								className="h-9 gap-1.5 border-[#C1C4C2] bg-white px-3 font-normal text-[#0F1912]"
								onClick={() =>
									setExpanded(
										allOpen ? new Set() : new Set(rows.map((r) => r.code)),
									)
								}>
								{allOpen ? t("collapseAll") : t("expandAll")}
							</Button>
							<div
								className="relative"
								ref={panelRef}>
								<Button
									variant="outline"
									size="sm"
									className="h-9 gap-1.5 border-[#C1C4C2] bg-white px-3 font-normal text-[#0F1912]"
									onClick={() => setPanelOpen((o) => !o)}
									aria-expanded={panelOpen}>
									<Columns3 /> {t("customize")}
								</Button>
								{panelOpen && (
									<div className="absolute right-0 z-20 mt-2 w-[320px] space-y-3 rounded-lg border border-[#E8EAE9] bg-white p-4 text-sm shadow-lg">
										<div className="flex items-start justify-between gap-3">
											<span className="max-w-[124px] font-semibold leading-5 text-[#0F1912]">
												{t("customizeTitle")}
											</span>
											<span className="shrink-0 whitespace-nowrap text-[#5A615D]">
												{t("colsShown", { n: 3 + cols.length })}
											</span>
										</div>
										<label className="flex items-center gap-2 font-medium">
											<Checkbox
												checked={
													cols.length === COLUMNS.length
														? true
														: cols.length
															? "indeterminate"
															: false
												}
												onCheckedChange={() =>
													saveCols(
														cols.length === COLUMNS.length
															? []
															: COLUMNS.map((c) => c.key),
													)
												}
											/>
											{t("selectAll")}
										</label>
										<label className="flex items-center gap-2 text-[#9AA09D]">
											<Checkbox
												checked
												disabled
											/>
											{t("alwaysShownCols")}
											<span className="ml-auto text-xs">
												{t("alwaysShown")}
											</span>
										</label>
										{(["insp", "repl", "pt"] as Group[]).map((g) => (
											<div
												key={g}
												className="space-y-1.5 border-t border-[#E8EAE9] pt-2">
												<label className="flex items-center gap-2 font-medium">
													<Checkbox
														checked={groupState(g)}
														onCheckedChange={() => toggleGroup(g)}
													/>
													{t(`group.${g}`)}
													<span className="ml-auto text-xs font-normal text-[#5A615D]">
														{t("xOfY", {
															x: COLUMNS.filter(
																(c) =>
																	c.group === g && cols.includes(c.key),
															).length,
															y: COLUMNS.filter((c) => c.group === g)
																.length,
														})}
													</span>
												</label>
												{g === "pt" && (
													<p className="pl-6 text-xs leading-4 text-[#5A615D]">
														{t("ptHint")}
													</p>
												)}
												{COLUMNS.filter((c) => c.group === g).map((c) => (
													<label
														key={c.key}
														className="ml-6 flex items-center gap-2">
														<Checkbox
															checked={cols.includes(c.key)}
															onCheckedChange={() => toggleCol(c.key)}
														/>
														{t(`colShort.${c.key}`)}
													</label>
												))}
											</div>
										))}
										<div className="flex items-end justify-between gap-3 border-t border-[#E8EAE9] pt-3">
											<div>
												<button
													type="button"
													className="font-medium text-[#0B6B34] underline"
													onClick={() => saveCols(DEFAULT_COLS)}>
													{t("reset")}
												</button>
												<p className="mt-1 max-w-[160px] text-xs leading-4 text-[#5A615D]">
													{t("savedHint")}
												</p>
											</div>
											<Button
												variant="outline"
												size="sm"
												className="h-9 border-[#C1C4C2] bg-white px-4 font-normal text-[#0F1912]"
												onClick={() => setPanelOpen(false)}>
												{t("done")}
											</Button>
										</div>
									</div>
								)}
							</div>
						</div>
					</div>

					{filtered && (
						<div className="flex flex-wrap items-center gap-2 px-5 pb-3 text-sm">
							<span className="text-[#5A615D]">{t("activeFilters")}</span>
							{onlyDev && (
								<button
									type="button"
									onClick={() => setOnlyDev(false)}
									className="flex items-center gap-1 rounded-full bg-[#DCF7E0] px-2.5 py-0.5 text-[#0B6B34]">
									{t("chipDeviations")} <X className="h-3 w-3" />
								</button>
							)}
							{q && (
								<button
									type="button"
									onClick={() => setQuery("")}
									className="flex items-center gap-1 rounded-full bg-[#F3F4F3] px-2.5 py-0.5">
									{t("chipSearch", { q: query.trim() })}{" "}
									<X className="h-3 w-3" />
								</button>
							)}
							<button
								type="button"
								className="text-[#0B6B34] underline"
								onClick={() => {
									setOnlyDev(false);
									setQuery("");
								}}>
								{t("clearAll")}
							</button>
						</div>
					)}

					<div className="overflow-x-auto rounded-b-xl">
						<table className="w-full min-w-[960px] table-fixed text-sm">
							<colgroup>
								<col className="w-[26%]" />
								<col className="w-[15%]" />
								<col className="w-[9%]" />
								{shownCols.map((c) => (
									<col key={c.key} />
								))}
							</colgroup>
							<thead>
								<tr>
									<th
										colSpan={3}
										className="h-10"
									/>
									{(["insp", "repl", "pt"] as Group[]).map(
										(g) =>
											groupSpan(g) > 0 && (
												<th
													key={g}
													colSpan={groupSpan(g)}
													className="border-l border-[#E8EAE9] px-3 pt-3 pb-1 text-center text-sm font-semibold text-[#0F1912]">
													{t(`group.${g}`)}
												</th>
											),
									)}
								</tr>
								<tr className="border-b border-[#E8EAE9] text-xs text-[#5A615D]">
									<th className="px-4 py-2.5 text-left font-medium">
										<button
											type="button"
											className="inline-flex items-center whitespace-nowrap"
											onClick={() => toggleSort("system")}>
											{t("col.system")}
											<SortIcon k="system" />
										</button>
									</th>
									<th className="px-3 py-2.5 text-left font-medium">
										<button
											type="button"
											className="inline-flex items-center whitespace-nowrap"
											onClick={() => toggleSort("status")}>
											{t("col.status")}
											<SortIcon k="status" />
										</button>
									</th>
									<th className="px-3 py-2.5 text-right font-medium">
										<button
											type="button"
											className="inline-flex items-center whitespace-nowrap"
											onClick={() => toggleSort("hoses")}>
											{t("col.hoses")}
											<SortIcon k="hoses" />
										</button>
									</th>
									{shownCols.map((c) => (
										<th
											key={c.key}
											className={`px-2 py-2.5 text-center font-medium ${firstOfGroup(c.key) ? "border-l border-[#E8EAE9]" : ""}`}>
											<button
												type="button"
												className="inline-flex items-center whitespace-nowrap"
												onClick={() => toggleSort(c.key)}>
												{t(`colShort.${c.key}`)}
												<SortIcon k={c.key} />
											</button>
										</th>
									))}
								</tr>
							</thead>
							<tbody>
								{isLoading &&
									[1, 2, 3].map((i) => (
										<tr key={i}>
											<td
												colSpan={3 + shownCols.length}
												className="px-4 py-3">
												<Skeleton className="h-5 w-full" />
											</td>
										</tr>
									))}
								{!isLoading && (
									<tr className="border-b border-[#E8EAE9] bg-[#F8F9F8] font-semibold">
										<td className="px-4 py-3 whitespace-nowrap">
											{t("totalLabel", { n: visible.length })}
										</td>
										<td />
										<CountCell
											value={total.hoses}
											kind="hoses"
											col="hoses"
											row="total"
										/>
										{shownCols.map((c) => (
											<CountCell
												key={c.key}
												value={total[c.key]}
												kind={c.kind}
												col={c.key}
												row="total"
												first={firstOfGroup(c.key)}
											/>
										))}
									</tr>
								)}
								{!isLoading && q && visible.length === 0 && (
									<tr>
										<td
											colSpan={3 + shownCols.length}
											className="px-4 py-6 text-center text-[#5A615D]">
											{t("noMatch", { q: query.trim() })}{" "}
											<button
												type="button"
												className="text-[#0B6B34] underline"
												onClick={() => setQuery("")}>
												{t("clearSearch")}
											</button>
										</td>
									</tr>
								)}
								{visible.map(({ row, children, forceOpen }) => {
									const open = forceOpen || expanded.has(row.code);
									const toggle = () =>
										setExpanded((s) => {
											const n = new Set(s);
											if (n.has(row.code)) n.delete(row.code);
											else n.add(row.code);
											return n;
										});
									return (
										<Fragment key={row.code}>
											<tr
												className={`cursor-pointer border-b border-[#E8EAE9] hover:bg-[#F0FCF2] ${
													open ? "bg-[#F0FCF2]" : ""
												}`}
												onClick={toggle}>
												<td
													className={`px-4 py-3 ${open ? "shadow-[inset_4px_0_0_#009640]" : ""}`}>
													<span className="flex items-center gap-2 whitespace-nowrap">
														<button
															type="button"
															aria-expanded={open}
															aria-label={t(
																open ? "collapseRow" : "expandRow",
																{ name: row.name },
															)}
															onClick={(e) => {
																e.stopPropagation();
																toggle();
															}}>
															<ChevronRight
																className={`h-4 w-4 text-[#5A615D] transition-transform ${open ? "rotate-90" : ""}`}
															/>
														</button>
														<span className="rounded bg-[#EEF0EF] px-1.5 py-0.5 text-[11px] font-semibold text-[#5A615D]">
															S1
														</span>
														<span className="truncate font-semibold text-[#0F1912]">
															{row.name}
														</span>
														<span className="shrink-0 text-[#8A8F8C]">
															· {t("nS2", { n: row.children?.length ?? 0 })}
														</span>
													</span>
												</td>
												<td className="px-3 py-3">
													<StatusPill s={statusOf(row, ptShown)} />
												</td>
												<CountCell
													value={row.counts.hoses}
													kind="hoses"
													col="hoses"
													row={row.code}
													s1Code={row.code}
												/>
												{shownCols.map((c) => (
													<CountCell
														key={c.key}
														value={row.counts[c.key]}
														kind={c.kind}
														col={c.key}
														row={row.code}
														s1Code={row.code}
														first={firstOfGroup(c.key)}
													/>
												))}
											</tr>
											{open &&
												children.map((k) => (
													<tr
														key={k.code}
														className="border-b border-[#F0F1F0] bg-white">
														<td className="py-3 pr-4 pl-12 shadow-[inset_4px_0_0_#009640]">
															<span className="flex items-center gap-2 whitespace-nowrap">
																<span className="rounded bg-[#F3F4F3] px-1.5 py-0.5 text-[11px] font-semibold text-[#5A615D]">
																	S2
																</span>
																<button
																	type="button"
																	className="truncate text-[#0F1912] underline hover:text-[#0B6B34]"
																	onClick={() =>
																		onOpenHoses?.({
																			s1Code: row.code,
																			s2Code: k.code,
																		})
																	}>
																	{k.name}
																</button>
															</span>
														</td>
														<td className="px-3 py-3">
															<StatusPill s={statusOf(k, ptShown)} />
														</td>
														<CountCell
															value={k.counts.hoses}
															kind="hoses"
															col="hoses"
															row={k.code}
															s1Code={row.code}
														/>
														{shownCols.map((c) => (
															<CountCell
																key={c.key}
																value={k.counts[c.key]}
																kind={c.kind}
																col={c.key}
																row={k.code}
																s1Code={row.code}
																first={firstOfGroup(c.key)}
															/>
														))}
													</tr>
												))}
										</Fragment>
									);
								})}
							</tbody>
						</table>
					</div>
				</section>
			</div>
		</TooltipProvider>
	);
}
