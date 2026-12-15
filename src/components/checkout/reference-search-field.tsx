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
import type { LastUsedDimensionEntry } from "@/hooks/useLastUsedDimensions";
import { cn } from "@/lib/utils";
import { searchDimensions } from "@/services/dimensions.service";
import type { SearchDimensionResponse } from "@/types/dimensions.types";
import { useTranslations } from "next-intl";

/** Hard cap on the reference string (mirrors the legacy 35-char manual
 *  field — the order and invoice formats expect at most this much). */
const MAX_REFERENCE_LENGTH = 35;

interface ReferenceSearchFieldProps {
	/** Current free-text value shown in the input. */
	value: string;
	/** Fired whenever the value changes — free text, stored suggestion, or
	 *  last-used. `entry` is set when the user picked a structured suggestion
	 *  (so the LastUsedDimension carries dimensionId + name); null for raw
	 *  free text. */
	onChange: (code: string, entry: LastUsedDimensionEntry | null) => void;
	/** Field label shown above the input. */
	label: string;
	/** Which /dimensionSearch level (1, 2, 3). */
	dimType: 1 | 2 | 3;
	/** parentId filter — set by the parent field's selected dimensionId.
	 *  Undefined for field 1; absent OR null for 2/3 means "no parent
	 *  picked yet". Null is treated as "no filter"; when parent is cleared
	 *  the field is also cleared by the parent (see UserDimensionsInput). */
	parentDimensionId?: number | null;
	/** Entry pulled from useLastUsedDimensions for this slot — shown as
	 *  the top row in the dropdown under a "Sist brukt" heading. */
	recent?: LastUsedDimensionEntry;
	/** Placeholder text — different per slot. */
	placeholder?: string;
	/** Optional helper line rendered below the input (e.g. field 2 shows
	 *  "Forslag filtreres på referanse 1"). */
	helperText?: string;
	disabled?: boolean;
}

export function ReferenceSearchField({
	value,
	onChange,
	label,
	dimType,
	parentDimensionId,
	recent,
	placeholder,
	helperText,
	disabled,
}: ReferenceSearchFieldProps) {
	const t = useTranslations("Checkout.dimensions");
	const inputId = useId();
	const listboxId = useId();
	const containerRef = useRef<HTMLDivElement>(null);

	const [debouncedValue, setDebouncedValue] = useState(value);
	const [results, setResults] = useState<SearchDimensionResponse[]>([]);
	const [isOpen, setIsOpen] = useState(false);
	const [activeIndex, setActiveIndex] = useState(-1);

	// Debounce the search query so we don't fire a /dimensionSearch call
	// per keystroke. 250 ms matches the existing DimensionSearchInput.
	useEffect(() => {
		const handle = setTimeout(() => setDebouncedValue(value), 250);
		return () => clearTimeout(handle);
	}, [value]);

	// Fire /dimensionSearch. parentId only applies for levels 2/3 — for
	// level 1 we always search at the top. For 2/3, if there's no parent
	// yet, we still search (no filter) so the dropdown isn't empty when
	// the user hasn't picked a level-1 value yet.
	useEffect(() => {
		let cancelled = false;
		const fetchResults = async () => {
			try {
				const parent =
					dimType > 1 && parentDimensionId != null
						? String(parentDimensionId)
						: undefined;
				const data = await searchDimensions(
					dimType,
					debouncedValue || undefined,
					parent,
				);
				if (!cancelled) setResults(Array.isArray(data) ? data : []);
			} catch {
				if (!cancelled) setResults([]);
			}
		};
		fetchResults();
		return () => {
			cancelled = true;
		};
	}, [debouncedValue, dimType, parentDimensionId]);

	// Close on click outside.
	useEffect(() => {
		const onClick = (e: MouseEvent) => {
			if (!containerRef.current?.contains(e.target as Node)) {
				setIsOpen(false);
			}
		};
		document.addEventListener("mousedown", onClick);
		return () => document.removeEventListener("mousedown", onClick);
	}, []);

	// Stored results minus the "recent" entry when it already occurs in
	// the API list — we show it once, on top.
	const storedResults = useMemo(() => {
		if (!recent) return results;
		return results.filter(
			(r) => recent.dimensionId == null || r.dimensionId !== recent.dimensionId,
		);
	}, [recent, results]);

	// The free-text option is shown when value is present and doesn't
	// exactly match any suggestion (recent + stored).
	const trimmed = value.trim();
	const hasExactMatch = useMemo(() => {
		if (!trimmed) return false;
		if (recent?.code?.toLowerCase() === trimmed.toLowerCase()) return true;
		return storedResults.some(
			(r) => r.dimensionName?.toLowerCase() === trimmed.toLowerCase(),
		);
	}, [trimmed, recent, storedResults]);
	const showFreeTextOption = trimmed.length > 0 && !hasExactMatch;

	type Option =
		| { kind: "recent"; entry: LastUsedDimensionEntry }
		| { kind: "stored"; entry: SearchDimensionResponse }
		| { kind: "freeText"; value: string };

	const options = useMemo<Option[]>(() => {
		const list: Option[] = [];
		if (recent) list.push({ kind: "recent", entry: recent });
		for (const r of storedResults) list.push({ kind: "stored", entry: r });
		if (showFreeTextOption) list.push({ kind: "freeText", value: trimmed });
		return list;
	}, [recent, storedResults, showFreeTextOption, trimmed]);

	// Reset activeIndex when options shift so ArrowDown doesn't jump to a
	// stale slot.
	useEffect(() => {
		setActiveIndex(-1);
	}, [options.length, isOpen]);

	const pickOption = useCallback(
		(opt: Option) => {
			if (opt.kind === "recent") {
				onChange(opt.entry.code, opt.entry);
			} else if (opt.kind === "stored") {
				onChange(opt.entry.dimensionName, {
					dimensionId: opt.entry.dimensionId,
					code: opt.entry.dimensionName,
					name: null,
				});
			} else {
				onChange(opt.value, null);
			}
			setIsOpen(false);
			setActiveIndex(-1);
		},
		[onChange],
	);

	const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
		if (e.key === "ArrowDown") {
			e.preventDefault();
			if (!isOpen) setIsOpen(true);
			setActiveIndex((i) => (options.length ? (i + 1) % options.length : -1));
		} else if (e.key === "ArrowUp") {
			e.preventDefault();
			setActiveIndex((i) =>
				options.length ? (i <= 0 ? options.length - 1 : i - 1) : -1,
			);
		} else if (e.key === "Enter") {
			if (isOpen && activeIndex >= 0 && options[activeIndex]) {
				e.preventDefault();
				pickOption(options[activeIndex]);
			}
			// Enter with the list closed or without a highlight = keep the
			// free text as-is. We don't preventDefault so form submits work.
		} else if (e.key === "Escape") {
			setIsOpen(false);
			setActiveIndex(-1);
		}
	};

	return (
		<div
			ref={containerRef}
			className="relative">
			<label
				htmlFor={inputId}
				className="mb-1 block text-sm font-medium text-[#0F1912]">
				{label}
			</label>
			<Input
				id={inputId}
				type="text"
				value={value}
				placeholder={placeholder}
				maxLength={MAX_REFERENCE_LENGTH}
				autoComplete="off"
				disabled={disabled}
				onChange={(e) => {
					onChange(e.target.value.slice(0, MAX_REFERENCE_LENGTH), null);
					setIsOpen(true);
				}}
				onFocus={() => setIsOpen(true)}
				onKeyDown={handleKeyDown}
				role="combobox"
				aria-expanded={isOpen}
				aria-autocomplete="list"
				aria-controls={listboxId}
				aria-activedescendant={
					activeIndex >= 0 ? `${listboxId}-opt-${activeIndex}` : undefined
				}
			/>
			{helperText && (
				<p className="mt-1 text-xs text-[#5A615D]">{helperText}</p>
			)}

			{isOpen && options.length > 0 && (
				<ul
					id={listboxId}
					role="listbox"
					className="absolute z-50 mt-1 w-full overflow-hidden rounded-md border border-[#C1C4C2] bg-white shadow-lg">
					{recent && (
						<>
							<SectionLabel label={t("recent")} />
							<Suggestion
								id={`${listboxId}-opt-0`}
								active={activeIndex === 0}
								onMouseDown={() => pickOption(options[0])}
								onMouseEnter={() => setActiveIndex(0)}
								code={recent.code}
								name={recent.name}
							/>
						</>
					)}

					{storedResults.length > 0 && (
						<>
							<SectionLabel label={t("storedValues")} />
							{storedResults.map((r, i) => {
								const idx = (recent ? 1 : 0) + i;
								return (
									<Suggestion
										key={r.dimensionId}
										id={`${listboxId}-opt-${idx}`}
										active={activeIndex === idx}
										onMouseDown={() => pickOption(options[idx])}
										onMouseEnter={() => setActiveIndex(idx)}
										code={r.dimensionName}
										name={null}
									/>
								);
							})}
						</>
					)}

					{showFreeTextOption && (
						<li
							id={`${listboxId}-opt-${options.length - 1}`}
							role="option"
							aria-selected={activeIndex === options.length - 1}
							onMouseDown={() => pickOption(options[options.length - 1])}
							onMouseEnter={() => setActiveIndex(options.length - 1)}
							className={cn(
								"cursor-pointer border-t border-[#E5E7E6] px-3 py-2 text-sm text-[#005522] hover:bg-[#F0FCF2]",
								activeIndex === options.length - 1 && "bg-[#F0FCF2]",
							)}>
							{t("useAsFreeText", { value: trimmed })}
						</li>
					)}
				</ul>
			)}
		</div>
	);
}

function SectionLabel({ label }: { label: string }) {
	return (
		<li
			role="presentation"
			className="px-3 py-1.5 text-[10px] font-semibold tracking-widest text-[#5A615D] uppercase">
			{label}
		</li>
	);
}

function Suggestion({
	id,
	active,
	onMouseDown,
	onMouseEnter,
	code,
	name,
}: {
	id: string;
	active: boolean;
	onMouseDown: () => void;
	onMouseEnter: () => void;
	code: string;
	name: string | null;
}) {
	return (
		<li
			id={id}
			role="option"
			aria-selected={active}
			onMouseDown={onMouseDown}
			onMouseEnter={onMouseEnter}
			className={cn(
				"flex cursor-pointer items-baseline gap-1.5 px-3 py-2 text-sm hover:bg-[#F0FCF2]",
				active && "bg-[#F0FCF2]",
			)}>
			<span className="font-semibold text-[#0F1912]">{code}</span>
			{name && (
				<>
					<span className="text-[#5A615D]">·</span>
					<span className="text-[#5A615D]">{name}</span>
				</>
			)}
		</li>
	);
}
