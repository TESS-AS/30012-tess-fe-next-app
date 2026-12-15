"use client";

import {
	useCallback,
	useEffect,
	useId,
	useMemo,
	useRef,
	useState,
} from "react";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { createS2Code } from "@/services/assets.service";
import { ChevronDown, Loader2, Plus, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "react-toastify";

export interface S2Option {
	/** S2 id (integer). Required for the PATCH cartline call. */
	id: number;
	/** Display name — what the user types against + what we show once selected. */
	name: string;
	/** Optional short code shown beside the name in the dropdown. */
	code?: string;
}

interface S2SearchComboboxProps {
	/** Full list of S2s available for the parent S1. Filtered FE-side. */
	options: S2Option[];
	/** Currently selected S2 (controlled). */
	value: S2Option | null;
	onChange: (next: S2Option | null) => void;
	/** S1 id required to let the user create a new S2 under it. If null,
	 *  the "Opprett ny posisjon" footer row is hidden (we don't know where
	 *  to attach the new S2). */
	s1Id: number | null;
	disabled?: boolean;
}

/** Searchable S2 dropdown for the "Posisjon og detaljer" panel.
 *
 *  - Filters the provided `options` list by the typed query (case-
 *    insensitive, name OR code).
 *  - Shows an "X resultater" counter when there's a non-empty query.
 *  - When the typed text exactly matches nothing and an S1 is known,
 *    offers a "Opprett ny posisjon «…»" footer row that POSTs to
 *    /asset/createS2Code, then selects the freshly created S2. */
export function S2SearchCombobox({
	options,
	value,
	onChange,
	s1Id,
	disabled,
}: S2SearchComboboxProps) {
	const t = useTranslations("Cart.review.positionPanel");
	const inputId = useId();
	const listboxId = useId();
	const containerRef = useRef<HTMLDivElement>(null);

	const [query, setQuery] = useState("");
	const [isOpen, setIsOpen] = useState(false);
	const [activeIndex, setActiveIndex] = useState(-1);
	const [isCreating, setIsCreating] = useState(false);

	// Close on click outside.
	useEffect(() => {
		const onDocClick = (e: MouseEvent) => {
			if (!containerRef.current?.contains(e.target as Node)) {
				setIsOpen(false);
			}
		};
		document.addEventListener("mousedown", onDocClick);
		return () => document.removeEventListener("mousedown", onDocClick);
	}, []);

	// Filtered results (name OR code). When there's no query, show the
	// whole list — matches the design of showing current S2 selected with
	// the dropdown ready to pick an alternative.
	const results = useMemo(() => {
		const q = query.trim().toLowerCase();
		if (!q) return options;
		return options.filter(
			(o) =>
				o.name.toLowerCase().includes(q) ||
				(o.code?.toLowerCase().includes(q) ?? false),
		);
	}, [options, query]);

	const trimmedQuery = query.trim();
	const hasExactMatch = useMemo(() => {
		if (!trimmedQuery) return false;
		const q = trimmedQuery.toLowerCase();
		return options.some((o) => o.name.toLowerCase() === q);
	}, [options, trimmedQuery]);
	const showCreateOption = trimmedQuery.length > 0 && !hasExactMatch && !!s1Id;

	// Reset active index when the list shifts so ArrowDown doesn't jump
	// to a stale slot.
	const totalOptions = results.length + (showCreateOption ? 1 : 0);
	useEffect(() => {
		setActiveIndex(-1);
	}, [totalOptions, isOpen]);

	const selectResult = useCallback(
		(o: S2Option) => {
			onChange(o);
			setQuery("");
			setIsOpen(false);
			setActiveIndex(-1);
		},
		[onChange],
	);

	const handleCreate = useCallback(async () => {
		if (!s1Id || !trimmedQuery || isCreating) return;
		setIsCreating(true);
		try {
			const created = await createS2Code(s1Id, trimmedQuery);
			if (!created) throw new Error("createS2Code returned null");
			selectResult({
				id: created.s2_id,
				code: created.s2_code,
				name: created.s2_name,
			});
			toast.success(t("createSuccess", { name: created.s2_name }));
		} catch {
			toast.error(t("createFailed"));
		} finally {
			setIsCreating(false);
		}
	}, [s1Id, trimmedQuery, isCreating, selectResult, t]);

	const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
		if (e.key === "ArrowDown") {
			e.preventDefault();
			if (!isOpen) setIsOpen(true);
			setActiveIndex((i) =>
				totalOptions ? (i + 1) % totalOptions : -1,
			);
		} else if (e.key === "ArrowUp") {
			e.preventDefault();
			setActiveIndex((i) =>
				totalOptions ? (i <= 0 ? totalOptions - 1 : i - 1) : -1,
			);
		} else if (e.key === "Enter") {
			if (!isOpen) return;
			if (activeIndex >= 0 && activeIndex < results.length) {
				e.preventDefault();
				selectResult(results[activeIndex]);
			} else if (
				activeIndex === results.length &&
				showCreateOption
			) {
				e.preventDefault();
				void handleCreate();
			}
		} else if (e.key === "Escape") {
			setIsOpen(false);
			setActiveIndex(-1);
		}
	};

	return (
		<div
			ref={containerRef}
			className="relative">
			<div className="relative">
				<Search
					className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#5A615D]"
					aria-hidden
				/>
				<Input
					id={inputId}
					type="text"
					value={isOpen ? query : (value?.name ?? "")}
					placeholder={t("searchPlaceholder")}
					disabled={disabled}
					onChange={(e) => {
						setQuery(e.target.value);
						setIsOpen(true);
					}}
					onFocus={() => {
						setIsOpen(true);
						setQuery("");
					}}
					onKeyDown={handleKeyDown}
					className="h-10 pr-9 pl-9"
					role="combobox"
					aria-expanded={isOpen}
					aria-autocomplete="list"
					aria-controls={listboxId}
					aria-activedescendant={
						activeIndex >= 0 ? `${listboxId}-opt-${activeIndex}` : undefined
					}
				/>
				<ChevronDown
					className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-[#5A615D]"
					aria-hidden
				/>
			</div>

			{isOpen && (
				<div className="absolute z-50 mt-1 w-full overflow-hidden rounded-md border border-[#C1C4C2] bg-white shadow-lg">
					{query.trim() && (
						<p className="border-b border-[#E5E7E6] px-3 py-1.5 text-xs text-[#5A615D]">
							{t("resultsCount", { count: results.length })}
						</p>
					)}

					<ul
						id={listboxId}
						role="listbox"
						className="max-h-64 overflow-y-auto">
						{results.map((o, i) => (
							<li
								key={o.id}
								id={`${listboxId}-opt-${i}`}
								role="option"
								aria-selected={activeIndex === i || value?.id === o.id}
								onMouseDown={() => selectResult(o)}
								onMouseEnter={() => setActiveIndex(i)}
								className={cn(
									"flex cursor-pointer items-baseline gap-2 px-3 py-2 text-sm hover:bg-[#F0FCF2]",
									activeIndex === i && "bg-[#F0FCF2]",
									value?.id === o.id &&
										"font-semibold text-[#005522]",
								)}>
								<span className="truncate">{o.name}</span>
								{o.code && (
									<span className="ml-auto text-xs text-[#5A615D]">
										{o.code}
									</span>
								)}
							</li>
						))}

						{results.length === 0 && !showCreateOption && (
							<li className="px-3 py-3 text-center text-sm text-[#5A615D]">
								{t("noResults")}
							</li>
						)}

						{showCreateOption && (
							<li
								id={`${listboxId}-opt-${results.length}`}
								role="option"
								aria-selected={activeIndex === results.length}
								onMouseDown={(e) => {
									e.preventDefault();
									void handleCreate();
								}}
								onMouseEnter={() => setActiveIndex(results.length)}
								className={cn(
									"flex cursor-pointer items-center gap-2 border-t border-[#E5E7E6] px-3 py-2 text-sm text-[#005522] hover:bg-[#F0FCF2]",
									activeIndex === results.length && "bg-[#F0FCF2]",
								)}>
								{isCreating ? (
									<Loader2 className="h-4 w-4 animate-spin" />
								) : (
									<Plus className="h-4 w-4" />
								)}
								<span className="truncate">
									{t("createOption", { name: trimmedQuery })}
								</span>
							</li>
						)}
					</ul>
				</div>
			)}
		</div>
	);
}
