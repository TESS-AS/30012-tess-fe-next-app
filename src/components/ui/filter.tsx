"use client";

import * as React from "react";
import { useCallback, useMemo, useImperativeHandle, useRef } from "react";

import {
	Accordion,
	AccordionContent,
	AccordionItem,
	AccordionTrigger,
} from "@/components/ui/accordion";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type {
	FilterCategory,
	FilterValues,
	FilterChildrenResponse,
	SliderConfig,
	SliderValues,
	FilterDefinition,
} from "@/types/filter.types";
import { cva, type VariantProps } from "class-variance-authority";
import { ChevronDown, ChevronUp, Search } from "lucide-react";
import { useTranslations } from "next-intl";

import { Checkbox } from "./checkbox";
import { SliderFilterInput } from "./slider-filter-input";

/** Union of the two category shapes the FE receives:
 *  - `assortmentNumber` — legacy from `/filter` (loadFilterFamily)
 *  - `categoryNumber` + `flag` — new from `/searchList` (PBI2940, 2026-09-10)
 *  The two IDs refer to the same conceptual "category" — BE just uses
 *  different names historically. Use `getCategoryId()` below to read the id
 *  without caring which source produced the row. */
export type CategoryFilterItem = {
	assortmentNumber?: string;
	categoryNumber?: string;
	nameNo: string;
	nameEn: string;
	productCount: number;
	/** true = BE pre-filtered this category into the current search result set
	 *  (auto-active); false / undefined = category has hits but isn't part of
	 *  the current selection. Only present on `/searchList` responses. */
	flag?: boolean;
};

const getCategoryId = (cf: CategoryFilterItem): string =>
	cf.categoryNumber ?? cf.assortmentNumber ?? "";

/** 4908: count of one value, or null when BE sent none. */
const valueCount = (v: { productcount?: string | number }): number | null => {
	if (v.productcount === undefined || v.productcount === null) return null;
	const n =
		typeof v.productcount === "string"
			? parseInt(v.productcount, 10)
			: Number(v.productcount);
	return isNaN(n) ? null : n;
};

/** 4908: values with 0 hits are hidden; selected values always stay so they
 *  can be unticked. */
const valuesWithHits = (filter: FilterDefinition, selected: string[] = []) =>
	(filter.values ?? []).filter((v) => {
		if (selected.includes(v.value)) return true;
		const n = valueCount(v);
		return n === null || n > 0;
	});

/** How many values a group shows before «Vis alle N». */
const COLLAPSED_VALUE_COUNT = 5;

interface FilterProps
	extends React.HTMLAttributes<HTMLDivElement>,
		VariantProps<typeof filterVariants> {
	filters: FilterCategory[];
	/** Called every time the user commits a change. Sliders are passed as a
	 *  SEPARATE second argument because BE expects them in a top-level
	 *  `sliders[]` payload array, not mixed into the discrete filters. */
	onFilterChange: (filters: FilterValues[], sliders: SliderValues[]) => void;
	selectedFilters?: Record<string, string[]>;
	categoryNumber?: string;
	categoryName?: string;
	language?: string;
	categoryFilters?: CategoryFilterItem[];
	query: string | null;
	handleCategoryChange?: (
		newCategoryNumber: string,
		categoryName: string,
	) => void;
	/** PBI2940 multi-select category state. When provided, checkboxes are
	 *  driven by set membership and clicks call `onToggleCategory`. Falls back
	 *  to the legacy single-select `handleCategoryChange` path if omitted. */
	selectedCategoryIds?: Set<string>;
	onToggleCategory?: (id: string) => void;
}

const filterVariants = cva(
	"flex flex-col gap-4 rounded-lg border bg-background p-6",
	{
		variants: {
			variant: {
				default: "bg-background",
				secondary: "bg-muted/50",
			},
			size: {
				default: "p-6",
				sm: "p-4",
				lg: "p-8",
			},
		},
		defaultVariants: {
			variant: "default",
			size: "default",
		},
	},
);

export const Filter = React.forwardRef<
	{
		clearRangeFilter: (filterKey: string) => void;
		refetchAllChildren: (filterArray: FilterValues[]) => Promise<void>;
	},
	FilterProps
>(
	(
		{
			className,
			variant,
			size,
			filters,
			onFilterChange,
			selectedFilters: externalSelectedFilters = {},
			categoryNumber,
			categoryName,
			language,
			categoryFilters,
			handleCategoryChange,
			selectedCategoryIds,
			onToggleCategory,
			query,
			...props
		},
		ref,
	) => {
		const t = useTranslations();
		const debounceTimerRef = useRef<Record<string, NodeJS.Timeout>>({});
		const loadingInitiatedRef = React.useRef<Set<string>>(new Set());

		const [searchTerm, setSearchTerm] = React.useState("");
		const [showAllCategories, setShowAllCategories] = React.useState(false);
		const [categoryOpen, setCategoryOpen] = React.useState(true);
		const [selectedCategory, setSelectedCategory] = React.useState<
			string | null
		>(null);
		const [localSelectedFilters, setLocalSelectedFilters] = React.useState<
			Record<string, string[]>
		>(externalSelectedFilters);

		// Sliders are tracked SEPARATELY from `localSelectedFilters` because
		// BE expects them in a different top-level payload lane
		// (`{ sliders: [{key, min, max}] }`). The display chips still render
		// out of `localSelectedFilters` via the parent, which also records
		// each slider's [min, max] under the same key — but the wire payload
		// built in `handleRangeChange`/`handleFilterChange` splits them.
		const [localSelectedSliders, setLocalSelectedSliders] = React.useState<
			Record<string, { min: number; max: number }>
		>({});

		const [openAccordions, setOpenAccordions] = React.useState<string[]>([]);

		const [loadingChildrenKeys, setLoadingChildrenKeys] = React.useState<
			Set<string>
		>(new Set());

		React.useEffect(() => {
			setLocalSelectedFilters(externalSelectedFilters);
			// 4908: «Fjern alle» above the list clears everything from outside;
			// drop the slider lane too so it isn't re-sent on the next change.
			if (Object.keys(externalSelectedFilters).length === 0) {
				setLocalSelectedSliders({});
			}
		}, [externalSelectedFilters]);

		// Keep local selectedCategory in sync with external filters/category:
		// - If there's no "category" filter selected, clear selectedCategory
		//   so the Kategori list returns to its default state.
		React.useEffect(() => {
			const hasCategoryFilter =
				Array.isArray(externalSelectedFilters.category) &&
				externalSelectedFilters.category.length > 0;

			if (!hasCategoryFilter) {
				setSelectedCategory(null);
			}
		}, [externalSelectedFilters.category, categoryNumber]);

		// Open the first 3 filters by default on the *initial* filters load.
		// Previously this fired on every `filters` reference change, which
		// collapsed whatever the user had opened mid-interaction (slider
		// drag → /filter refetch → new reference → accordions reset to
		// "first 3 open"). The ref guard runs it exactly once per Filter
		// mount, so subsequent BE refetches preserve the user's selection.
		const defaultAccordionsAppliedRef = useRef(false);
		React.useEffect(() => {
			if (defaultAccordionsAppliedRef.current) return;
			const firstThreeKeys: string[] = [];
			for (const fc of filters) {
				for (const f of fc.filters) {
					// 4908: CHIP groups sit outside the accordion
					if (f.display === "chip") continue;
					if (!firstThreeKeys.includes(f.attributeIdentifier)) {
						firstThreeKeys.push(f.attributeIdentifier);
					}
					if (firstThreeKeys.length >= 3) break;
				}
				if (firstThreeKeys.length >= 3) break;
			}
			if (firstThreeKeys.length > 0) {
				setOpenAccordions(firstThreeKeys);
				defaultAccordionsAppliedRef.current = true;
			}
		}, [filters]);

		React.useEffect(() => {
			// Reset filters when query changes
			setLocalSelectedFilters({});
			setSelectedCategory(null);
			setOpenAccordions([]);
			// Allow the "open first 3" effect to re-fire for the fresh filter
			// set of the new query.
			defaultAccordionsAppliedRef.current = false;
			loadingInitiatedRef.current.clear();
			// eslint-disable-next-line react-hooks/exhaustive-deps
		}, [query]);

		const handleCategorySelect = (cf: CategoryFilterItem) => {
			setOpenAccordions([]);
			const id = getCategoryId(cf);

			// PBI2940 multi-select path: hand off to parent's Set toggler and
			// skip the legacy single-select state entirely.
			if (onToggleCategory) {
				onToggleCategory(id);
				return;
			}

			if (selectedCategory === id) {
				setSelectedCategory(null);
				handleCategoryChange?.("", "");
			} else {
				setSelectedCategory(id);
				handleCategoryChange?.(id, cf.nameNo);
			}
		};

		const selectedFilters = externalSelectedFilters;

		const handleFilterChange = useCallback(
			async (filterKey: string, value: string) => {
				const currentValues = localSelectedFilters[filterKey] || [];
				const updatedValues = currentValues.includes(value)
					? currentValues.filter((v) => v !== value)
					: [...currentValues, value];

				const updatedFilters = {
					...localSelectedFilters,
					[filterKey]: updatedValues,
				};

				if (updatedValues.length === 0) {
					delete updatedFilters[filterKey];
				}

				setLocalSelectedFilters(updatedFilters);

				// Exclude slider keys from the filter array — their [min, max]
				// also lives in `localSelectedFilters` for chip display, but
				// the wire payload sends them in `localSelectedSliders` instead.
				const sliderKeys = new Set(Object.keys(localSelectedSliders));
				const filterArray: FilterValues[] = Object.entries(updatedFilters)
					.filter(
						([key, values]) =>
							key !== "category" && !sliderKeys.has(key) && values.length > 0,
					)
					.map(([key, values]) => ({ key, values }));

				const sliderArray: SliderValues[] = Object.entries(
					localSelectedSliders,
				).map(([key, { min, max }]) => ({ key, min, max }));

				onFilterChange(filterArray, sliderArray);
			},
			[
				onFilterChange,
				localSelectedFilters,
				localSelectedSliders,
				categoryNumber,
				query,
				selectedCategory,
			],
		);

		// Local UI state for slider-based (range) filters
		const [rangeValues, setRangeValues] = React.useState<
			Record<string, [number, number]>
		>({});

		const [tempRangeValues, setTempRangeValues] = React.useState<
			Record<string, [number, number]>
		>({});

		const [inputStrings, setInputStrings] = React.useState<
			Record<string, [string, string]>
		>({});

		const handleSliderInputChange = useCallback(
			(filterKey: string, index: 0 | 1, value: number) => {
				setTempRangeValues((prev) => {
					const current = prev[filterKey] ||
						rangeValues[filterKey] || [value, value];
					const next: [number, number] = [...current] as [number, number];
					next[index] = value;
					return { ...prev, [filterKey]: next };
				});
			},
			[rangeValues],
		);

		const handleInputStringChange = useCallback(
			(filterKey: string, index: 0 | 1, value: string) => {
				setInputStrings((prev) => {
					const current = prev[filterKey] || ["", ""];
					const next: [string, string] = [...current] as [string, string];
					next[index] = value;
					return { ...prev, [filterKey]: next };
				});
			},
			[],
		);

		const handleInputBlur = useCallback((filterKey: string) => {
			setInputStrings((prev) => {
				const copy = { ...prev };
				delete copy[filterKey];
				return copy;
			});
		}, []);

		const handleRangeChange = useCallback(
			(filter: FilterDefinition, values: [number, number]) => {
				if (!filter.slider) return;

				// Reflect the drag immediately so the thumb visually tracks the
				// user's input. Without this the <Slider> is controlled against a
				// stale `tempRangeValues` entry and snaps back on every pointer-move.
				setTempRangeValues((prev) => ({
					...prev,
					[filter.attributeIdentifier]: values,
				}));

				// Snap-to-available-values is only meaningful when the filter
				// carries a discrete value list (legacy BE shape where the slider
				// was derived from a numeric attribute's observed values). BE's
				// dedicated `sliders[]` payload ships `values: []` — those are
				// continuous ranges and should keep whatever the user picked.
				let finalValues: [number, number] = values;
				if (filter.values?.length) {
					const availableValues = filter.values
						.map((child) => parseFloat(child.value.split(",")[0].trim()))
						.filter((val) => !isNaN(val))
						.sort((a, b) => a - b);
					if (availableValues.length > 0) {
						const findClosestValue = (target: number) =>
							availableValues.reduce((closest, current) =>
								Math.abs(current - target) < Math.abs(closest - target)
									? current
									: closest,
							);
						finalValues = [
							findClosestValue(values[0]),
							findClosestValue(values[1]),
						];
						if (finalValues[0] > finalValues[1]) {
							finalValues[0] = finalValues[1];
						}
					}
				}

				// Debounce the commit (`setLocalSelectedFilters` + `onFilterChange`)
				// so that dragging the slider doesn't re-fire the whole /filter +
				// /searchList round-trip on every pointer-move — which was
				// collapsing the accordion and nuking the user's drag mid-motion.
				// We keep the visual update (above) immediate; only the
				// side-effectful commit waits for a 700 ms pause after the last
				// movement. The timer key is scoped per filter so dragging two
				// sliders in parallel doesn't cancel each other.
				const commitKey = `${filter.attributeIdentifier}-range-commit`;
				if (debounceTimerRef.current[commitKey]) {
					clearTimeout(debounceTimerRef.current[commitKey]);
				}
				debounceTimerRef.current[commitKey] = setTimeout(() => {
					// If full range, clear the slider entirely
					const isFullRange =
						filter.slider != null &&
						finalValues[0] === filter.slider.min &&
						finalValues[1] === filter.slider.max;

					const key = filter.attributeIdentifier;

					// Compute next slider map (shared by both branches below).
					const nextSliders = { ...localSelectedSliders };
					if (isFullRange) {
						delete nextSliders[key];
					} else {
						nextSliders[key] = {
							min: finalValues[0],
							max: finalValues[1],
						};
					}
					setLocalSelectedSliders(nextSliders);

					// Mirror the slider's [min, max] into the display map so the
					// top-of-page chip ("WP: 10 - 25") continues to render out of
					// the same `selectedFilters` source as everything else — but
					// WIRE-wise we send them in the dedicated sliders[] lane.
					const updatedFilters = { ...localSelectedFilters };
					if (isFullRange) {
						delete updatedFilters[key];
					} else {
						updatedFilters[key] = [
							finalValues[0].toString(),
							finalValues[1].toString(),
						];
					}
					setLocalSelectedFilters(updatedFilters);

					const sliderKeys = new Set(Object.keys(nextSliders));
					const filterArray: FilterValues[] = Object.entries(updatedFilters)
						.filter(
							([k, values]) =>
								k !== "category" && !sliderKeys.has(k) && values.length > 0,
						)
						.map(([k, values]) => ({ key: k, values }));

					const sliderArray: SliderValues[] = Object.entries(nextSliders).map(
						([k, { min, max }]) => ({ key: k, min, max }),
					);

					onFilterChange(filterArray, sliderArray);
				}, 700);
			},
			[localSelectedFilters, localSelectedSliders, onFilterChange],
		);

		const resetFilters = useCallback(async () => {
			setLocalSelectedFilters({});
			setLocalSelectedSliders({});

			onFilterChange([], []);
		}, [onFilterChange]);

		const [expandedFilters, setExpandedFilters] = React.useState<
			Record<string, boolean>
		>({});

		const filteredCategories = React.useMemo(() => {
			const term = searchTerm.trim().toLowerCase();
			return filters
				.map((filterCategory) => {
					const validFilters = filterCategory.filters
						.map((filter) => {
							// Sliders are range inputs, not value lists — they always
							// ship with empty `values[]` and a populated `slider`
							// config. Keep them unconditionally (unless the search
							// excludes them by name).
							if (filter.slider) {
								return !term || filter.key.toLowerCase().includes(term)
									? filter
									: null;
							}
							// 4908: hide values with 0 hits per value, not only when the
							// first value is 0.
							let values = valuesWithHits(
								filter,
								localSelectedFilters[filter.attributeIdentifier],
							);
							// 4908: «Søk i filtre» narrows groups AND values. A group whose
							// name matches keeps all its values.
							if (term && !filter.key.toLowerCase().includes(term)) {
								values = values.filter((v) =>
									v.value.toLowerCase().includes(term),
								);
							}
							return values.length > 0 ? { ...filter, values } : null;
						})
						.filter((f): f is FilterDefinition => f !== null);

					return { ...filterCategory, filters: validFilters };
				})
				.filter((category) => category.filters.length > 0);
		}, [filters, searchTerm, localSelectedFilters]);

		// 4908/4844: CHIP groups render as buttons at the top of the panel,
		// outside the accordion.
		const chipFilters = React.useMemo(
			() =>
				filteredCategories.flatMap((fc) =>
					fc.filters.filter((f) => f.display === "chip"),
				),
			[filteredCategories],
		);
		const accordionCategories = React.useMemo(
			() =>
				filteredCategories
					.map((fc) => ({
						...fc,
						filters: fc.filters.filter((f) => f.display !== "chip"),
					}))
					.filter((fc) => fc.filters.length > 0),
			[filteredCategories],
		);

		return (
			<div
				className={cn(
					filterVariants({ variant, size, className }),
					"space-y-4",
				)}
				{...props}>
				<div className="flex items-center justify-between">
					<h2 className="text-[15px] leading-[19.5px] font-bold text-[#0F1912]">
						{t("Common.filters")}
					</h2>
					<button
						type="button"
						onClick={resetFilters}
						className="text-center text-[13px] leading-[19.5px] font-medium text-[#009640] hover:underline">
						{t("Common.reset")}
					</button>
				</div>
				{/* 4908: what the numbers mean */}
				<p className="-mt-4 text-[12px] leading-[16px] text-[#8A8F8C]">
					{t("Filter.countNote")}
				</p>
				{chipFilters.map((filter) => {
					const selected =
						localSelectedFilters[filter.attributeIdentifier] ?? [];
					return (
						<div
							key={filter.attributeIdentifier}
							className="space-y-2">
							<h3 className="text-[15px] leading-[19.5px] font-semibold text-[#0F1912]">
								{filter.key}
							</h3>
							<div
								role="group"
								aria-label={filter.key}
								className="flex flex-wrap gap-1.5">
								{filter.values.map((child) => {
									const isSelected = selected.includes(child.value);
									const n = valueCount(child);
									return (
										<button
											key={child.value}
											type="button"
											aria-pressed={isSelected}
											onClick={() =>
												handleFilterChange(
													filter.attributeIdentifier,
													child.value,
												)
											}
											className={cn(
												"inline-flex items-baseline gap-1 rounded-md border px-2.5 py-1 text-[13px] leading-[18px] transition-colors",
												isSelected
													? "border-[#005222] bg-[#005222] text-white"
													: "border-[#C1C4C2] bg-white text-[#0F1912] hover:border-[#009640]",
											)}>
											<span className="font-medium">{child.value}</span>
											{n !== null && (
												<span
													className={cn(
														"text-[11px]",
														isSelected ? "text-white/80" : "text-[#8A8F8C]",
													)}>
													{n}
												</span>
											)}
										</button>
									);
								})}
							</div>
						</div>
					);
				})}
				{Array.isArray(categoryFilters) &&
					categoryFilters.length > 0 &&
					// Multi-select (Set-based) shows the full list always; legacy
					// single-select hides the picker when a category is already
					// chosen and not in the current list.
					(onToggleCategory ||
						!selectedCategory ||
						categoryFilters.some(
							(cf) => getCategoryId(cf) === selectedCategory,
						)) && (
						<div className="-mt-4 space-y-2">
							<button
								type="button"
								onClick={() => setCategoryOpen((prev) => !prev)}
								aria-expanded={categoryOpen}
								className="flex w-full items-center justify-between py-1 text-left">
								<h3 className="text-[15px] leading-[19.5px] font-semibold text-[#0F1912]">
									Kategori
								</h3>
								{categoryOpen ? (
									<ChevronUp className="h-4 w-4 text-[#0F1912]" />
								) : (
									<ChevronDown className="h-4 w-4 text-[#0F1912]" />
								)}
							</button>
							{categoryOpen && (
								<div>
									<ul className="space-y-2 text-sm">
										{(showAllCategories
											? categoryFilters
											: categoryFilters.slice(0, 5)
										)
											.filter(
												(cf) =>
													// Legacy single-select: hide non-selected rows
													// once a pick is made. Multi-select: show all.
													onToggleCategory ||
													!selectedCategory ||
													selectedCategory === getCategoryId(cf),
											)
											.map((cf) => {
												const id = getCategoryId(cf);
												// PBI2940 multi-select: checkbox reads from the Set
												// prop. Legacy single-select falls back to the local
												// `selectedCategory` state seeded from `flag: true`.
												const isChecked = selectedCategoryIds
													? selectedCategoryIds.has(id)
													: selectedCategory === id ||
														(!selectedCategory && cf.flag === true);
												return (
													<li
														key={id}
														className="flex items-center space-x-2">
														<Checkbox
															id={`category-${id}`}
															checked={isChecked}
															onCheckedChange={() => handleCategorySelect(cf)}
														/>
														<label
															htmlFor={`category-${id}`}
															className="flex w-full cursor-pointer items-center justify-between gap-2 peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
															<span
																className={cn(
																	"text-[14px] leading-[16.5px] font-normal",
																	isChecked
																		? "text-[#009640]"
																		: "text-[#5A615D]",
																)}>
																{cf.nameNo}
															</span>
															<span className="text-[14px] leading-[150%] font-normal text-[#8A8F8C]">
																({cf.productCount})
															</span>
														</label>
													</li>
												);
											})}
									</ul>

									{categoryFilters.length > 5 &&
										(onToggleCategory || !selectedCategory) && (
											<button
												type="button"
												onClick={() => setShowAllCategories((prev) => !prev)}
												className="text-[14px] leading-[16.5px] font-normal text-[#5A615D] underline underline-offset-2">
												{showAllCategories ? "Vis mindre" : "Vis mer"}
											</button>
										)}
								</div>
							)}
						</div>
					)}
				{Array.isArray(categoryFilters) && categoryFilters.length === 0 && (
					<div className="space-y-2">
						<h3 className="text-[15px] leading-[19.5px] font-semibold text-[#0F1912]">Kategori</h3>
						<div className="rounded-lg bg-white px-4 py-3 shadow-md">
							<div className="space-y-2">
								{[0, 1, 2].map((i) => (
									<div
										key={i}
										className="flex items-center gap-2">
										<Skeleton className="h-4 w-4 rounded-sm" />
										<Skeleton className="h-4 w-32" />
									</div>
								))}
							</div>
						</div>
					</div>
				)}
				<div className="-mt-3 h-px bg-[#E8EAE9]" />

				<div className="-mt-3 space-y-2">
					<h3 className="text-[14px] leading-[150%] font-medium text-[#0F1912]">
						{t("Common.attributes")}
					</h3>
					<div className="relative">
						<Search className="text-muted-foreground absolute top-2.5 left-2 h-4 w-4" />
						<Input
							type="text"
							placeholder={t("Common.searchAttributes")}
							value={searchTerm}
							onChange={(e) => setSearchTerm(e.target.value)}
							className="border-[#8A8F8C] bg-[#F8F9F8] pl-8 placeholder:text-[#5A615D]"
						/>
					</div>
				</div>

				<div className="-mt-6 pr-2">
					{accordionCategories.length === 0 && chipFilters.length === 0 ? (
						// Loading skeletons while filters are being fetched
						<div className="space-y-4">
							{[0, 1, 2].map((i) => (
								<div
									key={i}
									className="space-y-2">
									<Skeleton className="h-4 w-32" />
									<Skeleton className="h-4 w-40" />
									<Skeleton className="h-4 w-28" />
								</div>
							))}
						</div>
					) : (
						accordionCategories.map((filterCategory) => (
							<div
								key={filterCategory.category}
								className="space-y-4">
								<Accordion
									type="multiple"
									value={openAccordions}
									onValueChange={(val) => {
										// Ensure val is always an array
										const newValue = Array.isArray(val)
											? val
											: val
												? [val]
												: [];
										setOpenAccordions(newValue);
									}}
									className="w-full">
									{filterCategory.filters.map((filter) => (
										<AccordionItem
											key={filter.attributeIdentifier}
											value={filter.attributeIdentifier}
											className="border-b">
											<AccordionTrigger className="text-[15px] leading-[19.5px] font-semibold text-[#0F1912] hover:no-underline">
												{filter.key}
											</AccordionTrigger>
											<AccordionContent className="pt-0">
												{filter.slider ? (
													<SliderFilterInput
														filterKey={filter.attributeIdentifier}
														sliderConfig={filter.slider}
														rangeValues={rangeValues}
														tempRangeValues={tempRangeValues}
														inputStrings={inputStrings}
														onInputChange={handleSliderInputChange}
														onSliderChange={(_key, values) =>
															handleRangeChange(filter, values)
														}
														onInputStringChange={handleInputStringChange}
														onInputBlur={handleInputBlur}
														debounceTimerRef={debounceTimerRef}
													/>
												) : filter.values.length > 0 ? (
													<div className="space-y-3">
														{(expandedFilters[filter.attributeIdentifier]
															? filter.values
															: filter.values.slice(0, COLLAPSED_VALUE_COUNT)
														).map((child) => (
															<div
																key={child.value}
																className="flex items-center justify-between space-x-2 font-normal"
																onClick={(e) => e.stopPropagation()}>
																<Checkbox
																	id={`${filter.attributeIdentifier}-${child.value}`}
																	checked={
																		localSelectedFilters[
																			filter.attributeIdentifier
																		]?.includes(child.value) || false
																	}
																	onCheckedChange={() =>
																		handleFilterChange(
																			filter.attributeIdentifier,
																			child.value,
																		)
																	}
																/>
																<label
																	htmlFor={`${filter.attributeIdentifier}-${child.value}`}
																	className="flex w-full cursor-pointer justify-between peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
																	<span
																		className={cn(
																			"text-[14px] leading-[16.5px] font-normal",
																			localSelectedFilters[
																				filter.attributeIdentifier
																			]?.includes(child.value)
																				? "text-[#009640]"
																				: "text-[#5A615D]",
																		)}>
																		{child.value}
																	</span>
																	<span className="text-[14px] leading-[16.5px] font-normal text-[#5A615D]">
																		{child.productcount}
																	</span>
																</label>
															</div>
														))}
														{filter.values.length > COLLAPSED_VALUE_COUNT && (
															<button
																type="button"
																onClick={() =>
																	setExpandedFilters((prev) => ({
																		...prev,
																		[filter.attributeIdentifier]:
																			!prev[filter.attributeIdentifier],
																	}))
																}
																className="text-[14px] leading-[16.5px] font-normal text-[#5A615D] underline underline-offset-2">
																{expandedFilters[filter.attributeIdentifier]
																	? t("Filter.showLess")
																	: t("Filter.showAll", {
																			count: filter.values.length,
																			name: filter.key.toLowerCase(),
																		})}
															</button>
														)}
													</div>
												) : (
													<div className="text-muted-foreground pl-2 text-sm italic">
														Ingen alternativer tilgjengelig.
													</div>
												)}
											</AccordionContent>
										</AccordionItem>
									))}
								</Accordion>
							</div>
						))
					)}
				</div>
			</div>
		);
	},
);

Filter.displayName = "Filter";
