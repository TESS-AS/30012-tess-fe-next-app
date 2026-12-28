"use client";

import { useEffect, useMemo, useRef, useCallback, useState } from "react";

import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import {
	Sheet,
	SheetContent,
	SheetHeader,
	SheetTitle,
	SheetTrigger,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useGetProfileData } from "@/hooks/useGetProfileData";
import { useProductFilter } from "@/hooks/useProductFilter";
import { useProductPrices } from "@/hooks/useProductPrices";
import { usePathname } from "@/i18n/navigation";
import { setProductReturnTarget } from "@/lib/productReturnNavigation";
import { cn } from "@/lib/utils";
import {
	FilterCategory,
	FilterValues,
	SliderValues,
} from "@/types/filter.types";
import { LayoutGrid, AlignJustify, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";

import { FilterChip } from "./filter-chip";
import { ProductCard } from "./product-card";
import { SearchResultBanner } from "./search-result-banner";
import { Filter } from "../ui/filter";

interface ProductGridProps {
	variant?: "default" | "compact";
	categoryNumber: string;
	categoryName?: string;
	query: string | null;
}

export function ProductGrid({
	variant = "default",
	categoryNumber,
	categoryName,
	query,
}: ProductGridProps) {
	const t = useTranslations();
	const pathname = usePathname();
	const searchParams = useSearchParams();
	const { data: profile } = useGetProfileData();
	const [isFiltering, setIsFiltering] = useState(false);
	const [viewLayout, setViewLayout] = useState<string>("grid");
	// 4908: sort select. " " = BE default order («Best treff»). "lowest" /
	// "highest" are the price values the old sort select sent; confirm that
	// /proxy/searchList honours them. «Mest kjøpt» waits for BE (4859).
	const [sortValue, setSortValue] = useState<string>(
		() => searchParams.get("sort") ?? " ",
	);
	const observerTarget = useRef<HTMLDivElement>(null);
	// `filtersState` and `categoryFiltersState` are populated by
	// `useProductFilter` via `onFiltersUpdate` / `onCategoriesUpdate`. No
	// prop-sync path here — that previously raced against the narrow /filter
	// response and clobbered it back to the broad set.
	const [filtersState, setFiltersState] = useState<FilterCategory[]>([]);
	const [categoryFiltersState, setCategoryFiltersState] = useState<any[]>([]);
	const isLoadingMoreRef = useRef(false);
	const loadMoreTimeoutRef = useRef<NodeJS.Timeout | null>(null);
	const {
		products,
		totalPages,
		totalFamilies,
		totalItems,
		pageSize,
		isLoading,
		isFetchingNextPage,
		hasMore,
		handleFilterChange,
		loadMore,
		handleSortChange,
		selectedFilters,
		removeFilter,
		handleCategoryChange,
		selectedCategoryIds,
		selectedCategoryChips,
		toggleCategory,
		removeCategory,
	} = useProductFilter({
		categoryNumber,
		categoryName,
		query,
		onFiltersUpdate: setFiltersState,
		onCategoriesUpdate: setCategoryFiltersState,
	});

	// Use React Query for prices - much faster with caching
	const { prices: productPrices, isFetching: isFetchingPrices } =
		useProductPrices({
			productNumbers: products.map((p) => p.productNumber),
			customerNumber: profile?.defaultCustomerNumber,
			companyNumber: profile?.defaultCompanyNumber,
			warehouseNumber: profile?.defaultWarehouseNumber,
			enabled: !!profile?.defaultCustomerNumber && products.length > 0,
		});

	const onFilterChange = useCallback(
		(newFilters: FilterValues[], newSliders: SliderValues[]) => {
			// Keep the sidebar painted with the current filter data while the
			// refetch is in flight. Previously we wiped `filtersState` to `[]`
			// here, which blanked the whole sidebar for ~400 ms until BE
			// responded — reading as a "full re-render" to the user. The product
			// grid still shows skeletons (via `isFiltering`), and the sidebar
			// quietly reconciles when `onFiltersUpdate` fires with the new data.
			setIsFiltering(true);
			handleFilterChange(newFilters, newSliders);
			setIsFiltering(false);
		},
		[handleFilterChange],
	);

	// Map attributeIdentifier → display name so filter chips can show the
	// localized name while state/URL/payload stay keyed on the stable identifier.
	const filterLabelByIdentifier = useMemo(() => {
		const map: Record<string, string> = {};
		filtersState.forEach((fc) => {
			fc.filters.forEach((f) => {
				if (f.attributeIdentifier) map[f.attributeIdentifier] = f.key;
			});
		});
		return map;
	}, [filtersState]);

	const getFilterLabel = (key: string) => {
		if (key === "category") return "Kategori";
		return filterLabelByIdentifier[key] ?? key;
	};

	// Reset the load-more machinery when the query changes so a stale
	// timeout can't dispatch a fetchNextPage against the previous result set.
	useEffect(() => {
		isLoadingMoreRef.current = false;
		if (loadMoreTimeoutRef.current) {
			clearTimeout(loadMoreTimeoutRef.current);
			loadMoreTimeoutRef.current = null;
		}
	}, [query]);

	useEffect(() => {
		if (!isLoading) {
			setIsFiltering(false);
		}
	}, [isLoading]);

	useEffect(() => {
		const target = observerTarget.current;
		if (!target) return;

		// Clear any pending timeout
		if (loadMoreTimeoutRef.current) {
			clearTimeout(loadMoreTimeoutRef.current);
			loadMoreTimeoutRef.current = null;
		}

		const observer = new IntersectionObserver(
			(entries) => {
				const entry = entries[0];
				if (
					entry.isIntersecting &&
					hasMore &&
					!isLoading &&
					!isFetchingNextPage &&
					!isLoadingMoreRef.current
				) {
					// Use requestAnimationFrame to ensure smooth scrolling
					requestAnimationFrame(() => {
						if (isLoadingMoreRef.current) return;

						// Small delay to prevent interrupting scroll momentum
						loadMoreTimeoutRef.current = setTimeout(() => {
							if (
								isLoadingMoreRef.current ||
								!hasMore ||
								isLoading ||
								isFetchingNextPage
							) {
								if (loadMoreTimeoutRef.current) {
									loadMoreTimeoutRef.current = null;
								}
								return;
							}
							isLoadingMoreRef.current = true;

							loadMore().finally(() => {
								isLoadingMoreRef.current = false;
								loadMoreTimeoutRef.current = null;
							});
						}, 100);
					});
				}
			},
			{
				rootMargin: "300px", // Start loading well before reaching the bottom
				threshold: 0.1,
			},
		);

		observer.observe(target);

		return () => {
			observer.disconnect();
			if (loadMoreTimeoutRef.current) {
				clearTimeout(loadMoreTimeoutRef.current);
				loadMoreTimeoutRef.current = null;
			}
		};
	}, [hasMore, isLoading, isFetchingNextPage, loadMore]);

	// Prefer BE-supplied exact counts; fall back to the previous
	// totalPages * pageSize ceiling (and finally to loaded length) when the
	// response hasn't landed yet or BE hasn't been upgraded in a given env.
	const approxFamilies =
		typeof totalFamilies === "number"
			? totalFamilies
			: !hasMore && products.length > 0
				? products.length
				: totalPages > 0
					? totalPages * pageSize
					: products.length;
	const approxItems =
		typeof totalItems === "number" ? totalItems : approxFamilies;

	return (
		<>
			<SearchResultBanner
				query={query}
				categoryName={categoryName}
				count={approxItems}
				families={typeof totalFamilies === "number" ? totalFamilies : undefined}
			/>
			<div className="flex flex-col gap-8 pt-6 lg:flex-row">
				{/* 4908: desktop sidebar — hidden on mobile where the filters
				    open in a bottom-up Sheet via the trigger below. */}
				<aside className="hidden w-full pr-4 lg:block lg:w-1/4">
				<Filter
					filters={filtersState}
					variant="default"
					size="default"
					onFilterChange={(newFilters, newSliders) => {
						onFilterChange(newFilters, newSliders);
					}}
					selectedFilters={selectedFilters}
					categoryFilters={categoryFiltersState}
					query={query}
					categoryNumber={categoryNumber}
					categoryName={categoryName}
					handleCategoryChange={(newCategoryNumber, newCategoryName) =>
						handleCategoryChange(
							newCategoryNumber,
							newCategoryName,
							setFiltersState,
						)
					}
					selectedCategoryIds={selectedCategoryIds}
					onToggleCategory={toggleCategory}
				/>
			</aside>

			<div className="flex-1">
				{/* 4908: mobile-only filter trigger. The same Filter component
				    renders inside a bottom-up Sheet so there's one source of
				    truth for selected state + layout. */}
				<Sheet>
					<SheetTrigger asChild>
						<button
							type="button"
							className="mb-3 inline-flex items-center gap-2 rounded-md border border-[#C1C4C2] bg-white px-4 py-2 text-[14px] font-medium text-[#0F1912] hover:border-[#009640] lg:hidden">
							<SlidersHorizontal className="h-4 w-4" />
							{t("Filter.mobileTrigger")}
						</button>
					</SheetTrigger>
					<SheetContent
						side="bottom"
						className="max-h-[85vh] overflow-y-auto">
						<SheetHeader>
							<SheetTitle>{t("Filter.mobileTitle")}</SheetTitle>
						</SheetHeader>
						<Filter
							filters={filtersState}
							variant="default"
							size="default"
							onFilterChange={(newFilters, newSliders) => {
								onFilterChange(newFilters, newSliders);
							}}
							selectedFilters={selectedFilters}
							categoryFilters={categoryFiltersState}
							query={query}
							categoryNumber={categoryNumber}
							categoryName={categoryName}
							handleCategoryChange={(newCategoryNumber, newCategoryName) =>
								handleCategoryChange(
									newCategoryNumber,
									newCategoryName,
									setFiltersState,
								)
							}
							selectedCategoryIds={selectedCategoryIds}
							onToggleCategory={toggleCategory}
						/>
					</SheetContent>
				</Sheet>

				<div className="mb-4 flex items-start gap-4">
					<div className="flex min-w-0 flex-1 items-start gap-3">
						<span className="shrink-0 pt-[3px] text-[13px] font-medium whitespace-nowrap text-[#0F1912]">
							{t("Search.productCount", { count: approxFamilies })}
						</span>
						<div className="flex min-w-0 flex-wrap items-center gap-2">
						{/* PBI2940 multi-select category chips — driven by
						 * `selectedCategoryChips` from the Set-based selection.
						 * Rendered first so they appear ahead of attribute
						 * filters. Removal calls `removeCategory(id)` which
						 * updates the Set and URL in one shot. */}
						{selectedCategoryChips.map((chip) => (
							<FilterChip
								key={`category-${chip.id}`}
								label="Kategori"
								value={chip.name}
								onRemove={() => removeCategory(chip.id)}
								showLabelInline={false}
							/>
						))}
						{Object.entries(selectedFilters).map(([key, values]) => {
							// Range filter: two distinct numeric bounds → one chip.
							const isRangeFilter =
								values.length === 2 &&
								values.every((val) => !isNaN(Number(val))) &&
								values[0] !== values[1];

							if (isRangeFilter) {
								return (
									<FilterChip
										key={`${key}-range`}
										label={getFilterLabel(key)}
										value={`${values[0]} - ${values[1]}`}
										onRemove={() => {
											// Clear the slider in one shot — removeFilter's
											// `isSlider` branch drops the key entirely from both
											// the display map and the slider lane.
											removeFilter(key, "", true);
										}}
									/>
								);
							}

							const label = getFilterLabel(key);
							return values
								.filter((value) => !!value)
								.map((value) => (
									<FilterChip
										key={`${key}-${value}`}
										label={label}
										value={value}
										onRemove={() => removeFilter(key, value)}
									/>
								));
						})}
						</div>
					</div>
					<div className="flex shrink-0 items-center justify-end gap-2">
					{Object.keys(selectedFilters).length > 0 && (
						// 4908: clears attribute filters and sliders; selected
						// categories stay (they have their own chips).
						<button
							type="button"
							onClick={() => onFilterChange([], [])}
							className="text-[13px] font-medium whitespace-nowrap text-[#009640] hover:underline">
							{t("Filter.removeAll")}
						</button>
					)}
					<Select
						value={sortValue}
						onValueChange={(value) => {
							setSortValue(value);
							handleSortChange(value);
						}}>
						<SelectTrigger
							aria-label={t("Filter.sortLabel")}
							className="h-7 w-[140px] text-[13px]">
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							<SelectItem value=" ">{t("Filter.sort.bestMatch")}</SelectItem>
							<SelectItem value="lowest">
								{t("Filter.sort.priceLowHigh")}
							</SelectItem>
							<SelectItem value="highest">
								{t("Filter.sort.priceHighLow")}
							</SelectItem>
						</SelectContent>
					</Select>
					<div
						role="group"
						aria-label="View layout"
						className="flex shrink-0 items-center overflow-hidden rounded-md border border-[#C1C4C2]">
						<button
							type="button"
							onClick={() => setViewLayout("list")}
							aria-label="List view"
							aria-pressed={viewLayout === "list"}
							className={cn(
								"flex h-7 w-9 items-center justify-center transition-colors",
								viewLayout === "list"
									? "bg-[#009640] text-white hover:bg-[#005222]"
									: "bg-white text-[#009640] hover:bg-[#F0FCF2]",
							)}>
							<AlignJustify className="h-3.5 w-3.5" />
						</button>
						<button
							type="button"
							onClick={() => setViewLayout("grid")}
							aria-label="Grid view"
							aria-pressed={viewLayout === "grid"}
							className={cn(
								"flex h-7 w-9 items-center justify-center transition-colors",
								viewLayout === "grid"
									? "bg-[#009640] text-white hover:bg-[#005222]"
									: "bg-white text-[#009640] hover:bg-[#F0FCF2]",
							)}>
							<LayoutGrid className="h-3.5 w-3.5" />
						</button>
					</div>
					</div>
				</div>
				<div
					className={cn(
						"grid items-stretch gap-6",
						variant === "compact"
							? "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4"
							: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
						viewLayout === "list" && "lg:grid-cols-1",
					)}>
					{isFiltering || isLoading ? (
						<>
							{[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
								<div
									key={i}
									className="group relative space-y-4">
									<Skeleton className="aspect-square w-full rounded-lg" />
									<div className="space-y-2">
										<Skeleton className="h-4 w-3/4" />
										<Skeleton className="h-4 w-1/2" />
										<Skeleton className="h-4 w-1/4" />
									</div>
								</div>
							))}
						</>
					) : products.length > 0 ? (
						products.map((product, idx) => {
							const raw = product as any;
							const { attributes } = raw;
							const searchAttribute1 =
								product.searchAttribute1 || attributes?.searchAttribute1;
							const searchAttribute2 =
								product.searchAttribute2 || attributes?.searchAttribute2;
							// Optional fields BE may return on /searchList rows but
							// aren't on IProduct yet — read defensively; the card
							// hides the related UI when absent.
							const productClass: string | undefined =
								raw.productClass ?? raw.vareklasse;
							const inStock: boolean | undefined = raw.inStock;
							const itemVariantCount: number | undefined =
								raw.itemVariantCount;
							const productPrice = productPrices[product.productNumber];
							// Show loading skeleton if we're fetching and don't have the price yet
							const isPriceLoading =
								isFetchingPrices && productPrice === undefined;

							// Only preserve search params when on category pages (not search
							// pages) — prevents 431 errors from overly long URLs coming from
							// search. When BE's `/searchList` supplies a `redirect` (a
							// relative URL like "/P_1907361?itemNumber=AK7012205-L" pointing
							// at a specific matching variant), pull its `itemNumber` param
							// so the product detail page preselects that variant.
							const encodedProductNumber = encodeURIComponent(product.productNumber);
							const linkParams = query
								? new URLSearchParams()
								: new URLSearchParams(searchParams.toString());
							if (product.redirect) {
								try {
									const redirectUrl = new URL(
										product.redirect,
										"http://placeholder.local",
									);
									const variantItemNumber =
										redirectUrl.searchParams.get("itemNumber");
									if (variantItemNumber) {
										linkParams.set("itemNumber", variantItemNumber);
									}
								} catch {
									// Malformed redirect — fall through to the parent product
									// link rather than 404 on a bad URL.
								}
							}
							const linkQs = linkParams.toString();
							const productHref = linkQs
								? `${pathname}/${encodedProductNumber}?${linkQs}`
								: `${pathname}/${encodedProductNumber}`;

							return (
								<Link
									key={product.productNumber}
									href={productHref}
									className="h-full"
									onClick={() => {
										const qs = searchParams.toString();
										const listingPath = qs
											? `${pathname}?${qs}`
											: pathname;
										setProductReturnTarget(listingPath, {
											scrollY:
												document.getElementById("app-scroll-container")
													?.scrollTop ?? window.scrollY,
										});
									}}>
									<ProductCard
										{...product}
										searchAttribute1={searchAttribute1}
										searchAttribute2={searchAttribute2}
										price={productPrice}
										isPriceLoading={isPriceLoading}
										productClass={productClass}
										inStock={inStock}
										itemVariantCount={itemVariantCount}
										searchQuery={query}
										variant={variant}
										viewLayout={viewLayout}
										priority={idx < 4}
									/>
								</Link>
							);
						})
					) : (
						<div
							className={cn(
								"text-muted-foreground flex h-[400px] items-center justify-center",
								variant === "compact"
									? "col-span-2 sm:col-span-3 lg:col-span-4"
									: "col-span-1 sm:col-span-2 lg:col-span-3",
								viewLayout === "list" && "lg:col-span-1",
							)}>
							{t("Category.noResults")}
						</div>
					)}
				</div>
				<div
					ref={observerTarget}
					className="flex min-h-[200px] items-center justify-center py-8">
					{hasMore && (isLoading || isFetchingNextPage) && !isFiltering ? (
						<div className="text-muted-foreground flex items-center gap-2">
							<svg
								fill="#00b84c"
								viewBox="0 0 24 24"
								xmlns="http://www.w3.org/2000/svg"
								className="h-6 w-6">
								<path
									d="M12,1A11,11,0,1,0,23,12,11,11,0,0,0,12,1Zm0,19a8,8,0,1,1,8-8A8,8,0,0,1,12,20Z"
									opacity=".25"
								/>
								<path d="M12,4a8,8,0,0,1,7.89,6.7A1.53,1.53,0,0,0,21.38,12h0a1.5,1.5,0,0,0,1.48-1.75,11,11,0,0,0-21.72,0A1.5,1.5,0,0,0,2.62,12h0a1.53,1.53,0,0,0,1.49-1.3A8,8,0,0,1,12,4Z">
									<animateTransform
										attributeName="transform"
										type="rotate"
										dur="0.75s"
										values="0 12 12;360 12 12"
										repeatCount="indefinite"
									/>
								</path>
							</svg>
						</div>
					) : null}
				</div>
			</div>
		</div>
		</>
	);
}
