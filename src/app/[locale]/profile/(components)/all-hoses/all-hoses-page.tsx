"use client";

import {
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { EquinorSupportDialog } from "@/components/ui/dialogs/equinor-support-dialog";
import { PrintCertificatesDialog } from "@/components/ui/dialogs/print-certificates-dialog";
import { PrintTagsDialog } from "@/components/ui/dialogs/print-tags-dialog";
import { RFQRequestDialog } from "@/components/ui/dialogs/rfq-request-dialog";
import {
	Tooltip,
	TooltipContent,
	TooltipProvider,
	TooltipTrigger,
} from "@/components/ui/tooltip";
import { useAllHoses } from "@/hooks/useAllHoses";
import {
	DEFAULT_WIDTHS,
	EXTRA_COLUMNS,
	SHOW_KEYS,
	autoColumnsFor,
	cellText,
	columnsStorageKey,
	compareColumn,
	compareDefault,
	formatHoseDate,
	matchesColumnFilter,
	matchesSearch,
	matchesShow,
	statusOf,
	type AllHoseRow,
	type ColumnFilter,
	type ColumnGroup,
	type ColumnId,
	type ExtraColumnId,
	type ShowKey,
} from "@/lib/all-hoses";
import { useAppContext } from "@/lib/appContext";
import { isDirectPurchaseBlocked } from "@/lib/hose-purchase";
import { downloadXlsx } from "@/lib/simple-xlsx";
import { cn } from "@/lib/utils";
import { getHoseMediaDrawer } from "@/services/assets.service";
import { postCartKit } from "@/services/carts.service";
import type { ProfileUser } from "@/types/user.types";
import {
	AlertTriangle,
	ArrowDown,
	ArrowUp,
	Check,
	ChevronsUpDown,
	CircleAlert,
	Columns3,
	Filter,
	RotateCcw,
	Search,
	ShoppingCart,
	X,
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { createPortal } from "react-dom";
import { toast } from "react-toastify";

import { HoseColumnFilter } from "./column-filter";
import { HoseImagesGallery } from "./images-gallery";
import {
	SelectSystemDrawer,
	hoseInSelection,
	selectionIsAll,
	type SystemSelection,
} from "./select-system-drawer";

const GROUP_ORDER: ColumnGroup[] = [
	"hoseInfo",
	"inspections",
	"replacement",
	"pressureTest",
	"details",
];

const DEFAULT_COLS: ColumnId[] = [
	"posId",
	"description",
	"s1",
	"s2",
	"order",
	"status",
];

const FILTERABLE = new Set<ColumnId>([
	"posId",
	"description",
	"s1",
	"s2",
	"order",
	"images",
	"ptc",
	"doc",
	"failed",
	"comments",
	"inspOverdue",
	"lastInspection",
	"replOverdue",
	"ptOverdue",
	"ptNextDue",
	"criticality",
	"inspectionComment",
	"otherInfo",
	"equipmentSubunit",
	"customerId",
]);

function columnKind(id: ColumnId): "text" | "number" | "date" {
	if (id === "posId" || id === "order" || id === "images") return "number";
	const extra = EXTRA_COLUMNS.find((c) => c.id === id);
	return extra?.kind ?? "text";
}

function overviewShow(filter: string): ShowKey | null {
	const map: Record<string, ShowKey> = {
		failed: "failed",
		remarks: "remarks",
		inspOverdue: "inspOverdue",
		inspUpcoming: "inspUpcoming",
		replOverdue: "replOverdue",
		replUpcoming: "replUpcoming",
		ptOverdue: "ptOverdue",
		pt3: "pt3",
		pt6: "pt6",
	};
	return map[filter] ?? null;
}

interface Props {
	goToHose?: (hoseId: string) => void;
	profile: ProfileUser;
}

export function AllHosesPage({ goToHose, profile }: Props) {
	const t = useTranslations("AllHoses");
	const router = useRouter();
	const searchParams = useSearchParams();
	const { setIsCartChanging, isCartChanging, showCartNotification } =
		useAppContext();
	const filterBtnRef = useRef<HTMLButtonElement>(null);
	const columnsBtnRef = useRef<HTMLButtonElement>(null);
	const galleryOpener = useRef<HTMLElement | null>(null);

	const [search, setSearch] = useState("");
	const [criticality, setCriticality] = useState("");
	const [showKeys, setShowKeys] = useState<ShowKey[]>([]);
	const [columnFilters, setColumnFilters] = useState<
		Partial<Record<ColumnId, ColumnFilter>>
	>({});
	const [system, setSystem] = useState<SystemSelection>({ s1: {} });
	const [savedExtras, setSavedExtras] = useState<ExtraColumnId[]>([]);
	const [forcedExtras, setForcedExtras] = useState<ExtraColumnId[]>([]);
	const [sort, setSort] = useState<{ key: ColumnId; dir: 1 | -1 }>({
		key: "status",
		dir: 1,
	});
	const [selected, setSelected] = useState<Set<string>>(new Set());
	const [scrapped, setScrapped] = useState<Set<string>>(new Set());
	const [scrapReceipt, setScrapReceipt] = useState<string | null>(null);
	const [filterOpen, setFilterOpen] = useState(false);
	const [columnsOpen, setColumnsOpen] = useState(false);
	const [systemOpen, setSystemOpen] = useState(false);
	const [actionsOpen, setActionsOpen] = useState(false);
	const [rowMenu, setRowMenu] = useState<{ id: string; top: number; left: number } | null>(
		null,
	);
	const [menuIds, setMenuIds] = useState<string[]>([]);
	const [scrapIds, setScrapIds] = useState<string[] | null>(null);
	const [galleryId, setGalleryId] = useState<string | null>(null);
	const [imageCounts, setImageCounts] = useState<Record<string, number>>({});
	const [supportOpen, setSupportOpen] = useState(false);
	const [supportIds, setSupportIds] = useState<string[]>([]);
	const [rfqOpen, setRfqOpen] = useState(false);
	const [rfqIds, setRfqIds] = useState<string[]>([]);
	const [printOpen, setPrintOpen] = useState(false);
	const [printTagsOpen, setPrintTagsOpen] = useState(false);
	const [printIds, setPrintIds] = useState<string[]>([]);
	const [adding, setAdding] = useState(false);
	const [receipt, setReceipt] = useState<{ id: string; count: number } | null>(
		null,
	);
	const scrapCancelRef = useRef<HTMLButtonElement>(null);

	const extras = useMemo(
		() => [...new Set([...savedExtras, ...forcedExtras])],
		[savedExtras, forcedExtras],
	);
	const ptShown = extras.includes("ptOverdue") || extras.includes("ptNextDue");
	const { rows, systems, isLoading } = useAllHoses(profile?.defaultCustomerNumber);

	const storageKey = columnsStorageKey(
		profile?.defaultCustomerNumber,
		profile?.userId,
	);

	useEffect(() => {
		try {
			const raw = localStorage.getItem(storageKey);
			if (!raw) return;
			const parsed = JSON.parse(raw) as ExtraColumnId[];
			if (Array.isArray(parsed)) setSavedExtras(parsed);
		} catch {
			/* ignore */
		}
	}, [storageKey]);

	const persistExtras = (next: ExtraColumnId[]) => {
		setSavedExtras(next);
		localStorage.setItem(storageKey, JSON.stringify(next));
	};

	useEffect(() => {
		const id = sessionStorage.getItem("allHosesScrapReceipt");
		if (!id) return;
		sessionStorage.removeItem("allHosesScrapReceipt");
		setScrapped((prev) => new Set(prev).add(id));
		setScrapReceipt(id);
	}, []);

	useEffect(() => {
		const s1 = searchParams.get("s1")?.trim() || "";
		const s2 = searchParams.get("s2")?.trim() || "";
		const filter = searchParams.get("filter")?.trim() || "";
		if (s1) {
			setSystem({ s1: { [s1]: s2 ? [s2] : [] } });
		} else if (s2) {
			setSystem({ s1: { "*": [s2] } });
		}
		const show = overviewShow(filter);
		if (show) {
			setShowKeys([show]);
			setForcedExtras(autoColumnsFor([show]));
		}
	}, [searchParams]);

	useEffect(() => {
		setForcedExtras(autoColumnsFor(showKeys));
	}, [showKeys]);

	useEffect(() => {
		if (!extras.includes("images")) return;
		let cancelled = false;
		const missing = rows.map((r) => r.hexagonId);
		(async () => {
			for (let i = 0; i < missing.length; i += 6) {
				if (cancelled) return;
				const batch = missing.slice(i, i + 6);
				const results = await Promise.all(
					batch.map(async (id) => {
						try {
							const data = await getHoseMediaDrawer(id);
							return [id, data.totalCount ?? 0] as const;
						} catch {
							return [id, 0] as const;
						}
					}),
				);
				if (!cancelled) {
					setImageCounts((prev) => {
						const next = { ...prev };
						results.forEach(([id, count]) => {
							if (next[id] == null) next[id] = count;
						});
						return next;
					});
				}
			}
		})();
		return () => {
			cancelled = true;
		};
		// imageCounts intentionally omitted so a completed batch can continue
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [extras, rows]);

	const criticalities = useMemo(
		() =>
			[...new Set(rows.map((r) => r.criticality).filter(Boolean))].sort((a, b) =>
				a.localeCompare(b),
			),
		[rows],
	);

	const visible = useMemo(() => {
		const filtered = rows.filter((row) => {
			if (scrapped.has(row.hexagonId)) return false;
			if (!hoseInSelection(row.s1Code, row.s2Code, system)) return false;
			if (!matchesSearch(row, search)) return false;
			if (criticality && row.criticality !== criticality) return false;
			if (!matchesShow(row, showKeys)) return false;
			return (Object.keys(columnFilters) as ColumnId[]).every((col) => {
				const filter = columnFilters[col];
				if (!filter) return true;
				return matchesColumnFilter(
					cellText(row, col, imageCounts[row.hexagonId]),
					filter,
					columnKind(col),
				);
			});
		});
		const sorted = [...filtered].sort((a, b) => {
			const base =
				sort.key === "status"
					? compareDefault(a, b, ptShown)
					: compareColumn(a, b, sort.key, imageCounts, ptShown);
			return base * sort.dir;
		});
		return sorted;
	}, [
		rows,
		scrapped,
		system,
		search,
		criticality,
		showKeys,
		columnFilters,
		imageCounts,
		sort,
		ptShown,
	]);

	const shownColumns = useMemo(() => {
		const extraOrdered = GROUP_ORDER.flatMap((group) =>
			EXTRA_COLUMNS.filter((c) => c.group === group && extras.includes(c.id)).map(
				(c) => c.id,
			),
		);
		return [...DEFAULT_COLS, ...extraOrdered] as ColumnId[];
	}, [extras]);

	const filterCount = (criticality ? 1 : 0) + showKeys.length;
	const selectedRows = visible.filter((r) => selected.has(r.hexagonId));
	const selectedCount = selectedRows.length;
	const allVisibleSelected =
		visible.length > 0 && visible.every((r) => selected.has(r.hexagonId));
	const someVisibleSelected = visible.some((r) => selected.has(r.hexagonId));

	const systemLabel = useMemo(() => {
		if (selectionIsAll(system)) return t("system.all");
		const s1Count = Object.keys(system.s1).length;
		const s2Count = Object.entries(system.s1).reduce((n, [code, picked]) => {
			if (picked.length) return n + picked.length;
			const s1 = systems.find((s) => s.code === code);
			return n + (s1?.children.length ?? 0);
		}, 0);
		return t("system.summary", { s1: s1Count, s2: s2Count });
	}, [system, systems, t]);

	const resetAll = () => {
		setSearch("");
		setCriticality("");
		setShowKeys([]);
		setColumnFilters({});
		setSystem({ s1: {} });
		setForcedExtras([]);
		const next = new URLSearchParams(searchParams.toString());
		next.delete("s1");
		next.delete("s2");
		next.delete("filter");
		router.replace(`/profile?${next.toString()}`, { scroll: false });
	};

	const hasAnyFilter =
		!!search ||
		!!criticality ||
		showKeys.length > 0 ||
		!selectionIsAll(system) ||
		Object.keys(columnFilters).length > 0;

	useEffect(() => {
		if (!filterOpen) return;
		const onDoc = (e: MouseEvent) => {
			const target = e.target as Node;
			if (filterBtnRef.current?.contains(target)) return;
			const panel = document.getElementById("all-hoses-filter");
			if (panel?.contains(target)) return;
			setFilterOpen(false);
			filterBtnRef.current?.focus();
		};
		const onKey = (e: KeyboardEvent) => {
			if (e.key === "Escape") {
				setFilterOpen(false);
				filterBtnRef.current?.focus();
			}
		};
		document.addEventListener("mousedown", onDoc);
		window.addEventListener("keydown", onKey);
		return () => {
			document.removeEventListener("mousedown", onDoc);
			window.removeEventListener("keydown", onKey);
		};
	}, [filterOpen]);

	useEffect(() => {
		if (!columnsOpen) return;
		const onDoc = (e: MouseEvent) => {
			const target = e.target as Node;
			if (columnsBtnRef.current?.contains(target)) return;
			const panel = document.getElementById("all-hoses-columns");
			if (panel?.contains(target)) return;
			setColumnsOpen(false);
		};
		const onKey = (e: KeyboardEvent) => {
			if (e.key === "Escape") setColumnsOpen(false);
		};
		document.addEventListener("mousedown", onDoc);
		window.addEventListener("keydown", onKey);
		return () => {
			document.removeEventListener("mousedown", onDoc);
			window.removeEventListener("keydown", onKey);
		};
	}, [columnsOpen]);

	useEffect(() => {
		if (!actionsOpen && !rowMenu) return;
		const close = () => {
			setActionsOpen(false);
			setRowMenu(null);
		};
		const onDoc = (e: MouseEvent) => {
			const target = e.target as HTMLElement;
			if (target.closest("[data-hose-actions]")) return;
			close();
		};
		const onKey = (e: KeyboardEvent) => {
			if (e.key === "Escape") close();
		};
		document.addEventListener("mousedown", onDoc);
		window.addEventListener("keydown", onKey);
		return () => {
			document.removeEventListener("mousedown", onDoc);
			window.removeEventListener("keydown", onKey);
		};
	}, [actionsOpen, rowMenu]);

	useEffect(() => {
		if (scrapIds) scrapCancelRef.current?.focus();
	}, [scrapIds]);

	const toggleSort = (key: ColumnId) => {
		setSort((prev) =>
			prev.key === key
				? { key, dir: (prev.dir * -1) as 1 | -1 }
				: { key, dir: 1 },
		);
	};

	const addIdsToCart = async (ids: string[]) => {
		const buyable = rows.filter(
			(r) => ids.includes(r.hexagonId) && !isDirectPurchaseBlocked(r),
		);
		if (!buyable.length) {
			toast.error(t("nonePurchasable"));
			return;
		}
		setAdding(true);
		try {
			await postCartKit(
				buyable.map((r) => ({
					hexagonId: Number(r.hexagonId),
					quantity: 1,
					warehouseNumber: profile?.defaultWarehouseNumber,
					companyNumber: profile?.defaultCompanyNumber,
				})),
			);
			setIsCartChanging(!isCartChanging);
			showCartNotification({
				itemName:
					buyable.length === 1 ? buyable[0].description || buyable[0].hexagonId : `${buyable.length}`,
				itemNumber: buyable.length === 1 ? buyable[0].hexagonId : "",
				quantity: buyable.length,
			});
		} catch {
			toast.error(t("cartFailed"));
		} finally {
			setAdding(false);
		}
	};

	const openActionsFor = (ids: string[]) => setMenuIds(ids);

	const runMenu = (action: string) => {
		const ids = menuIds.length ? menuIds : selectedRows.map((r) => r.hexagonId);
		setActionsOpen(false);
		setRowMenu(null);
		if (!ids.length && action !== "selectAll") return;
		if (action === "cart") void addIdsToCart(ids);
		if (action === "rfq" || action.startsWith("report")) {
			setRfqIds(ids);
			setRfqOpen(true);
		}
		if (action === "contact") {
			setSupportIds(ids);
			setSupportOpen(true);
		}
		if (action === "printTess" || action === "printCustomer") {
			setPrintIds(ids);
			setPrintOpen(true);
		}
		if (action === "printTags") {
			setPrintIds(ids);
			setPrintTagsOpen(true);
		}
		if (action === "export") {
			const exportRows = rows.filter((r) => ids.includes(r.hexagonId));
			downloadXlsx(
				"hoses.xlsx",
				"Hoses",
				["POS ID", "Cust. ID", "Description", "S1", "S2", "TESS order no.", "Status"],
				exportRows.map((r) => [
					r.hexagonId,
					r.customerId,
					r.description,
					r.s1Name,
					r.s2Name,
					r.orderNo,
					t(`status.${statusOf(r, ptShown)}`),
				]),
			);
		}
		if (action === "selectAll") {
			setSelected(
				allVisibleSelected ? new Set() : new Set(visible.map((r) => r.hexagonId)),
			);
		}
		if (action === "scrap") setScrapIds(ids);
	};

	const confirmScrap = () => {
		if (!scrapIds) return;
		setScrapped((prev) => {
			const next = new Set(prev);
			scrapIds.forEach((id) => next.add(id));
			return next;
		});
		setSelected(new Set());
		toast.success(t("scrap.toast", { count: scrapIds.length }));
		setScrapIds(null);
	};

	const chips = useMemo(() => {
		const list: { key: string; label: string; clear: () => void }[] = [];
		Object.entries(system.s1).forEach(([code, picked]) => {
			const s1 = systems.find((s) => s.code === code);
			const name = s1?.name || code;
			if (!picked.length) {
				list.push({
					key: `s1-${code}`,
					label: `S1: ${name}`,
					clear: () =>
						setSystem((prev) => {
							const next = { s1: { ...prev.s1 } };
							delete next.s1[code];
							return next;
						}),
				});
			} else {
				picked.forEach((s2) => {
					const s2Name = s1?.children.find((c) => c.code === s2)?.name || s2;
					list.push({
						key: `s2-${code}-${s2}`,
						label: `S2: ${s2Name}`,
						clear: () =>
							setSystem((prev) => {
								const rest = (prev.s1[code] ?? []).filter((c) => c !== s2);
								const next = { s1: { ...prev.s1 } };
								if (rest.length) next.s1[code] = rest;
								else delete next.s1[code];
								return next;
							}),
					});
				});
			}
		});
		if (criticality) {
			list.push({
				key: "crit",
				label: criticality,
				clear: () => setCriticality(""),
			});
		}
		showKeys.forEach((key) => {
			list.push({
				key,
				label: t(`show.${key}`),
				clear: () => setShowKeys((prev) => prev.filter((k) => k !== key)),
			});
		});
		if (search.trim()) {
			list.push({
				key: "search",
				label: t("searchChip", { query: search.trim() }),
				clear: () => setSearch(""),
			});
		}
		return list;
	}, [system, systems, criticality, showKeys, search, t]);

	const onGalleryCount = useCallback((id: string, count: number) => {
		setImageCounts((prev) => ({ ...prev, [id]: count }));
	}, []);

	const widthOf = (id: ColumnId) => {
		if (id in DEFAULT_WIDTHS) return DEFAULT_WIDTHS[id as keyof typeof DEFAULT_WIDTHS];
		return EXTRA_COLUMNS.find((c) => c.id === id)?.width ?? 140;
	};

	const tableMin = 40 + 88 + shownColumns.reduce((n, id) => n + widthOf(id), 0);

	const groupSpans = GROUP_ORDER.map((group) => ({
		group,
		cols: EXTRA_COLUMNS.filter((c) => c.group === group && extras.includes(c.id)),
	})).filter((g) => g.cols.length > 0);

	return (
		<TooltipProvider>
			<div className="overflow-x-hidden">
				<div className="mb-4 flex items-start justify-between gap-4">
					<h1 className="text-2xl font-semibold text-[#0F1912]">{t("title")}</h1>
					<button
						type="button"
						onClick={() => setSystemOpen(true)}
						className="inline-flex h-9 items-center gap-2 rounded-md border border-[#C1C4C2] bg-white px-3 text-sm font-medium text-[#0F1912]">
						{systemLabel}
					</button>
				</div>

				<div
					className="flex min-w-0 flex-col overflow-x-hidden rounded-lg border border-[#E8EAE9] bg-white"
					style={{ minHeight: "calc(100vh - 220px)" }}>
					{scrapReceipt ? (
						<div className="flex items-center gap-3 border-b border-[#E8EAE9] px-4 py-3">
							<span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#009640] text-white">
								<Check className="h-4 w-4" />
							</span>
							<p className="text-sm font-semibold text-[#0F1912]">
								{t("scrapReceipt.title", { id: scrapReceipt })}
							</p>
							<p className="text-sm text-[#5A615D]">{t("scrapReceipt.body")}</p>
							<Button
								variant="outline"
								className="ml-auto h-9"
								onClick={() => setScrapReceipt(null)}>
								{t("close")}
							</Button>
						</div>
					) : null}
					{receipt ? (
						<div className="flex items-center gap-3 border-b border-[#E8EAE9] px-4 py-3">
							<span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#009640] text-white">
								<Check className="h-4 w-4" />
							</span>
							<p className="text-sm font-semibold text-[#0F1912]">
								{t("receipt.title", { id: receipt.id })}
							</p>
							<p className="text-sm text-[#5A615D]">
								{t("receipt.body", { count: receipt.count })}
							</p>
							<div className="ml-auto flex gap-2">
								<Button
									className="h-9 bg-[#009640] text-white hover:bg-[#009640]"
									onClick={() =>
										router.push("/profile?tab=hose-requests", { scroll: false })
									}>
									{t("receipt.view")}
								</Button>
								<Button
									variant="outline"
									className="h-9"
									onClick={() => setReceipt(null)}>
									{t("close")}
								</Button>
							</div>
						</div>
					) : null}

					<div className="flex min-w-0 flex-nowrap items-center justify-between gap-2 px-4 py-3">
						<div className="relative w-[240px] min-w-[148px] max-w-[240px] shrink">
							<Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#5A615D]" />
							<input
								value={search}
								onChange={(e) => setSearch(e.target.value)}
								placeholder={t("searchPlaceholder")}
								className="h-9 w-full rounded-md border border-[#C1C4C2] pr-3 pl-9 text-sm outline-none"
							/>
						</div>
						<p className="shrink-0 whitespace-nowrap text-sm text-[#0F1912]">
							{t("total")}{" "}
							<span className="font-semibold">{isLoading ? "…" : visible.length}</span>
						</p>
						<div className="relative flex shrink-0 items-center gap-2">
							<button
								ref={filterBtnRef}
								type="button"
								onClick={() => setFilterOpen((v) => !v)}
								className="inline-flex h-9 items-center gap-2 rounded-md border border-[#C1C4C2] bg-white px-3 text-sm font-medium">
								<Filter className="h-4 w-4" />
								{t("filter")}
								{filterCount > 0 ? (
									<span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#009640] px-1 text-xs text-white">
										{filterCount}
									</span>
								) : null}
							</button>
							<button
								type="button"
								aria-label={t("reset")}
								title={t("reset")}
								onClick={resetAll}
								className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[#C1C4C2] bg-white">
								<RotateCcw className="h-4 w-4" />
							</button>
							{filterOpen ? (
								<div
									id="all-hoses-filter"
									className="absolute top-11 left-0 z-20 w-72 rounded-md border border-[#E8EAE9] bg-white p-4 shadow-lg">
									<p className="text-xs font-semibold tracking-wide text-[#5A615D]">
										{t("criticality")}
									</p>
									<select
										value={criticality}
										onChange={(e) => setCriticality(e.target.value)}
										className="mt-2 h-9 w-full rounded-md border border-[#C1C4C2] px-2 text-sm">
										<option value="">{t("allCriticality")}</option>
										{criticalities.map((name) => (
											<option
												key={name}
												value={name}>
												{name}
											</option>
										))}
									</select>
									<p className="mt-4 text-xs font-semibold tracking-wide text-[#5A615D]">
										{t("showWith")}
									</p>
									<div className="mt-2 space-y-2">
										{SHOW_KEYS.map((key) => (
											<label
												key={key}
												className="flex items-center gap-2 text-sm">
												<Checkbox
													checked={showKeys.includes(key)}
													onCheckedChange={(v) =>
														setShowKeys((prev) =>
															v === true
																? [...prev, key]
																: prev.filter((k) => k !== key),
														)
													}
												/>
												{t(`show.${key}`)}
											</label>
										))}
									</div>
								</div>
							) : null}
						</div>
						<div
							data-hose-actions
							className="relative flex shrink-0 items-center gap-2">
							<div className="relative">
							<Tooltip>
								<TooltipTrigger asChild>
									<span>
										<button
											type="button"
											disabled={selectedCount === 0}
											onMouseDown={(e) => e.stopPropagation()}
											onClick={() => {
												openActionsFor(selectedRows.map((r) => r.hexagonId));
												setActionsOpen((v) => !v);
												setRowMenu(null);
											}}
											className={cn(
												"inline-flex h-9 w-[118px] items-center justify-center gap-2 rounded-md border px-3 text-sm font-medium",
												selectedCount
													? "border-[#005522] bg-[#005522] text-white"
													: "border-[#C1C4C2] bg-white text-[#0F1912] disabled:opacity-60",
											)}>
											{t("actions")}
											<span
												className={cn(
													"inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-xs",
													selectedCount ? "bg-white text-[#005522]" : "bg-[#E8EAE9]",
												)}>
												{visible.length === 0 ? 0 : selectedCount}
											</span>
										</button>
									</span>
								</TooltipTrigger>
								{selectedCount === 0 ? (
									<TooltipContent>{t("selectFirst")}</TooltipContent>
								) : null}
							</Tooltip>
							{actionsOpen ? (
								<div
									className="absolute top-11 right-0 z-30 w-80 rounded-md border border-[#E8EAE9] bg-white py-2 shadow-lg"
									onMouseDown={(e) => e.stopPropagation()}>
									<ActionsMenu
										heading={t("selectedHoses", { count: selectedCount })}
										allSelected={allVisibleSelected}
										onAction={runMenu}
										t={t}
									/>
								</div>
							) : null}
							</div>
							<button
								type="button"
								disabled={selectedCount === 0 || adding}
								onClick={() =>
									void addIdsToCart(selectedRows.map((r) => r.hexagonId))
								}
								className="inline-flex h-9 w-16 items-center justify-center gap-1 rounded-md border border-[#C1C4C2] bg-white disabled:opacity-60">
								<ShoppingCart className="h-4 w-4" />
								<span className="text-xs">{selectedCount}</span>
							</button>
							{selectedCount > 0 ? (
								<span className="text-sm whitespace-nowrap text-[#0F1912]">
									{t("selected", { count: selectedCount })} ·{" "}
									<button
										type="button"
										className="font-medium text-[#005522]"
										onClick={() => setSelected(new Set())}>
										{t("clear")}
									</button>
								</span>
							) : null}
						</div>
						<div className="relative flex shrink-0 items-center gap-2">
							<button
								type="button"
								className="inline-flex h-9 shrink-0 items-center gap-1 rounded-md border border-[#009640] bg-white px-3 text-sm font-medium text-[#005522]">
								+ {t("addHose")}
							</button>
							<button
								ref={columnsBtnRef}
								type="button"
								aria-label={t("customise")}
								onClick={() => setColumnsOpen((v) => !v)}
								className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[#C1C4C2] bg-white">
								<Columns3 className="h-4 w-4" />
							</button>
							{columnsOpen ? (
								<div
									id="all-hoses-columns"
									className="absolute top-11 right-0 z-20 max-h-[70vh] w-80 overflow-y-auto rounded-md border border-[#E8EAE9] bg-white p-4 shadow-lg">
									<p className="font-semibold">{t("customise")}</p>
									<p className="text-sm text-[#5A615D]">
										{t("columnsShown", { count: extras.length })}
									</p>
									<label className="mt-3 flex items-center gap-2 text-sm">
										<Checkbox
											checked={
												extras.length === EXTRA_COLUMNS.length
													? true
													: extras.length
														? "indeterminate"
														: false
											}
											onCheckedChange={(v) =>
												persistExtras(
													v === true ? EXTRA_COLUMNS.map((c) => c.id) : [],
												)
											}
										/>
										{t("selectAll")}
									</label>
									<p className="mt-2 text-xs text-[#5A615D]">{t("alwaysShown")}</p>
									{GROUP_ORDER.map((group) => {
										const cols = EXTRA_COLUMNS.filter((c) => c.group === group);
										const on = cols.filter((c) => extras.includes(c.id)).length;
										return (
											<div
												key={group}
												className="mt-3">
												<div className="flex items-center gap-2">
													<Checkbox
														checked={
															on === cols.length
																? true
																: on
																	? "indeterminate"
																	: false
														}
														onCheckedChange={(v) => {
															const ids = cols.map((c) => c.id);
															persistExtras(
																v === true
																	? [...new Set([...savedExtras, ...ids])]
																	: savedExtras.filter((id) => !ids.includes(id)),
															);
														}}
													/>
													<span className="flex-1 text-sm font-medium">
														{t(`groups.${group}`)}
													</span>
													<span className="text-xs text-[#5A615D]">
														{on} of {cols.length}
													</span>
												</div>
												{group === "pressureTest" ? (
													<p className="mt-1 pl-6 text-xs text-[#5A615D]">
														{t("ptHint")}
													</p>
												) : null}
												<div className="mt-1 space-y-1 pl-6">
													{cols.map((col) => (
														<label
															key={col.id}
															className="flex items-center gap-2 text-sm">
															<Checkbox
																checked={extras.includes(col.id)}
																onCheckedChange={(v) => {
																	if (v === true) {
																		persistExtras([...new Set([...savedExtras, col.id])]);
																	} else {
																		persistExtras(savedExtras.filter((id) => id !== col.id));
																		setForcedExtras((prev) =>
																			prev.filter((id) => id !== col.id),
																		);
																	}
																}}
															/>
															{t(`cols.${col.id}`)}
														</label>
													))}
												</div>
											</div>
										);
									})}
									<div className="mt-4 flex items-center justify-between">
										<button
											type="button"
											className="text-sm text-[#005522]"
											onClick={() => persistExtras([])}>
											{t("resetDefault")}
										</button>
										<Button
											variant="outline"
											onClick={() => setColumnsOpen(false)}>
											{t("done")}
										</Button>
									</div>
									<p className="mt-2 text-xs text-[#5A615D]">{t("savedHint")}</p>
								</div>
							) : null}
						</div>
					</div>

					<div className="flex h-10 items-center gap-2 overflow-x-auto border-y border-[#E8EAE9] px-4">
						{chips.length === 0 ? (
							<span className="text-sm text-[#5A615D]">{t("noFilters")}</span>
						) : (
							<>
								<span className="shrink-0 text-sm text-[#5A615D]">
									{t("activeFilters")}
								</span>
								{chips.map((chip) => (
									<span
										key={chip.key}
										className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#DCF7E0] px-2 py-0.5 text-xs text-[#005522]">
										{chip.label}
										<button
											type="button"
											aria-label={t("removeFilter")}
											onClick={chip.clear}>
											<X className="h-3 w-3" />
										</button>
									</span>
								))}
							</>
						)}
					</div>

					<div className="min-h-0 flex-1 overflow-x-auto">
						<table
							className="w-full border-collapse text-sm"
							style={{ minWidth: tableMin }}>
							<thead className="sticky top-0 z-10 bg-white">
								{groupSpans.length > 0 ? (
									<tr>
										<th className="w-10" />
										{DEFAULT_COLS.map((id) => (
											<th key={id} />
										))}
										{groupSpans.map((g) => (
											<th
												key={g.group}
												colSpan={g.cols.length}
												className="border-b border-[#E8EAE9] px-2 py-1 text-left text-xs font-semibold text-[#5A615D]">
												{t(`groups.${g.group}`)}
											</th>
										))}
										<th />
									</tr>
								) : null}
								<tr className="border-b border-[#E8EAE9]">
									<th className="w-10 px-2 py-2">
										<Checkbox
											checked={
												allVisibleSelected
													? true
													: someVisibleSelected
														? "indeterminate"
														: false
											}
											onCheckedChange={(v) =>
												setSelected(
													v === true
														? new Set(visible.map((r) => r.hexagonId))
														: new Set(),
												)
											}
										/>
									</th>
									{shownColumns.map((id) => (
										<th
											key={id}
											style={{ width: widthOf(id), minWidth: widthOf(id) }}
											className="px-2 py-2 text-left font-medium text-[#0F1912]">
											<button
												type="button"
												onClick={() => toggleSort(id)}
												className="inline-flex items-center gap-1">
												{t(`cols.${id}`)}
												{sort.key === id ? (
													sort.dir === 1 ? (
														<ArrowDown className="h-3.5 w-3.5" />
													) : (
														<ArrowUp className="h-3.5 w-3.5" />
													)
												) : (
													<ChevronsUpDown className="h-3.5 w-3.5 text-[#5A615D]" />
												)}
											</button>
										</th>
									))}
									<th className="w-[88px] px-2 py-2 text-left font-medium">
										{t("cols.actions")}
									</th>
								</tr>
								<tr className="border-b border-[#E8EAE9] bg-[#F8F9F8]">
									<th className="px-2 py-1" />
									{shownColumns.map((id) => (
										<th
											key={id}
											className="px-2 py-1 font-normal">
											{FILTERABLE.has(id) && id !== "status" ? (
												<HoseColumnFilter
													kind={columnKind(id)}
													value={columnFilters[id]}
													onChange={(next) =>
														setColumnFilters((prev) => {
															const copy = { ...prev };
															if (!next) delete copy[id];
															else copy[id] = next;
															return copy;
														})
													}
												/>
											) : null}
										</th>
									))}
									<th />
								</tr>
							</thead>
							<tbody>
								{isLoading ? (
									<tr>
										<td
											colSpan={shownColumns.length + 2}
											className="px-4 py-8 text-center text-[#5A615D]">
											{t("loading")}
										</td>
									</tr>
								) : visible.length === 0 ? (
									<tr>
										<td
											colSpan={shownColumns.length + 2}
											className="px-4 py-8 text-center text-sm text-[#5A615D]">
											{t("noResults")}{" "}
											{hasAnyFilter ? (
												<button
													type="button"
													className="font-medium text-[#005522] underline"
													onClick={resetAll}>
													{t("reset")}
												</button>
											) : null}
										</td>
									</tr>
								) : (
									visible.map((row) => (
										<HoseRow
											key={row.hexagonId}
											row={row}
											columns={shownColumns}
											ptShown={ptShown}
											selected={selected.has(row.hexagonId)}
											imageCount={imageCounts[row.hexagonId]}
											onToggle={() =>
												setSelected((prev) => {
													const next = new Set(prev);
													if (next.has(row.hexagonId)) next.delete(row.hexagonId);
													else next.add(row.hexagonId);
													return next;
												})
											}
											onOpen={() => goToHose?.(row.hexagonId)}
											onCart={() => void addIdsToCart([row.hexagonId])}
											onMenu={(el) => {
												galleryOpener.current = el;
												openActionsFor([row.hexagonId]);
												const rect = el.getBoundingClientRect();
												setRowMenu((cur) =>
													cur?.id === row.hexagonId
														? null
														: {
																id: row.hexagonId,
																top: rect.bottom + 4,
																left: Math.max(8, rect.right - 320),
															},
												);
												setActionsOpen(false);
											}}
											onImages={(el) => {
												galleryOpener.current = el;
												setGalleryId(row.hexagonId);
											}}
											t={t}
										/>
									))
								)}
							</tbody>
						</table>
					</div>
				</div>
			</div>

			{rowMenu
				? createPortal(
						<div
							data-hose-actions
						className="fixed z-40 w-80 rounded-md border border-[#E8EAE9] bg-white py-2 shadow-lg"
							style={{ top: rowMenu.top, left: rowMenu.left }}
							onMouseDown={(e) => e.stopPropagation()}>
							<ActionsMenu
								heading={t("hoseHeading", { id: rowMenu.id })}
								allSelected={allVisibleSelected}
								onAction={runMenu}
								t={t}
							/>
						</div>,
						document.body,
					)
				: null}

			{systemOpen ? (
				<SelectSystemDrawer
					systems={systems}
					totalHoses={rows.filter((r) => !scrapped.has(r.hexagonId)).length}
					value={system}
					onClose={() => setSystemOpen(false)}
					onContact={() => {
						setSystemOpen(false);
						setSupportIds([]);
						setSupportOpen(true);
					}}
					onApply={(next) => {
						setSystem(next);
						setSystemOpen(false);
					}}
				/>
			) : null}

			{galleryId ? (
				<HoseImagesGallery
					hexagonId={galleryId}
					onCount={onGalleryCount}
					onClose={() => {
						setGalleryId(null);
						galleryOpener.current?.focus();
					}}
				/>
			) : null}

			{scrapIds ? (
				<div className="fixed inset-0 z-50 flex items-center justify-center">
					<button
						type="button"
						aria-label={t("cancel")}
						className="absolute inset-0 bg-black/40"
						onClick={() => setScrapIds(null)}
					/>
					<div
						role="dialog"
						aria-modal="true"
						className="relative w-[440px] max-w-[calc(100%-2rem)] rounded-lg bg-white p-6 shadow-lg"
						onKeyDown={(e) => {
							if (e.key === "Escape") setScrapIds(null);
							if (e.key === "Tab") {
								const root = e.currentTarget;
								const items = [...root.querySelectorAll<HTMLElement>("button")];
								const [first] = items;
								const last = items.at(-1);
								if (e.shiftKey && document.activeElement === first) {
									e.preventDefault();
									last?.focus();
								} else if (!e.shiftKey && document.activeElement === last) {
									e.preventDefault();
									first?.focus();
								}
							}
						}}>
						<h2 className="text-lg font-semibold">{t("scrap.title")}</h2>
						<p className="mt-2 text-sm text-[#5A615D]">
							{scrapIds.length === 1
								? t("scrap.one", { id: scrapIds[0] })
								: t("scrap.many", { count: scrapIds.length })}
						</p>
						<div className="mt-6 flex justify-end gap-2">
							<button
								ref={scrapCancelRef}
								type="button"
								onClick={() => setScrapIds(null)}
								className="inline-flex h-9 items-center rounded-md border border-[#5A615D] px-4 text-sm text-[#5A615D]">
								{t("cancel")}
							</button>
							<Button
								className="bg-[#C81E1E] text-white hover:bg-[#a81818]"
								onClick={confirmScrap}>
								{t("scrap.confirm")}
							</Button>
						</div>
					</div>
				</div>
			) : null}

			<EquinorSupportDialog
				open={supportOpen}
				onOpenChange={setSupportOpen}
				profile={profile}
				selectedIds={supportIds}
			/>
			<RFQRequestDialog
				open={rfqOpen}
				onOpenChange={setRfqOpen}
				profile={profile}
				selectedIds={rfqIds}
				onSent={(info) => setReceipt(info)}
			/>
			<PrintTagsDialog
				open={printTagsOpen}
				onOpenChange={setPrintTagsOpen}
				selectedIds={printIds}
				previewUrl="/images/presentation.png"
			/>
			<PrintCertificatesDialog
				open={printOpen}
				onOpenChange={setPrintOpen}
				selectedIds={printIds}
				pdfUrl="https://www.orimi.com/pdf-test.pdf"
			/>
		</TooltipProvider>
	);
}

function ActionsMenu({
	heading,
	allSelected,
	onAction,
	t,
}: {
	heading: string;
	allSelected: boolean;
	onAction: (action: string) => void;
	t: (key: string, values?: Record<string, string | number>) => string;
}) {
	const item = (action: string, label: string, danger = false) => (
		<button
			type="button"
			onClick={() => onAction(action)}
			className={cn(
				"block w-full px-3 py-1.5 text-left text-sm hover:bg-[#F8F9F8]",
				danger ? "text-[#C81E1E]" : "text-[#0F1912]",
			)}>
			{label}
		</button>
	);
	const head = (label: string) => (
		<p className="px-3 pt-2 pb-1 text-[11px] font-semibold tracking-wide text-[#5A615D]">
			{label}
		</p>
	);
	return (
		<div>
			<p className="px-3 pb-1 text-sm font-semibold">{heading}</p>
			{head(t("menu.request"))}
			{item("rfq", t("menu.rfq"))}
			{item("contact", t("menu.contact"))}
			{head(t("menu.report"))}
			{item("reportRepl", t("menu.reportRepl"))}
			{item("reportReplPt", t("menu.reportReplPt"))}
			{item("reportPt", t("menu.reportPt"))}
			{head(t("menu.print"))}
			{item("printTess", t("menu.printTess"))}
			{item("printCustomer", t("menu.printCustomer"))}
			{item("printTags", t("menu.printTags"))}
			{head(t("menu.table"))}
			{item("export", t("menu.export"))}
			{item("selectAll", allSelected ? t("menu.deselectAll") : t("menu.selectAll"))}
			<div className="my-1 border-t border-[#E8EAE9]" />
			{item("scrap", t("menu.scrap"), true)}
		</div>
	);
}

function HoseRow({
	row,
	columns,
	ptShown,
	selected,
	imageCount,
	onToggle,
	onOpen,
	onCart,
	onMenu,
	onImages,
	t,
}: {
	row: AllHoseRow;
	columns: ColumnId[];
	ptShown: boolean;
	selected: boolean;
	imageCount?: number;
	onToggle: () => void;
	onOpen: () => void;
	onCart: () => void;
	onMenu: (el: HTMLElement) => void;
	onImages: (el: HTMLElement) => void;
	t: (key: string, values?: Record<string, string | number>) => string;
}) {
	const status = statusOf(row, ptShown);
	return (
		<tr className="border-b border-[#E8EAE9]">
			<td className="px-2 py-2">
				<Checkbox
					checked={selected}
					onCheckedChange={onToggle}
				/>
			</td>
			{columns.map((id) => (
				<td
					key={id}
					className="px-2 py-2 align-top text-[#0F1912]">
					{id === "posId" ? (
						<div>
							<button
								type="button"
								onClick={onOpen}
								className="font-semibold underline">
								{row.hexagonId}
							</button>
							{row.customerId ? (
								<p className="text-xs text-[#5A615D]">
									{t("custId", { id: row.customerId })}
								</p>
							) : null}
						</div>
					) : id === "description" ? (
						<p className="line-clamp-2">{row.description}</p>
					) : id === "status" ? (
						<Tooltip>
							<TooltipTrigger asChild>
								<span className="inline-flex">
									{status === "action" ? (
										<CircleAlert className="h-4 w-4 text-[#C81E1E]" />
									) : status === "follow" ? (
										<AlertTriangle className="h-4 w-4 text-[#C58A00]" />
									) : (
										<Check className="h-4 w-4 text-[#009640]" />
									)}
								</span>
							</TooltipTrigger>
							<TooltipContent>{t(`status.${status}`)}</TooltipContent>
						</Tooltip>
					) : id === "images" ? (
						<button
							type="button"
							className="underline"
							onClick={(e) => onImages(e.currentTarget)}>
							{imageCount ?? "…"}
						</button>
					) : id === "failed" ? (
						row.failed ? (
							<span>
								<span className="rounded bg-[#FDECEC] px-1.5 py-0.5 text-xs text-[#C81E1E]">
									{t("failedBadge")}
								</span>{" "}
								{formatHoseDate(row.inspectedDate)}
							</span>
						) : null
					) : (
						cellText(row, id, imageCount) || "—"
					)}
				</td>
			))}
			<td className="relative px-2 py-2">
				<div className="flex items-center gap-1">
					<button
						type="button"
						aria-label={t("addToCart")}
						onClick={onCart}
						className="rounded p-1 hover:bg-[#F8F9F8]">
						<ShoppingCart className="h-4 w-4" />
					</button>
					<button
						type="button"
						aria-label={t("actions")}
						data-hose-actions
						onMouseDown={(e) => e.stopPropagation()}
						onClick={(e) => onMenu(e.currentTarget)}
						className="rounded p-1 hover:bg-[#F8F9F8]">
						···
					</button>
				</div>
			</td>
		</tr>
	);
}
