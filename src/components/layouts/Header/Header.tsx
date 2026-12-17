"use client";

import React, { useRef } from "react";
import { useEffect, useState, useMemo } from "react";

import { AccountSwitcherList } from "@/components/customer-profile/account-switcher-list";
import CustomerNumberSwitcher from "@/components/customer-profile/customer-number-switcher";
import { NoResults } from "@/components/empty-search-result";
import { MobileMenu } from "@/components/layouts/Header/MobileMenu";
import CategoryNavigationMenu from "@/components/layouts/NavigationMenu/NavigationMenu";
import { ProductItem } from "@/components/products/product-item-search";
import SearchAside from "@/components/search-aside";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import AuthDialog from "@/components/ui/dialogs/auth-dialog";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { PriceDisplay } from "@/components/ui/price-display";
import {
	Tooltip,
	TooltipContent,
	TooltipProvider,
	TooltipTrigger,
} from "@/components/ui/tooltip";
import { SHOW_ONLY_HOSE_MANAGEMENT_CUSTOMER_NUMBER } from "@/constants/checkout";
import { USER_ROLES } from "@/constants/userRoles";
import { useProfile } from "@/contexts/ProfileContext";
import { useClickOutside } from "@/hooks/useClickOutside";
import { useClickOutsideRef } from "@/hooks/useClickOutsideRef";
import { useGetAssortments } from "@/hooks/useGetAssortments";
import { useGetCustomers } from "@/hooks/useGetCustomers";
import { profileKeys } from "@/hooks/useGetProfileData";
import { useInstantSearch } from "@/hooks/useInstantSearch";
import { useOrderSummary } from "@/hooks/useOrderSummary";
import { useRouter } from "@/i18n/navigation";
import { useAppContext } from "@/lib/appContext";
import { useCategories } from "@/lib/CategoriesProvider";
import {
	buildCategoryNamePath,
	buildCategoryPath,
	findCategoryByGroupId,
} from "@/lib/category-utils";
import { useSearchStore } from "@/lib/searchStore";
import { isTessEmployeeEmail } from "@/lib/user";
import { cn } from "@/lib/utils";
import axiosClient from "@/services/axiosClient";
import { getProductVariations } from "@/services/product.service";
import { Category } from "@/types/categories.types";
import { IProductSearch, SearchResponse } from "@/types/search.types";
import { ProfileUser } from "@/types/user.types";
import { useQueryClient } from "@tanstack/react-query";
import {
	ArrowLeft,
	ArrowRight,
	BookOpen,
	ChevronDown,
	ChevronRight,
	ChevronUp,
	FileText,
	Loader2,
	LogOut,
	Menu,
	MessageSquareText,
	X,
	Plus,
	PlusIcon,
	Search,
	ShoppingCart,
	User,
	UserIcon,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";

export default function Header({ profile }: { profile: ProfileUser | null }) {
	const {
		categories,
		loading,
		error,
		refetch: refetchCategories,
	} = useCategories();
	const queryClient = useQueryClient();

	const currentLocale = useLocale();
	const t = useTranslations();
	const router = useRouter();
	const pathname = usePathname();
	const searchParams = useSearchParams();

	const headerRef = useRef<HTMLElement>(null);
	const topBarRef = useRef<HTMLDivElement>(null);
	const [isSearchOpen, setIsSearchOpen] = useState(false);
	const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
	const [isMobileProfileOpen, setIsMobileProfileOpen] = useState(false);
	const [isMobileCustomerSwitcherOpen, setIsMobileCustomerSwitcherOpen] =
		useState(false);

	useEffect(() => {
		setIsMobileMenuOpen(false);
		setIsMobileProfileOpen(false);
	}, [pathname]);
	const [isModalIdOpen, setIsModalIdOpen] = useState<string | null>(null);
	const [variations, setVariations] = useState<Record<string, any>>({});
	const { sumAfterDiscount } = useOrderSummary();
	const { cartItems, isAuthOpen, setIsAuthOpen } = useAppContext();

	const missingDefaultVariables = useMemo(() => {
		if (!profile) return false;
		// Only force the "Bytt handlekonto" picker when the user actually has
		// access to something they could pick. BE now creates accounts without
		// a default warehouse, so a brand-new user whose delegation hasn't
		// landed yet has an empty `customerNumbers` list. Showing the modal
		// then would trap them — all dropdowns empty, Save disabled, X-close
		// as the only exit. The onboarding banner / connected flow handles
		// that user state instead.
		const hasAnyAccess = (profile.customerNumbers?.length ?? 0) > 0;
		if (!hasAnyAccess) return false;
		return (
			!profile.defaultWarehouseNumber ||
			!profile.defaultCompanyNumber ||
			!profile.defaultCustomerNumber ||
			!profile.defaultAssortmentNumber
		);
	}, [profile]);

	const isTessEmployee = useMemo(
		() => isTessEmployeeEmail(profile?.email),
		[profile?.email],
	);

	const { customers: employeeCustomers } = useGetCustomers(
		isTessEmployee,
		profile?.defaultCompanyNumber,
	);

	// AB#4689 — regular customers (non-employees) with more than one
	// account get the inline "Bytt handlekonto" list in the user menu
	// instead of the dialog. Fetch here so the menu can branch on count
	// without a dialog mount side-effect.
	const { customers: ownCustomers } = useGetCustomers(
		!isTessEmployee && !!profile,
		profile?.defaultCompanyNumber,
	);
	const hasMultipleOwnAccounts = !isTessEmployee && ownCustomers.length > 1;

	const currentCustomerName = useMemo(() => {
		if (!isTessEmployee || !profile?.defaultCustomerNumber) return "";
		return (
			employeeCustomers.find(
				(c) =>
					String(c.customerNumber) === String(profile.defaultCustomerNumber),
			)?.customerName ?? ""
		);
	}, [isTessEmployee, employeeCustomers, profile?.defaultCustomerNumber]);

	const employeeContextLine = useMemo(() => {
		if (!isTessEmployee) return "";
		const parts = [currentCustomerName, profile?.defaultCompanyName].filter(
			(p): p is string => Boolean(p),
		);
		return parts.join(", ");
	}, [isTessEmployee, currentCustomerName, profile?.defaultCompanyName]);

	const {
		query: searchQuery,
		setQuery: setSearchQuery,
		data: searchData,
		isLoading: isSearchLoading,
		isFetching: isSearchFetching,
		clearSearch,
	} = useInstantSearch({ minQueryLength: 1 });

	const [urlQueryForDisplay, setUrlQueryForDisplay] = useState<string>("");
	const [isInputFocused, setIsInputFocused] = useState(false);
	const [isDesktopOverlayDismissed, setIsDesktopOverlayDismissed] =
		useState(false);
	const isUserEditingRef = useRef(false);

	useEffect(() => {
		const urlQuery = searchParams.get("query");
		if (urlQuery) {
			setUrlQueryForDisplay(urlQuery);
			if (!isUserEditingRef.current && searchQuery !== urlQuery) {
				/* empty */
			}
			justNavigatedRef.current = false;
		} else {
			setUrlQueryForDisplay("");
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [searchParams]);
	const inputRef = useRef<HTMLInputElement>(null);
	const justNavigatedRef = useRef(false);
	const { shouldFocus, resetFocus } = useSearchStore();
	const [selectedAssortment, setSelectedAssortment] = useState("");
	const [isSaving, setIsSaving] = useState(false);
	const [isAssortmentDropdownOpen, setIsAssortmentDropdownOpen] =
		useState(false);

	const { assortments } = useGetAssortments(!!profile);

	useEffect(() => {
		if (
			assortments.length &&
			!selectedAssortment &&
			profile?.defaultAssortmentNumber
		) {
			const match = assortments.find(
				(a: any) => a.assortmentnumber === profile.defaultAssortmentNumber,
			);
			if (match) {
				setSelectedAssortment(match.assortmentnumber);
			}
		}
	}, [assortments, selectedAssortment, profile]);

	const searchCategories = useMemo(() => {
		if (!searchData?.categories || !categories) return [];

		// 4840: the API can return several hits in the same category, and the
		// aside used to show only the top-level slug for each ("Vern klaer og
		// sko" three times). Show each category once, by its own name, with its
		// parents as a path.
		const seen = new Set<string>();
		return searchData.categories.flatMap((searchCategory) => {
			// Find the category in the category tree using categoryNumber (which matches groupId)
			const { categoryNumber } = searchCategory;
			const foundCategory = categoryNumber
				? findCategoryByGroupId(categories, categoryNumber)
				: null;

			// Build URL path from category tree if found
			let urlPath: string[] | null = null;
			let namePath: string[] | null = null;
			if (foundCategory && categories) {
				urlPath = buildCategoryPath(categories, foundCategory);
				namePath = buildCategoryNamePath(categories, foundCategory);
			}

			// Use category name from found category, or fallback to API name
			const displayName = (foundCategory?.name || searchCategory.name || "").trim();
			const id = String(categoryNumber || displayName);
			if (!displayName || seen.has(id)) return [];
			seen.add(id);

			return [
				{
					id,
					name: displayName,
					parents: namePath ? namePath.slice(0, -1) : [],
					count: searchCategory.productVariantCount || 0,
					slug: urlPath || searchCategory.slug || [], // Use path from category tree, fallback to API slug
				},
			];
		});
	}, [searchData?.categories, categories]);

	useEffect(() => {
		if (shouldFocus) {
			inputRef.current?.focus();
			resetFocus();
		}
	}, [shouldFocus, resetFocus]);

	const searchRef = useClickOutside<HTMLDivElement>(() => {
		if (justNavigatedRef.current) {
			justNavigatedRef.current = false;
			setIsSearchOpen(false);
			setIsDesktopOverlayDismissed(false);
			return;
		}
		setIsSearchOpen(false);
	});

	// Close the desktop search overlay whenever the user clicks outside the
	// input field (including blank areas of the overlay itself). The term stays
	// in the input — only the overlay is dismissed.
	//
	// Skip dismissal while a product-variant modal is open. The modal renders
	// via a Radix portal to <body>, so clicks inside it look "outside" the
	// input — without this guard they cascade: dismiss overlay → unmount
	// ProductItem → unmount Modal mid-interaction. The modal manages its own
	// outside-click via Radix.
	useClickOutsideRef(inputRef, () => {
		if (isModalIdOpen) return;
		setIsDesktopOverlayDismissed(true);
	});

	useEffect(() => {
		setVariations({});
		setIsModalIdOpen(null);
	}, [searchQuery]);

	const [isSearchSubmitting, setIsSearchSubmitting] = useState(false);
	const isSearchSubmittingRef = useRef(false);

	// Awaits the /search response before deciding redirect-to-product vs
	// /search?query=… so a fast Enter on a slow connection doesn't fall
	// through to the results page while the response is still in flight.
	const handleSearch = async (e: React.FormEvent) => {
		e.preventDefault();
		const queryToSearch = searchQuery.trim() || urlQueryForDisplay.trim();
		if (!queryToSearch) {
			setIsSearchOpen(false);
			return;
		}
		if (isSearchSubmittingRef.current) return;
		isSearchSubmittingRef.current = true;
		setIsSearchSubmitting(true);

		try {
			const data = await queryClient.fetchQuery<SearchResponse>({
				queryKey: ["search", queryToSearch],
				queryFn: async () => {
					const response = await axiosClient.get<SearchResponse>(
						`/proxy/search?st=${encodeURIComponent(queryToSearch)}`,
					);
					return response.data;
				},
				staleTime: 0,
			});

			justNavigatedRef.current = true;
			const firstProduct = data?.productRes?.[0];
			if (firstProduct?.redirect) {
				let redirectPath = firstProduct.redirect.trim();
				if (!redirectPath.startsWith("/")) {
					redirectPath = `/${redirectPath}`;
				}
				router.push(redirectPath);
			} else {
				router.push(`/search?query=${encodeURIComponent(queryToSearch)}`);
			}
		} catch {
			// BE error — fall back to the results page so the user isn't stuck.
			justNavigatedRef.current = true;
			router.push(`/search?query=${encodeURIComponent(queryToSearch)}`);
		} finally {
			inputRef.current?.blur();
			setIsInputFocused(false);
			setIsSearchOpen(false);
			isSearchSubmittingRef.current = false;
			setIsSearchSubmitting(false);
		}
	};

	const handleLanguageChange = (locale: string) => {
		const pathWithoutLocale = pathname.replace(/^\/(en|no)/, "") || "/";
		router.replace(pathWithoutLocale, { locale });
	};

	const handlePick = (href: string) => {
		router.push(href);
		setIsSearchOpen(false);
	};

	const handleLogout = async () => {
		try {
			await axiosClient.post("/logout");
		} catch (error) {
			console.error("Logout API failed", error);
		}
		if (typeof window !== "undefined") {
			window.sessionStorage.removeItem("hosesAndEquipments_pageSize");
			window.localStorage.removeItem("hosesAndEquipments_pageSize");
		}
		queryClient.setQueryData(profileKeys.detail(), null);
		queryClient.invalidateQueries({ queryKey: profileKeys.all });
		queryClient.removeQueries({ queryKey: profileKeys.all });
		setIsAuthOpen(false);
		router.push("/");
	};

	const handleAssortmentChange = async (assortmentNumber: string) => {
		if (!profile || isSaving) return;

		setIsSaving(true);
		try {
			await axiosClient.post("/user/defaultVariables", {
				companyNumber: profile.defaultCompanyNumber,
				customerNumber: profile.defaultCustomerNumber,
				warehouseNumber: profile.defaultWarehouseNumber,
				assortmentNumber: assortmentNumber,
			});
			setSelectedAssortment(assortmentNumber);

			await Promise.all([
				queryClient.invalidateQueries({
					queryKey: ["productPrice"],
					refetchType: "active",
				}),
				queryClient.invalidateQueries({
					queryKey: ["product"],
					refetchType: "active",
				}),
				queryClient.invalidateQueries({
					queryKey: ["products"],
					refetchType: "active",
				}),
				refetchCategories(),
			]);

			setIsAssortmentDropdownOpen(false);
		} catch (err) {
			console.error("Failed to update default assortment", err);
		} finally {
			setIsSaving(false);
		}
	};

	const getSelectedAssortmentName = () => {
		if (!selectedAssortment || !assortments.length) return "";
		const match = assortments.find(
			(a: any) => a.assortmentnumber === selectedAssortment,
		);
		return match?.nameNo || "";
	};

	const hasMultipleAssortments = assortments.length > 1;

	const assortmentDropdownRef = useRef<HTMLDivElement>(null);
	const mobileAssortmentRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		const handleClickOutside = (event: MouseEvent) => {
			const target = event.target as Node;
			const isOutsideDesktop =
				assortmentDropdownRef.current &&
				!assortmentDropdownRef.current.contains(target);
			const isOutsideMobile =
				!mobileAssortmentRef.current ||
				!mobileAssortmentRef.current.contains(target);
			if (isOutsideDesktop && isOutsideMobile) {
				setIsAssortmentDropdownOpen(false);
			}
		};

		if (isAssortmentDropdownOpen) {
			document.addEventListener("mousedown", handleClickOutside);
		}

		return () => {
			document.removeEventListener("mousedown", handleClickOutside);
		};
	}, [isAssortmentDropdownOpen]);

	const isHoseManagementCustomer =
		profile?.defaultCustomerNumber ===
		SHOW_ONLY_HOSE_MANAGEMENT_CUSTOMER_NUMBER;

	// Access flags for services shown under "Tjenester" in the profile dropdown
	const hasHoseManagementAccess = !!profile;
	const hasTessEdiAccess =
		!!profile &&
		(profile.role === USER_ROLES.ADMIN || profile.role === USER_ROLES.EMPLOYEE) &&
		profile.defaultCustomerNumber !== SHOW_ONLY_HOSE_MANAGEMENT_CUSTOMER_NUMBER;
	const hasThmProjectsAccess =
		!!profile && (profile.role === USER_ROLES.ADMIN || profile.role === USER_ROLES.THM_ADMIN);

	return (
		<header
			ref={headerRef}
			className={`bg-background relative z-50 flex w-full flex-col border-t ${isHoseManagementCustomer ? "max-h-[80px] flex-row" : "lg:h-[130px] lg:justify-end"}`}>
			<div
				ref={topBarRef}
				className="flex h-16 w-full items-center justify-between border-b border-[#c1c4c2] px-4 lg:container lg:mx-auto lg:border-b-0">
				<div className="flex items-center">
					<div className="flex items-center gap-4">
						<Link
							href="/"
							className="flex items-center gap-4">
							<Image
								src="/icons/TESSLogo.svg"
								alt="Logo"
								width={144}
								height={144}
								className="h-auto w-[96px] lg:w-[144px]"
								loading="eager"
							/>
						</Link>
						<div className="flex items-center gap-8">
							{profile && missingDefaultVariables && (
								<CustomerNumberSwitcher
									profile={profile}
									forceOpen
									blockUntilComplete
									hideTrigger
								/>
							)}
							{isHoseManagementCustomer && (
								<span className="text-md font-normal text-[#0F1912]">
									Hose management
								</span>
							)}
						</div>
					</div>
					<div className="flex items-center gap-2">
						{!isHoseManagementCustomer && (
							<div
								className="relative hidden lg:flex"
								ref={assortmentDropdownRef}>
								<div className="h-[50px] w-[max-content] overflow-hidden rounded-r-lg border border-gray-300 bg-white">
									<form
										onSubmit={handleSearch}
										className="flex items-center">
										<div
											className="relative min-w-[350px] flex-1"
											ref={isModalIdOpen ? null : searchRef}>
											<Input
												type="search"
												placeholder={
													isInputFocused
														? t("Common.searchProducts")
														: urlQueryForDisplay || t("Common.searchProducts")
												}
												className="h-[50px] !rounded-none !border-0 !border-none bg-transparent px-4 text-[#5A615D] focus-visible:ring-0 focus-visible:ring-offset-0"
												value={searchQuery}
												ref={inputRef}
												onChange={(e) => {
													isUserEditingRef.current = true;
													setIsDesktopOverlayDismissed(false);
													setSearchQuery(e.target.value);
												}}
												onFocus={() => {
													setIsInputFocused(true);
													isUserEditingRef.current = true;
													setIsDesktopOverlayDismissed(false);
												}}
												onBlur={() => {
													setIsInputFocused(false);
													setTimeout(() => {
														isUserEditingRef.current = false;
													}, 200);
												}}
											/>
										</div>
										{profile && assortments.length > 0 && (
											<div className="border-l border-gray-300">
												<Button
													type="button"
													variant="ghost"
													className="flex h-[50px] max-w-[220px] min-w-[160px] items-center justify-start gap-2 rounded-none bg-gray-100 px-3 text-[#0F1912]"
													onClick={(e) => {
														e.preventDefault();
														e.stopPropagation();
														if (!hasMultipleAssortments) return;
														setIsAssortmentDropdownOpen(
															!isAssortmentDropdownOpen,
														);
													}}
													disabled={isSaving}
													aria-haspopup={hasMultipleAssortments}
													aria-expanded={
														hasMultipleAssortments
															? isAssortmentDropdownOpen
															: undefined
													}>
													<BookOpen className="h-5 w-5 flex-shrink-0 text-[#003D1A]" />
													<span className="truncate text-sm font-medium">
														{getSelectedAssortmentName() ||
															t("CustomerSwitcher.selectAssortmentPlaceholder")}
													</span>
													{hasMultipleAssortments &&
														(isAssortmentDropdownOpen ? (
															<ChevronUp className="h-4 w-4 flex-shrink-0" />
														) : (
															<ChevronDown className="h-4 w-4 flex-shrink-0" />
														))}
												</Button>
											</div>
										)}
										<Button
											type="submit"
											variant="greenSolid"
											disabled={isSearchSubmitting}
											aria-busy={isSearchSubmitting}
											className="h-[50px] rounded-l-none rounded-r-lg border-0 px-5">
											{isSearchSubmitting ? (
												<Loader2 className="h-5 w-5 animate-spin text-white" />
											) : (
												<Search className="h-5 w-5 text-white" />
											)}
										</Button>
									</form>
								</div>
								{searchQuery && !isDesktopOverlayDismissed && (
									<div
									className={cn(
										// 4840: fixed width aligned with the search field, taller, and
										// separated from the page by radius and shadow instead of a green top bar.
										"animate-in fade-in-0 zoom-in-95 absolute top-full left-0 z-[11] mt-2 flex max-h-[calc(100vh-120px)] w-[880px] max-w-[calc(100vw-48px)] flex-col overflow-hidden rounded-xl border border-gray-200 bg-white shadow-[0_24px_64px_rgba(10,25,15,0.28)] duration-200",
									)}>
								<div className="flex min-h-0 flex-1">
										<div className="w-[236px] shrink-0 overflow-y-auto border-r border-gray-200 bg-[#F5F7F6] px-3 py-4">
											<SearchAside
												suggestions={searchData?.suggestions ?? []}
												categories={searchCategories}
												query={searchQuery}
												onPick={handlePick}
											/>
										</div>
										<div className="min-w-0 flex-1 overflow-y-auto px-4 py-4">
											<div className="mb-2 flex items-center justify-between px-2">
												<h3 className="text-lg font-bold text-[#0F1912]">
													{t("Search.resultsTitle", {
														default: "Dine treff",
													})}
												</h3>
											</div>

											{isSearchLoading ? (
												<div className="flex items-center justify-center py-8">
													<div className="h-6 w-6 animate-spin rounded-full border-b-2 border-green-600"></div>
												</div>
											) : searchData?.productRes?.length ? (
												searchData.productRes.map((product: IProductSearch) => (
													<ProductItem
														key={product.productNumber}
														product={product}
														currentLocale={currentLocale}
														setSearchQuery={setSearchQuery}
														isModalIdOpen={isModalIdOpen}
														setIsModalIdOpen={setIsModalIdOpen}
														getProductVariations={getProductVariations}
														setVariations={setVariations}
														variations={variations}
														searchQuery={searchQuery}
													/>
												))
											) : searchData ? (
												<NoResults query={searchQuery} />
											) : (
												<div className="flex items-center justify-center py-8">
													<span className="text-gray-500">
														Skriv for å søke...
													</span>
												</div>
											)}
										</div>
									</div>
									{searchData && !isSearchLoading && (
										<div className="shrink-0">
											<div className="mx-4 border-t border-gray-200" />
											<button
												type="button"
												onClick={() => {
													setIsSearchOpen(false);
													setIsDesktopOverlayDismissed(true);
													router.push(
														`/search?query=${encodeURIComponent(searchQuery)}`,
													);
												}}
												className="group flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm font-normal text-[#0F1912] hover:underline">
												<span>
													{t.rich("Search.seeAllResults", {
														count: searchData.numberOfHits ?? 0,
														query: searchQuery,
														green: (chunks) => (
															<span className="font-bold text-[#009640]">
																{chunks}
															</span>
														),
													})}
												</span>
												<ArrowRight
												strokeWidth={3}
												className="h-4 w-4 shrink-0 text-[#009640] transition-transform duration-200 group-hover:translate-x-1"
											/>
											</button>
										</div>
									)}
								</div>
								)}
								{profile &&
									hasMultipleAssortments &&
									isAssortmentDropdownOpen && (
										<div className="absolute top-[50px] right-0 z-[9999] max-h-[260px] w-[260px] max-w-[320px] overflow-y-auto rounded-b-lg bg-white py-2 shadow-lg">
											<TooltipProvider>
												{assortments.map((a: any) => (
													<Tooltip key={a.assortmentnumber}>
														<TooltipTrigger asChild>
															<button
																type="button"
																onClick={(e) => {
																	e.preventDefault();
																	e.stopPropagation();
																	handleAssortmentChange(a.assortmentnumber);
																}}
																className="flex w-full items-center gap-2 px-4 py-2 text-left transition-colors hover:bg-gray-50">
																<div className="flex h-5 w-5 min-w-[20px] shrink-0 items-center justify-center">
																	{selectedAssortment === a.assortmentnumber ? (
																		<div className="h-4 w-4 rounded-full border-2 border-[#009640] bg-white" />
																	) : (
																		<div className="h-4 w-4 rounded-full border-2 border-gray-300" />
																	)}
																</div>
																<span className="text-sm font-medium break-words text-[#0F1912]">
																	{a.nameNo}
																	{/* ({a.assortmentnumber}) */}
																</span>
															</button>
														</TooltipTrigger>
														{a.assortmentname.length > 30 && (
															<TooltipContent
																side="right"
																className="max-w-[300px]">
																<p className="break-words">
																	{a.assortmentname}
																</p>
															</TooltipContent>
														)}
													</Tooltip>
												))}
											</TooltipProvider>
										</div>
									)}
							</div>
						)}
					</div>
				</div>
				<div className="flex items-center gap-2">
					{profile && (
						<Button
							variant="ghost"
							className="relative px-4 hover:bg-transparent"
							onClick={() => router.push("/cart")}>
							<div className="relative flex items-center">
								<ShoppingCart className="h-5 w-5" />
								<Badge className="absolute -top-2.5 -right-2.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#005522] p-0 text-xs">
									{(cartItems?.cart?.length || 0) +
										(cartItems?.cartKit?.length || 0)}
								</Badge>
							</div>
							<span className="hidden md:inline">
								{(cartItems?.cart?.length || 0) +
									(cartItems?.cartKit?.length || 0) >
								0 ? (
									<PriceDisplay amount={sumAfterDiscount} />
								) : (
									""
								)}
							</span>
							<span className="sr-only">Cart</span>
						</Button>
					)}
					{profile ? (
						<>
							{/* Desktop profile dropdown */}
							<div className="hidden lg:block">
								<DropdownMenu>
									<DropdownMenuTrigger asChild>
										<Button
											variant="ghost"
											className="h-auto gap-2 px-0 py-1 font-medium text-[#1A211C] hover:bg-transparent">
											{profile.logo &&
											profile.logo !== "missing url" &&
											/^(https?:)?\/\//.test(profile.logo) ? (
												<Image
													src={profile.logo}
													alt={profile.firstName ?? "Profile"}
													width={20}
													height={20}
													className="h-5 w-5 rounded-full object-contain"
													loading="eager"
												/>
											) : (
												<UserIcon />
											)}
											<span className="flex flex-col items-start leading-tight">
												<span className="flex items-center gap-1">
													{profile.firstName ?? "Profile"}
													<ChevronDown className="h-4 w-4" />
												</span>
												{employeeContextLine && (
													<span className="max-w-[220px] truncate text-xs font-normal text-[#5A615D]">
														{employeeContextLine}
													</span>
												)}
											</span>
										</Button>
									</DropdownMenuTrigger>
									<DropdownMenuContent
										align="end"
										className="rounded-b-lg">
										<div className="px-2 py-3">
											<div className="text-[14px] font-medium">
												{profile.firstName}
											</div>
											<div className="text-[14px]">{profile.email}</div>
											{employeeContextLine && (
												<div className="mt-1 text-[12px] text-[#5A615D]">
													{employeeContextLine}
												</div>
											)}
										</div>
										{/* {!isHoseManagementCustomer && ( */}
										<>
											<DropdownMenuSeparator />
											<DropdownMenuItem
												className="text-gray-700"
												onClick={() => router.push("/profile")}>
												Gå til din side
											</DropdownMenuItem>
											<DropdownMenuItem
												className="text-gray-700"
												onClick={() => router.push("/profile?tab=settings")}>
												Innstillinger
											</DropdownMenuItem>
											{/* AB#4689 — three mutually-exclusive paths:
											    - TESS employee → dialog with Selskap + Kunde
											      search (original CustomerNumberSwitcher).
											    - Regular customer with >1 account → inline
											      list, one-click switch, no modal.
											    - Regular customer with 1 account → nothing
											      ("Bytt handlekonto" hidden). */}
											{isTessEmployee ? (
												<CustomerNumberSwitcher profile={profile} />
											) : hasMultipleOwnAccounts ? (
												<AccountSwitcherList
													profile={profile}
													customers={ownCustomers}
												/>
											) : null}
											{(hasHoseManagementAccess ||
												hasTessEdiAccess ||
												hasThmProjectsAccess) && (
												<>
													<DropdownMenuSeparator />
													<DropdownMenuLabel className="text-sm font-semibold text-gray-700">
														Tjenester
													</DropdownMenuLabel>
													{hasHoseManagementAccess && (
														<DropdownMenuItem
															className="text-gray-700"
															onClick={() =>
																router.push("/profile?tab=hose-orders")
															}>
															Hose management
														</DropdownMenuItem>
													)}
													{hasTessEdiAccess && (
														<DropdownMenuItem
															className="text-gray-700"
															onClick={() =>
																router.push("/profile?tab=tess-edi")
															}>
															TESS EDI
														</DropdownMenuItem>
													)}
													{hasThmProjectsAccess && (
														<DropdownMenuItem
															className="text-gray-700"
															onClick={() =>
																router.push("/profile?tab=thm-active-projects")
															}>
															THM projects (MSL)
														</DropdownMenuItem>
													)}
												</>
											)}
											{isTessEmployee && !profile?.punchout && (
												<>
													<DropdownMenuSeparator />
													<DropdownMenuItem
														className="text-gray-700"
														onClick={() =>
															window.open(
																"https://app.ecoonline.com/public/search-configuration/search?companyID=1000435&prodType=er&descrLang=1",
																"_blank",
																"noopener,noreferrer",
															)
														}>
														Søk på ecoonline
													</DropdownMenuItem>
												</>
											)}
											{/* 4698: no log out / log back in during a PunchOut session */}
											{!profile?.punchout && (
												<>
													<DropdownMenuSeparator />
													<DropdownMenuItem
														onClick={handleLogout}
														className="text-red-700">
														<LogOut className="mr-2 h-4 w-4 text-red-700" />
														Logg ut
													</DropdownMenuItem>
												</>
											)}
										</>
										{/* )} */}
									</DropdownMenuContent>
								</DropdownMenu>
							</div>
							{/* Mobile profile trigger */}
							<button
								type="button"
								onClick={() => {
									setIsMobileProfileOpen(!isMobileProfileOpen);
									setIsMobileMenuOpen(false);
								}}
								className="flex items-center gap-1 py-2 pr-0 pl-4 lg:hidden">
								{profile.logo &&
								profile.logo !== "missing url" &&
								/^(https?:)?\/\//.test(profile.logo) ? (
									<Image
										src={profile.logo}
										alt={profile.firstName ?? "Profile"}
										width={16}
										height={16}
										className="h-4 w-4 rounded-full object-contain"
										loading="eager"
									/>
								) : (
									<UserIcon className="h-4 w-4" />
								)}
								<span className="flex flex-col items-start leading-tight">
									<span className="max-w-[140px] truncate text-sm font-medium text-[#0F1912]">
										{profile.firstName ?? "Profile"}
									</span>
									{employeeContextLine && (
										<span className="max-w-[160px] truncate text-[11px] font-normal text-[#5A615D]">
											{employeeContextLine}
										</span>
									)}
								</span>
							</button>
						</>
					) : (
						<div className="flex items-center gap-4 rounded-md bg-[#F0FCF2] px-3 py-1.5">
							<div className="flex items-center gap-2">
								<MessageSquareText className="h-4 w-4 text-[#003D1A]" />
								<span className="text-sm font-medium text-[#003D1A]">
									Du er besøkende
								</span>
							</div>
							{/* show this button when Bli tess kunde is ready */}
							{/* {<Button
								variant="outlineGrey"
								onClick={() => setIsAuthOpen(true)}>
								<PlusIcon className="h-4 w-4" />
								<span className="text-sm">Bli ny TESS kunde</span>
							</Button>} */}
							<Button
								variant="outlineGrey"
								onClick={() => setIsAuthOpen(true)}>
								<User className="h-4 w-4" />
								<span className="text-sm">Logg inn</span>
							</Button>
						</div>
					)}
				</div>
			</div>

			{!isHoseManagementCustomer && (
				<div
					className="hidden border-t border-b-2 bg-[#F8F9F8] lg:block"
					style={{ borderBottomColor: "#00B84C" }}>
					{/* Scope A (AB#3470): was `container mx-auto … lg:-ml-[12px]`
					    wrapping another container → the nav sat ~12 px left of the
					    logo at 1280 px. CategoryNavigationMenu now owns its own
					    container, so this wrapper is a plain full-width band. */}
					<CategoryNavigationMenu
						categories={categories ?? []}
						loading={loading}
						selectedAssortment={selectedAssortment}
					/>
				</div>
			)}

			{!isHoseManagementCustomer && (
				<div className="flex h-[45px] items-center justify-between border-b border-[#c1c4c2] lg:hidden">
					<button
						type="button"
						onClick={() => setIsSearchOpen(true)}
						className="flex h-[44px] items-center gap-2 px-4">
						<Search className="h-4 w-4 text-[#0F1912]" />
						<span className="hidden text-sm font-medium text-[#0F1912] md:inline">
							Søk
						</span>
					</button>
					<button
						type="button"
						onClick={() => {
							setIsMobileMenuOpen(!isMobileMenuOpen);
							setIsMobileProfileOpen(false);
						}}
						className="flex h-[44px] items-center gap-2 px-4">
						{isMobileMenuOpen ? (
							<>
								<X className="h-4 w-4 text-[#0F1912]" />
								<span className="text-sm font-medium text-[#0F1912]">Lukk</span>
							</>
						) : (
							<>
								<Menu className="h-4 w-4 text-[#0F1912]" />
								<span className="text-sm font-medium text-[#0F1912]">Meny</span>
							</>
						)}
					</button>
				</div>
			)}

			{isMobileMenuOpen && (
				<>
					<div
						className="fixed inset-x-0 bottom-0 z-40 cursor-pointer bg-[#0F1912]/25 lg:hidden"
						onClick={() => setIsMobileMenuOpen(false)}
						style={{
							top: headerRef.current
								? `${headerRef.current.getBoundingClientRect().bottom}px`
								: undefined,
						}}
					/>
					<div
						className="fixed inset-x-0 z-50 max-h-[80vh] min-h-[200px] overflow-y-auto bg-white lg:hidden"
						style={{
							top: headerRef.current
								? `${headerRef.current.getBoundingClientRect().bottom}px`
								: undefined,
						}}>
						<MobileMenu
							categories={categories ?? []}
							loading={loading}
							onClose={() => setIsMobileMenuOpen(false)}
						/>
					</div>
				</>
			)}

			{isMobileProfileOpen && profile && (
				<>
					<div
						className="fixed inset-x-0 bottom-0 z-40 cursor-pointer bg-[#0F1912]/25 lg:hidden"
						onClick={() => setIsMobileProfileOpen(false)}
						style={{
							top: topBarRef.current
								? `${topBarRef.current.getBoundingClientRect().bottom}px`
								: undefined,
						}}
					/>
					<div
						className="fixed inset-x-0 z-50 max-h-[80vh] overflow-y-auto bg-white lg:hidden"
						style={{
							top: topBarRef.current
								? `${topBarRef.current.getBoundingClientRect().bottom}px`
								: undefined,
						}}>
						{/* User info */}
						<div className="border-b border-[#c1c4c2] px-4 py-4">
							<div className="text-sm font-bold text-[#0F1912]">
								{profile.firstName}
							</div>
							<div className="text-sm text-[#2D3530]">{profile.email}</div>
							{employeeContextLine && (
								<div className="mt-1 text-xs text-[#5A615D]">
									{employeeContextLine}
								</div>
							)}
						</div>
						{!isHoseManagementCustomer && (
							<nav className="w-full bg-white">
								<button
									type="button"
									onClick={() => {
										router.push("/profile");
										setIsMobileProfileOpen(false);
									}}
									className="flex min-h-[53px] w-full items-center justify-between border-t border-[#c1c4c2] px-4 text-left text-sm text-[#2D3530]">
									Gå til din side
									<ChevronRight className="h-4 w-4 shrink-0 text-[#2D3530]" />
								</button>
								<button
									type="button"
									onClick={() => {
										router.push("/profile?tab=settings");
										setIsMobileProfileOpen(false);
									}}
									className="flex min-h-[53px] w-full items-center justify-between px-4 text-left text-sm text-[#2D3530]">
									Innstillinger
									<ChevronRight className="h-4 w-4 shrink-0 text-[#2D3530]" />
								</button>
								<button
									type="button"
									onClick={() => {
										setIsMobileCustomerSwitcherOpen(true);
										setIsMobileProfileOpen(false);
									}}
									className="flex min-h-[53px] w-full items-center justify-between px-4 text-left text-sm text-[#2D3530]">
									Bytt handlekonto
									<ChevronRight className="h-4 w-4 shrink-0 text-[#2D3530]" />
								</button>

								{(hasHoseManagementAccess ||
									hasTessEdiAccess ||
									hasThmProjectsAccess) && (
									<>
										<div className="border-t border-b border-[#c1c4c2] px-4 py-3 text-sm font-bold text-[#0F1912]">
											Tjenester
										</div>
										{hasHoseManagementAccess && (
											<button
												type="button"
												onClick={() => {
													router.push("/profile?tab=hose-orders");
													setIsMobileProfileOpen(false);
												}}
												className="flex min-h-[53px] w-full items-center justify-between px-4 text-left text-sm text-[#2D3530]">
												Hose management
												<ChevronRight className="h-4 w-4 shrink-0 text-[#2D3530]" />
											</button>
										)}
										{hasTessEdiAccess && (
											<button
												type="button"
												onClick={() => {
													router.push("/profile?tab=tess-edi");
													setIsMobileProfileOpen(false);
												}}
												className="flex min-h-[53px] w-full items-center justify-between px-4 text-left text-sm text-[#2D3530]">
												TESS EDI
												<ChevronRight className="h-4 w-4 shrink-0 text-[#2D3530]" />
											</button>
										)}
										{hasThmProjectsAccess && (
											<button
												type="button"
												onClick={() => {
													router.push("/profile?tab=thm-active-projects");
													setIsMobileProfileOpen(false);
												}}
												className="flex min-h-[53px] w-full items-center justify-between px-4 text-left text-sm text-[#2D3530]">
												THM projects (MSL)
												<ChevronRight className="h-4 w-4 shrink-0 text-[#2D3530]" />
											</button>
										)}
									</>
								)}
								{isTessEmployee && !profile?.punchout && (
									<button
										type="button"
										onClick={() => {
											window.open(
												"https://app.ecoonline.com/public/search-configuration/search?companyID=1000435&prodType=er&descrLang=1",
												"_blank",
												"noopener,noreferrer",
											);
											setIsMobileProfileOpen(false);
										}}
										className="flex min-h-[53px] w-full items-center justify-between border-t border-[#c1c4c2] px-4 text-left text-sm text-[#2D3530]">
										Søk på ecoonline
										<ChevronRight className="h-4 w-4 shrink-0 text-[#2D3530]" />
									</button>
								)}

								{/* Logg ut (hidden in PunchOut, 4698) */}
								{!profile?.punchout && (
									<button
										type="button"
										onClick={() => {
											handleLogout();
											setIsMobileProfileOpen(false);
										}}
										className="flex min-h-[53px] w-full items-center justify-between border-t border-[#c1c4c2] px-4 text-left text-sm text-red-700">
										<span className="flex items-center gap-2">
											<LogOut className="h-4 w-4" />
											Logg ut
										</span>
										<ChevronRight className="h-4 w-4 shrink-0 text-red-700" />
									</button>
								)}
							</nav>
						)}
					</div>
				</>
			)}

			{isSearchOpen && (
				<div className="fixed inset-0 z-[60] flex flex-col bg-white lg:hidden">
					<form
						onSubmit={handleSearch}
						className="flex h-[52px] items-center gap-2 border-b border-[#c1c4c2]">
						<button
							type="button"
							onClick={() => {
								setIsSearchOpen(false);
								clearSearch();
							}}
							className="flex h-[52px] w-[52px] shrink-0 items-center justify-center bg-[#009640] transition-colors hover:bg-[#005522]">
							<ArrowLeft className="h-5 w-5 text-white" />
						</button>
						<Input
							type="search"
							placeholder="Hva leter du etter?"
							className="h-[52px] flex-1 border-0 bg-transparent px-2 text-sm text-[#0F1912] shadow-none focus-visible:ring-0"
							value={searchQuery}
							disabled={isSearchSubmitting}
							onChange={(e) => {
								isUserEditingRef.current = true;
								setSearchQuery(e.target.value);
							}}
							onFocus={() => {
								setIsInputFocused(true);
								isUserEditingRef.current = true;
							}}
							onBlur={() => {
								setIsInputFocused(false);
								setTimeout(() => {
									isUserEditingRef.current = false;
								}, 200);
							}}
							autoFocus
						/>
						{isSearchSubmitting && (
							<Loader2
								aria-label="Searching"
								className="mr-1 h-5 w-5 shrink-0 animate-spin text-[#005522]"
							/>
						)}
						<button
							type="button"
							onClick={() => {
								setIsSearchOpen(false);
								clearSearch();
							}}
							className="flex shrink-0 items-center gap-1 px-4 text-sm font-medium text-[#0F1912]">
							<X className="h-4 w-4" />
							Avbryt
						</button>
					</form>
					{profile && assortments.length > 0 && (
						<div ref={mobileAssortmentRef}>
							<button
								type="button"
								onClick={(e) => {
									e.preventDefault();
									e.stopPropagation();
									if (!hasMultipleAssortments) return;
									setIsAssortmentDropdownOpen(!isAssortmentDropdownOpen);
								}}
								disabled={isSaving}
								aria-haspopup={hasMultipleAssortments}
								aria-expanded={
									hasMultipleAssortments
										? isAssortmentDropdownOpen
										: undefined
								}
								className="flex h-[44px] w-full items-center justify-center gap-2 bg-[#E8EAE9] text-sm font-medium text-[#0F1912]">
								{getSelectedAssortmentName() ||
									t("CustomerSwitcher.selectAssortmentPlaceholder")}
								{hasMultipleAssortments &&
									(isAssortmentDropdownOpen ? (
										<ChevronUp className="h-4 w-4" />
									) : (
										<ChevronDown className="h-4 w-4" />
									))}
							</button>
							{hasMultipleAssortments && isAssortmentDropdownOpen && (
								<div className="bg-white">
									{assortments.map((a: any) => (
										<button
											key={a.assortmentnumber}
											type="button"
											onClick={(e) => {
												e.preventDefault();
												e.stopPropagation();
												handleAssortmentChange(a.assortmentnumber);
											}}
											className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-gray-50">
											<div className="flex h-5 w-5 shrink-0 items-center justify-center">
												{selectedAssortment === a.assortmentnumber ? (
													<div className="h-5 w-5 rounded-full border-[6px] border-[#005522]" />
												) : (
													<div className="h-5 w-5 rounded-full border-2 border-gray-300" />
												)}
											</div>
											<span className="text-sm text-[#0F1912]">{a.nameNo}</span>
										</button>
									))}
								</div>
							)}
						</div>
					)}
					<div className="relative flex-1 overflow-y-auto">
						{isAssortmentDropdownOpen && (
							<div
								className="absolute inset-0 z-10 bg-[#8A8F8C]/60"
								onClick={() => setIsAssortmentDropdownOpen(false)}
							/>
						)}
						{searchQuery && searchData?.productRes?.length ? (
							<div className="p-4">
								{searchData.productRes.map((product: IProductSearch) => (
									<ProductItem
										key={product.productNumber}
										product={product}
										currentLocale={currentLocale}
										setSearchQuery={setSearchQuery}
										isModalIdOpen={isModalIdOpen}
										setIsModalIdOpen={setIsModalIdOpen}
										getProductVariations={getProductVariations}
										setVariations={setVariations}
										variations={variations}
										searchQuery={searchQuery}
										onClose={() => setIsSearchOpen(false)}
									/>
								))}
							</div>
						) : searchQuery && searchData && !searchData.productRes?.length ? (
							<div className="p-4">
								<NoResults query={searchQuery} />
							</div>
						) : (
							<div className="flex flex-1 items-center justify-center py-20">
								<Search className="h-24 w-24 text-gray-200" />
							</div>
						)}
					</div>
				</div>
			)}

			<AuthDialog
				isOpen={isAuthOpen}
				onOpenChange={setIsAuthOpen}
			/>
			{profile && !isHoseManagementCustomer && (
				<CustomerNumberSwitcher
					profile={profile}
					hideTrigger
					open={isMobileCustomerSwitcherOpen}
					onOpenChange={setIsMobileCustomerSwitcherOpen}
				/>
			)}
		</header>
	);
}
