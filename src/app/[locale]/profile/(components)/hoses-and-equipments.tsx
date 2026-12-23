import React, {
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DataTable, type Column } from "@/components/ui/data-table";
import { DiscardEquipmentDialog } from "@/components/ui/dialogs/discard-equipment-dialog";
import { EquinorSupportDialog } from "@/components/ui/dialogs/equinor-support-dialog";
import { PrintCertificatesDialog } from "@/components/ui/dialogs/print-certificates-dialog";
import { PrintTagsDialog } from "@/components/ui/dialogs/print-tags-dialog";
import { RFQRequestDialog } from "@/components/ui/dialogs/rfq-request-dialog";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import {
	Tooltip,
	TooltipContent,
	TooltipProvider,
	TooltipTrigger,
} from "@/components/ui/tooltip";
import { SHOW_ONLY_HOSE_MANAGEMENT_CUSTOMER_NUMBER } from "@/constants/checkout";
import { FilterOptions, useGetAssets } from "@/hooks/useGetAssets";
import { useAppContext } from "@/lib/appContext";
import {
	EQUINOR_S1_CODES,
	getEquinorDefaultS1Code,
	matchS1FromList,
	setSelectedS1Code as persistSelectedS1Code,
} from "@/lib/equinor-s1-storage";
import { isDirectPurchaseBlocked } from "@/lib/hose-purchase";
import { cn } from "@/lib/utils";
import { postCartKit } from "@/services/carts.service";
import { ProfileUser } from "@/types/user.types";
import { Info, Mail, MapPin, MoreHorizontal, ShoppingCart, X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "react-toastify";

import { HoseActionsDropdown } from "./hose-actions-dropdown";
import { HoseColumnsDropdown } from "./hose-columns-dropdown";
import {
	HOSE_AGE_LABEL_KEYS,
	HOSE_FILTER_LABEL_KEYS,
	HoseFiltersDropdown,
	type HoseAgeRangeKey,
	type HoseFilterKey,
} from "./hose-filters-dropdown";
import { HoseSearchBar } from "./hose-search-bar";

export interface HoseOrder {
	hexagonId: string;
	orderId: string;
	id: string;
	kunde_id: string;
	beskrivelse: string;
	status: "Processed" | "Pending" | "Failed" | string;
	ecom?: number | boolean;
	ecomEligible?: boolean;
	dato: string;
	warehouse: string;
	assetId: string;
	s1_anlegg: string;
	s2_utstyr: string;
	ordrenr: string;
	installasjonsdato?: string;
	produksjonsdato?: string;
	pafyllingsdato?: string;
	neste_inspeksjonsdato?: string;
	ferrule1?: string;
	ferrule2?: string;
	insert1?: string;
	insert2?: string;
}

interface HosesAndEquipmentsProps {
	goToHose?: (hoseId: string) => void;
	profile: ProfileUser;
}

export function HosesAndEquipments({
	goToHose,
	profile,
}: HosesAndEquipmentsProps) {
	const t = useTranslations("HosesAndEquipments");
	const tHoseActions = useTranslations("HoseActionsDropdown");
	const router = useRouter();
	const searchParams = useSearchParams();
	const overviewS1 = searchParams.get("s1")?.trim() || "";
	const overviewS2 = searchParams.get("s2")?.trim() || "";
	const overviewFilter = searchParams.get("filter")?.trim() || "";
	const { setIsCartChanging, isCartChanging, showCartNotification } =
		useAppContext();

	const HOSE_COLUMNS_ORDER_KEY = "hosesAndEquipments_columnsOrder";

	const S1_CODE_TROLL_A = "1391731";
	const S1_CODE_GUDRUN = "1291619";
	const S1_CODE_DRAUPNER = "2090222";
	const S1_CODE_VALEMON = "1291617";
	const S1_CODE_SNORRE_A = "1291622";
	const S1_CODE_GULLFAKS_A = "1291607";
	const S1_CODE_SNORRE_B = "1370349";
	const S1_CODE_GULLFAKS_B = "1291608";
	const S1_CODE_GULLFAKS_C = "1291609";
	const S1_CODE_NORNE_SHIP = "1292731";
	const S1_CODE_1765_OSEBERG_C = "1291630";
	const S1_CODE_1772_OSEBERG_FELTSENTER_ABDH = "1291633";
	const S1_CODE_1219_AASTA_HANSTEEN = "1419515";
	const S1_CODE_1821_NJORD_B = "1722691";
	const S1_CODE_1766_OSEBERG_SOR = "1291631";
	const S1_CODE_1767_OSEBERG_OST = "1291632";
	const S1_CODE_1820_NJORD_A = "1292735";
	const S1_CODE_1776_TROLL_C = "1291629";
	const S1_CODE_1775_TROLL_B = "1294144";
	const S1_CODE_1930_JOHAN_CASTBERG = "1958795";
	const S1_CODE_1755_GRANE = "2070299";
	const S1_CODE_1170_HEIDRUN_A = "1292728";
	const S1_CODE_1149_HEIDRUN_B = "1328371";
	const S1_CODE_1140_SLEIPNER = "1291571";
	const S1_CODE_1901_JOHAN_SVERDRUP = "1405630";
	const S1_CODE_1100_STATFJORD_A = "1953155";
	const S1_CODE_1101_STATFJORD_B = "2077757";
	const S1_CODE_1102_STATFJORD_C = "1937611";
	const S1_CODE_1190_ASGARD_A = "1291618";

	const [isAddingToCart, setIsAddingToCart] = useState(false);
	const [supportOpen, setSupportOpen] = useState(false);
	const [rfqOpen, setRfqOpen] = useState(false);
	const [discardOpen, setDiscardOpen] = useState(false);
	const [printOpen, setPrintOpen] = useState(false);
	const [printTagsOpen, setPrintTagsOpen] = useState(false);
	const [customerNumber, setCustomerNumber] = useState<string>("");
	const [selectedS1Code, setSelectedS1Code] = useState<string | undefined>(
		() => {
			if (typeof window !== "undefined") {
				const fromOverview = new URLSearchParams(window.location.search).get(
					"s1",
				);
				if (fromOverview?.trim()) return fromOverview.trim();
				if (
					profile?.defaultCustomerNumber ===
					SHOW_ONLY_HOSE_MANAGEMENT_CUSTOMER_NUMBER
				) {
					return getEquinorDefaultS1Code();
				}
				const stored = localStorage.getItem("selectedS1Code");
				return stored ?? "";
			}
			return undefined;
		},
	);
	const previousCustomerNumberRef = useRef<string | undefined>(undefined);

	// When customer context changes, reset location: Equinor → punchout/remembered S1
	// (fallback Troll A), others → empty so the trigger shows "Velg S1 anlegg".
	useEffect(() => {
		const currentCustomer = profile?.defaultCustomerNumber;
		if (!currentCustomer) return;

		const previousCustomer = previousCustomerNumberRef.current;
		previousCustomerNumberRef.current = currentCustomer;

		const isEquinor =
			currentCustomer === SHOW_ONLY_HOSE_MANAGEMENT_CUSTOMER_NUMBER;

		if (previousCustomer === undefined) {
			if (overviewS1) {
				setSelectedS1Code(overviewS1);
				persistSelectedS1Code(overviewS1);
				return;
			}
			if (isEquinor) {
				const defaultS1 = getEquinorDefaultS1Code();
				setSelectedS1Code(defaultS1);
				persistSelectedS1Code(defaultS1);
			}
			return;
		}

		if (previousCustomer === currentCustomer) return;

		if (isEquinor) {
			const defaultS1 = getEquinorDefaultS1Code();
			setSelectedS1Code(defaultS1);
			persistSelectedS1Code(defaultS1);
		} else {
			setSelectedS1Code("");
			localStorage.removeItem("selectedS1Code");
		}
	}, [profile?.defaultCustomerNumber, overviewS1]);

	// Keep selector in sync when punchout login stores a new S1.
	useEffect(() => {
		if (
			profile?.defaultCustomerNumber !==
			SHOW_ONLY_HOSE_MANAGEMENT_CUSTOMER_NUMBER
		) {
			return;
		}
		const sync = () => {
			const next = getEquinorDefaultS1Code();
			setSelectedS1Code((prev) => (prev === next ? prev : next));
		};
		window.addEventListener("equinor-s1-changed", sync);
		return () => window.removeEventListener("equinor-s1-changed", sync);
	}, [profile?.defaultCustomerNumber]);

	const effectiveCustomerNumber =
		profile?.defaultCustomerNumber === SHOW_ONLY_HOSE_MANAGEMENT_CUSTOMER_NUMBER
			? profile.defaultCustomerNumber
			: customerNumber;

	const [shouldInitAssets, setShouldInitAssets] = useState(false);

	const {
		assets,
		pagination,
		loading,
		fetchAssets,
		s1Codes,
		s1CodesPagination,
		fetchS1Codes,
	} = useGetAssets(
		effectiveCustomerNumber,
		selectedS1Code,
		profile?.defaultCustomerNumber,
		{
			initAssets: shouldInitAssets,
			initS1Codes: true,
			s2Filter: false,
		},
	);

	const [searchQuery, setSearchQuery] = useState(() => {
		if (typeof window === "undefined") return "";
		return window.localStorage.getItem("searchQuery") ?? "";
	});

	const [selectedRows, setSelectedRows] = useState<string[]>(() => {
		if (typeof window !== "undefined") {
			const saved = localStorage.getItem("selectedHoseRows");
			return saved ? JSON.parse(saved) : [];
		}
		return [];
	});

	const [allAcrossPages, setAllAcrossPages] = useState(false);
	const [deselectedIds, setDeselectedIds] = useState<Set<string>>(new Set());

	const [selectedFilters, setSelectedFilters] = useState<string[]>(() => {
		if (typeof window === "undefined") return [];
		const filter = new URLSearchParams(window.location.search).get("filter");
		const mapped =
			filter === "failed"
				? "rejected"
				: filter === "remarks"
					? "approved"
					: filter === "inspOverdue"
						? "overdue"
						: filter === "replOverdue"
							? "replacementDue"
							: filter === "inspUpcoming"
								? "upcomingInspection"
								: filter === "replUpcoming"
									? "upcomingReplacement"
									: "";
		return mapped ? [mapped] : [];
	});
	const [selectedAgeRanges, setSelectedAgeRanges] = useState<string[]>([]);
	const ITEMS_PER_PAGE_OPTIONS = [10, 25, 50, 100];
	const DEFAULT_ITEMS_PER_PAGE = 25;
	const HOSE_TABLE_PAGE_KEY = "hosesAndEquipments_page";
	const HOSE_TABLE_PAGE_SIZE_KEY = "hosesAndEquipments_pageSize";
	const [itemsPerPage, setItemsPerPage] = useState<number>(() => {
		if (typeof window === "undefined") return DEFAULT_ITEMS_PER_PAGE;
		// Session-only: resets to 25 when the browser tab/session ends.
		// Clear any legacy localStorage value so old choices do not stick.
		window.localStorage.removeItem(HOSE_TABLE_PAGE_SIZE_KEY);
		const stored = Number(
			window.sessionStorage.getItem(HOSE_TABLE_PAGE_SIZE_KEY),
		);
		return ITEMS_PER_PAGE_OPTIONS.includes(stored)
			? stored
			: DEFAULT_ITEMS_PER_PAGE;
	});
	const didInitAssetsRef = useRef(false);
	const currentPageRef = useRef<number>(1);

	const listedAssets = overviewS2
		? assets.filter(
				(asset: { hoseLine?: { s2?: { s2Code?: string } } }) =>
					asset?.hoseLine?.s2?.s2Code === overviewS2,
			)
		: assets;
	const transformedAssets: HoseOrder[] = listedAssets.map((asset: any) => ({
		id: asset?.hoseLine?.hexagonId?.toString?.() || "",
		hexagonId: asset?.hoseLine?.hexagonId?.toString?.() || "",
		orderId: asset?.hoseHeader?.extDocSequenceId ?? "",
		kunde_id: asset?.hoseHeader?.customerNumber ?? "",
		beskrivelse: asset?.hoseLine?.itemDescription ?? "",
		status: asset?.hoseLine?.currentStatus ?? "",
		ecom: asset?.hoseLine?.ecom,
		ecomEligible: asset?.hoseLine?.ecomEligible,
		dato: asset?.hoseHeader?.requestDate ?? "",
		warehouse: asset?.hoseHeader?.department ?? "",
		assetId: asset?.hoseHeader?.assetId?.toString?.() || "",
		s1_anlegg: asset?.hoseLine?.s1?.s1Name ?? "",
		s2_utstyr: asset?.hoseLine?.s2?.s2Name ?? "",
		ordrenr: asset?.hoseHeader?.customerOrderNumber ?? "",
		installasjonsdato: asset?.hoseLine?.installationDate ?? undefined,
		produksjonsdato: asset?.hoseLine?.productionDate ?? undefined,
		pafyllingsdato: asset?.hoseLine?.refillDate ?? undefined,
		neste_inspeksjonsdato: asset?.hoseLine?.nextInspectionDate ?? undefined,
		ferrule1: asset?.hoseData?.ferrule1 ?? undefined,
		ferrule2: asset?.hoseData?.ferrule2 ?? undefined,
		insert1: asset?.hoseData?.insert1 ?? undefined,
		insert2: asset?.hoseData?.insert2 ?? undefined,
	}));

	useEffect(() => {
		if (
			profile?.defaultCustomerNumber &&
			profile.defaultCustomerNumber !==
				SHOW_ONLY_HOSE_MANAGEMENT_CUSTOMER_NUMBER
		) {
			setCustomerNumber(profile.defaultCustomerNumber);
		}
	}, [profile?.defaultCustomerNumber]);

	// Keep a ref to always have the latest transformed assets
	const transformedAssetsRef = useRef(transformedAssets);
	const assetsByHexagonIdRef = useRef(
		new Map<string, Pick<HoseOrder, "ecom" | "ecomEligible">>(),
	);
	useEffect(() => {
		transformedAssetsRef.current = transformedAssets;
		for (const asset of transformedAssets) {
			if (!asset?.hexagonId) continue;
			assetsByHexagonIdRef.current.set(asset.hexagonId, {
				ecom: asset.ecom,
				ecomEligible: asset.ecomEligible,
			});
		}
	}, [transformedAssets]);

	const isRowSelected = (hexagonId: string) => {
		if (allAcrossPages) return !deselectedIds.has(hexagonId);
		return selectedRows.includes(hexagonId);
	};

	const isEcomBlocked = (row: Pick<HoseOrder, "ecom" | "ecomEligible">) =>
		isDirectPurchaseBlocked(row);

	const selectedCount = allAcrossPages
		? Math.max(0, (pagination?.totalItems ?? 0) - deselectedIds.size)
		: selectedRows.length;

	const selectedAssetMeta = useMemo(() => {
		if (allAcrossPages) {
			const known: Array<
				Pick<HoseOrder, "hexagonId" | "ecom" | "ecomEligible" | "beskrivelse">
			> = [];
			for (const asset of transformedAssets) {
				if (!deselectedIds.has(asset.hexagonId)) {
					known.push({
						hexagonId: asset.hexagonId,
						ecom: asset.ecom,
						ecomEligible: asset.ecomEligible,
						beskrivelse: asset.beskrivelse,
					});
				}
			}
			for (const [hexagonId, meta] of assetsByHexagonIdRef.current) {
				if (deselectedIds.has(hexagonId)) continue;
				if (known.some((a) => a.hexagonId === hexagonId)) continue;
				known.push({
					hexagonId,
					ecom: meta.ecom,
					ecomEligible: meta.ecomEligible,
					beskrivelse: "",
				});
			}
			return known;
		}

		return selectedRows.map((hexagonId) => {
			const fromPage = transformedAssets.find((a) => a.hexagonId === hexagonId);
			const fromCache = assetsByHexagonIdRef.current.get(hexagonId);
			return {
				hexagonId,
				ecom: fromPage?.ecom ?? fromCache?.ecom,
				ecomEligible: fromPage?.ecomEligible ?? fromCache?.ecomEligible,
				beskrivelse: fromPage?.beskrivelse ?? "",
			};
		});
	}, [
		allAcrossPages,
		deselectedIds,
		selectedRows,
		transformedAssets,
	]);

	const selectedBuyableAssets = useMemo(
		() => selectedAssetMeta.filter((a) => !isEcomBlocked(a)),
		[selectedAssetMeta],
	);
	const selectedRequestAssets = useMemo(
		() => selectedAssetMeta.filter((a) => isEcomBlocked(a)),
		[selectedAssetMeta],
	);

	const selectedBuyableCount = selectedBuyableAssets.length;
	const selectedRequestCount = selectedRequestAssets.length;

	const selectedBuyableIds = selectedBuyableAssets.map((a) => a.hexagonId);
	const selectedRequestIds = selectedRequestAssets.map((a) => a.hexagonId);

	const allSelectedOnPage = useMemo(() => {
		if (!transformedAssets.length) return false;
		if (allAcrossPages) {
			return transformedAssets.every((a) => !deselectedIds.has(a.hexagonId));
		}
		const set = new Set(selectedRows);
		return transformedAssets.every((a) => set.has(a.hexagonId));
	}, [transformedAssets, selectedRows, allAcrossPages, deselectedIds]);

	const someSelectedOnPage = useMemo(() => {
		if (!transformedAssets.length) return false;
		if (allAcrossPages) {
			const selectedOnPageCount = transformedAssets.filter(
				(a) => !deselectedIds.has(a.hexagonId),
			).length;
			return (
				selectedOnPageCount > 0 &&
				selectedOnPageCount < transformedAssets.length
			);
		}
		const set = new Set(selectedRows);
		const selectedOnPageCount = transformedAssets.filter((a) =>
			set.has(a.hexagonId),
		).length;
		return (
			selectedOnPageCount > 0 && selectedOnPageCount < transformedAssets.length
		);
	}, [transformedAssets, selectedRows, allAcrossPages, deselectedIds]);

	const allSelectedGlobally = allAcrossPages && selectedCount > 0;

	const handleSelectRow = (key: string, checked: boolean | "indeterminate") => {
		const on = checked === true;
		if (allAcrossPages) {
			setDeselectedIds((prev) => {
				const next = new Set(prev);
				if (on) next.delete(key);
				else next.add(key);
				return next;
			});
			return;
		}

		setSelectedRows((prev) => {
			const next = on
				? prev.includes(key)
					? prev
					: [...prev, key]
				: prev.filter((id) => id !== key);
			localStorage.setItem("selectedHoseRows", JSON.stringify(next));
			return next;
		});
	};

	const handleBulkSelect = useCallback(
		(ids: string[], checked: boolean) => {
			if (allAcrossPages) {
				setDeselectedIds((prev) => {
					const next = new Set(prev);
					for (const id of ids) {
						if (checked) next.delete(id);
						else next.add(id);
					}
					return next;
				});
				return;
			}

			setSelectedRows((prev) => {
				const next = checked
					? Array.from(new Set([...prev, ...ids]))
					: prev.filter((id) => !ids.includes(id));
				localStorage.setItem("selectedHoseRows", JSON.stringify(next));
				return next;
			});
		},
		[allAcrossPages],
	);

	const handleSelectAllOnPage = useCallback(() => {
		const ids = transformedAssets.map((a) => a.hexagonId);

		if (ids.length === 0) {
			return;
		}

		// Calculate current selection state directly to avoid stale closure
		let currentlyAllSelected: boolean;
		if (allAcrossPages) {
			currentlyAllSelected = ids.every((id) => !deselectedIds.has(id));
		} else {
			const set = new Set(selectedRows);
			currentlyAllSelected = ids.every((id) => set.has(id));
		}

		const shouldSelect = !currentlyAllSelected;
		handleBulkSelect(ids, shouldSelect);
	}, [
		transformedAssets,
		allAcrossPages,
		deselectedIds,
		selectedRows,
		handleBulkSelect,
	]);

	const handleSelectAllGlobally = (on: boolean) => {
		if (on) {
			setAllAcrossPages(true);
			setDeselectedIds(new Set());
			setSelectedRows([]);
			localStorage.setItem("selectedHoseRows", JSON.stringify([]));
		} else {
			setAllAcrossPages(false);
			setDeselectedIds(new Set());
			setSelectedRows([]);
			localStorage.setItem("selectedHoseRows", JSON.stringify([]));
		}
	};

	const handleRemoveSelectedId = (id: string) => {
		if (allAcrossPages) {
			setDeselectedIds((prev) => {
				const next = new Set(prev);
				next.add(id);
				return next;
			});
			return;
		}
		setSelectedRows((prev) => {
			const next = prev.filter((x) => x !== id);
			localStorage.setItem("selectedHoseRows", JSON.stringify(next));
			return next;
		});
	};

	const clearSelection = useCallback(() => {
		setSelectedRows([]);
		setAllAcrossPages(false);
		setDeselectedIds(new Set());
		assetsByHexagonIdRef.current = new Map();
		if (typeof window !== "undefined") {
			window.localStorage.removeItem("selectedHoseRows");
		}
	}, []);

	const selectionCustomerRef = useRef<string | undefined>(undefined);

	// Drop hose selection when the trading account changes so client X
	// selections cannot be added to client Y's cart.
	useEffect(() => {
		const currentCustomer = profile?.defaultCustomerNumber;
		if (!currentCustomer) return;

		const previousCustomer = selectionCustomerRef.current;
		selectionCustomerRef.current = currentCustomer;

		if (previousCustomer === undefined || previousCustomer === currentCustomer) {
			return;
		}

		clearSelection();
	}, [profile?.defaultCustomerNumber, clearSelection]);

	// Drop selection when leaving Hose Management so it cannot follow elsewhere.
	useEffect(() => {
		return () => {
			if (typeof window !== "undefined") {
				window.localStorage.removeItem("selectedHoseRows");
			}
		};
	}, []);

	const selectSingleRow = (hexagonId: string) => {
		setAllAcrossPages(false);
		setDeselectedIds(new Set());
		setSelectedRows([hexagonId]);
		localStorage.setItem("selectedHoseRows", JSON.stringify([hexagonId]));
	};

	const handleAddSingleToCart = async (order: HoseOrder) => {
		if (isEcomBlocked(order)) return;
		setIsAddingToCart(true);
		try {
			await postCartKit([
				{
					hexagonId: Number(order.hexagonId),
					quantity: 1,
					warehouseNumber: profile?.defaultWarehouseNumber,
					companyNumber: profile?.defaultCompanyNumber,
				},
			]);
			setIsCartChanging(!isCartChanging);
			showCartNotification({
				itemName: order.hexagonId,
				itemNumber: order.hexagonId,
				quantity: 1,
			});
		} catch {
			toast.error("Kunne ikke legge til element i handlekurven");
		} finally {
			setIsAddingToCart(false);
		}
	};

	const handleBulkAction = async (action: string): Promise<void> => {
		if (action === "cart") {
			if (selectedBuyableCount === 0) {
				toast.error(t("selection.nonePurchasable"));
				return;
			}

			const handleAddToCart = async () => {
				setIsAddingToCart(true);
				try {
					const available = selectedBuyableAssets;
					await postCartKit(
						available.map((asset) => ({
							hexagonId: Number(asset.hexagonId),
							quantity: 1,
							warehouseNumber: profile?.defaultWarehouseNumber,
							companyNumber: profile?.defaultCompanyNumber,
						})),
					);
					setIsCartChanging(!isCartChanging);
					showCartNotification({
						itemName:
							available.length === 1
								? available[0].beskrivelse || available[0].hexagonId
								: `${available.length} varer`,
						itemNumber: available.length === 1 ? available[0].hexagonId : "",
						quantity: available.length,
					});
					const addedIds = new Set(available.map((asset) => asset.hexagonId));
					if (allAcrossPages) {
						setDeselectedIds((prev) => {
							const next = new Set(prev);
							addedIds.forEach((id) => next.add(id));
							return next;
						});
					} else {
						setSelectedRows((prev) => {
							const next = prev.filter((id) => !addedIds.has(id));
							localStorage.setItem("selectedHoseRows", JSON.stringify(next));
							return next;
						});
					}
				} catch {
					toast.error("Kunne ikke legge til elementer i handlekurven");
				} finally {
					setIsAddingToCart(false);
				}
			};
			void handleAddToCart();
		}
	};

	const getActiveFilters = (opts?: {
		selectedFilters?: string[];
		selectedAgeRanges?: string[];
	}) => {
		const filters: Record<string, any> = {};
		const f = opts?.selectedFilters ?? selectedFilters;
		const ages = opts?.selectedAgeRanges ?? selectedAgeRanges;

		if (ages.length > 0) filters.ageSize = ages.join(",");
		if (f.includes("approved")) filters.approved = "true";
		if (f.includes("overdue")) filters.overdue = "true";
		if (f.includes("replacementDue")) filters.replacementDue = "true";
		if (f.includes("spareSet")) filters.spareSet = "true";
		if (f.includes("rejected")) filters.rejected = "true";
		if (f.includes("upcomingInspection")) filters.upcomingInspection = "true";
		if (f.includes("upcomingReplacement"))
			filters.upcomingReplacement = "true";

		return filters;
	};

	const handlePageChange = (page: number) => {
		currentPageRef.current = page;
		const filters: FilterOptions = {
			page,
			pageSize: itemsPerPage,
			...getActiveFilters(),
			...(searchQuery ? { search: searchQuery } : {}),
		};
		fetchAssets(filters);
		if (typeof window !== "undefined") {
			window.localStorage.setItem(HOSE_TABLE_PAGE_KEY, String(page));
		}
		window.scrollTo({ top: 0, behavior: "smooth" });
	};

	const handleItemsPerPageChange = (size: number) => {
		setItemsPerPage(size);
		currentPageRef.current = 1;
		if (typeof window !== "undefined") {
			window.sessionStorage.setItem(HOSE_TABLE_PAGE_SIZE_KEY, String(size));
			window.localStorage.setItem(HOSE_TABLE_PAGE_KEY, "1");
		}
		fetchAssets({
			page: 1,
			pageSize: size,
			...getActiveFilters(),
			...(searchQuery ? { search: searchQuery } : {}),
		});
	};

	const handleHoseClick = (hoseId: string) => {
		if (typeof window !== "undefined") {
			const pageToPersist = currentPageRef.current || pagination.currentPage;
			window.localStorage.setItem(HOSE_TABLE_PAGE_KEY, String(pageToPersist));
		}
		goToHose?.(hoseId);
	};

	useEffect(() => {
		if (didInitAssetsRef.current) return;
		if (!effectiveCustomerNumber) return;
		if (typeof window === "undefined") return;

		didInitAssetsRef.current = true;
		const storedPage = window.localStorage.getItem(HOSE_TABLE_PAGE_KEY);
		const page = Number(storedPage);
		const nextPage = Number.isFinite(page) && page > 0 ? page : 1;
		currentPageRef.current = nextPage;
		fetchAssets({
			page: nextPage,
			pageSize: itemsPerPage,
			...getActiveFilters(),
			...(searchQuery ? { search: searchQuery } : {}),
		});
		setShouldInitAssets(true);
	}, [effectiveCustomerNumber]);

	useEffect(() => {
		if (typeof window === "undefined") return;
		const storedPage = window.localStorage.getItem(HOSE_TABLE_PAGE_KEY);
		if (!storedPage) return;
		const page = Number(storedPage);
		if (!Number.isFinite(page) || page <= 0) return;
		if (page === pagination.currentPage) return;

		const filters: FilterOptions = {
			page,
			pageSize: itemsPerPage,
			...getActiveFilters(),
			...(searchQuery ? { search: searchQuery } : {}),
		};
		fetchAssets(filters);
	}, []);

	// Equinor's hose-management catalog hides the `customerId` column from
	// both the table and the column picker — per product request the customer
	// id isn't meaningful to their operators. Non-Equinor customers keep it.
	const isEquinorHoseManagement =
		profile?.defaultCustomerNumber === SHOW_ONLY_HOSE_MANAGEMENT_CUSTOMER_NUMBER;

	const columnOptions = isEquinorHoseManagement
		? [
				"id",
				"description",
				"s1Location",
				"s2Equipment",
				"orderNumber",
				"actions",
				"installationDate",
				"productionDate",
				"fillingDate",
				"nextInspectionDate",
			]
		: [
				"id",
				"customerId",
				"description",
				"s1Location",
				"s2Equipment",
				"orderNumber",
				"actions",
				"installationDate",
				"productionDate",
				"fillingDate",
				"nextInspectionDate",
			];

	const [selectedColumns, setSelectedColumns] = useState<string[]>([
		"id",
		"customerId",
		"description",
		"s1Location",
		"s2Equipment",
		"orderNumber",
		"actions",
	]);

	// Derived views that strip `customerId` for Equinor HM regardless of the
	// stored state / localStorage-persisted order (handles both first-mount
	// with profile still loading, and users who had customerId in a saved
	// order before switching customer).
	const hideCustomerId = (columns: string[]) =>
		isEquinorHoseManagement
			? columns.filter((k) => k !== "customerId")
			: columns;

	const visibleSelectedColumns = useMemo(
		() => hideCustomerId(selectedColumns),
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[selectedColumns, isEquinorHoseManagement],
	);

	const [columnOrder, setColumnOrder] = useState<string[]>(() => {
		if (typeof window === "undefined") return [...columnOptions];
		try {
			const raw = window.localStorage.getItem(HOSE_COLUMNS_ORDER_KEY);
			if (!raw) return [...columnOptions];
			const parsed = JSON.parse(raw) as unknown;
			if (!Array.isArray(parsed)) return [...columnOptions];
			const next = parsed.filter((x): x is string => typeof x === "string");
			const allowed = new Set(columnOptions);
			const cleaned = next.filter((k) => allowed.has(k));
			for (const k of columnOptions) {
				if (!cleaned.includes(k)) cleaned.push(k);
			}
			return cleaned;
		} catch {
			return [...columnOptions];
		}
	});

	// columnOrder is persisted in localStorage — a saved order from a prior
	// customer switch may still contain "customerId". Filter at read time.
	const visibleColumnOrder = useMemo(
		() => hideCustomerId(columnOrder),
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[columnOrder, isEquinorHoseManagement],
	);

	const allColumns: Record<string, Column<HoseOrder>> = {
		id: {
			key: "id",
			header: t("columns.id"),
			cell: (o) => <span>{o.id}</span>,
			sortable: true,
		},
		customerId: {
			key: "kunde_id",
			header: t("columns.customerId"),
			cell: (o) => <span>{o.kunde_id}</span>,
			sortable: true,
		},
		description: {
			key: "beskrivelse",
			header: t("columns.description"),
			cell: (o) => {
				const rows: Array<{ label: string; value: string }> = [
					{ label: t("tooltip.hose"), value: o.beskrivelse },
					{ label: t("tooltip.ferrule1"), value: o.ferrule1 ?? "" },
					{ label: t("tooltip.ferrule2"), value: o.ferrule2 ?? "" },
					{ label: t("tooltip.insert1"), value: o.insert1 ?? "" },
					{ label: t("tooltip.insert2"), value: o.insert2 ?? "" },
				].filter((r) => r.value);

				return (
					<TooltipProvider>
						<Tooltip>
							<TooltipTrigger asChild>
								<button
									type="button"
									className="w-full cursor-pointer text-left text-[#003D1A] underline-offset-2 decoration-[#003D1A] hover:underline focus-visible:underline"
									onClick={(e) => {
										e.stopPropagation();
										handleHoseClick(o.hexagonId);
									}}>
									{o.beskrivelse}
								</button>
							</TooltipTrigger>
							<TooltipContent
								side="top"
								align="start"
								sideOffset={8}
								className="w-auto max-w-md rounded-md border-none bg-[#1A211C] p-4 text-white shadow-lg">
								<div className="mb-2 text-sm font-semibold">
									{t("tooltip.id")}: {o.id}
								</div>
								{rows.length > 0 && (
									<ul className="list-disc space-y-1 pl-5 text-sm">
										{rows.map((r) => (
											<li key={r.label}>
												{r.label}: {r.value}
											</li>
										))}
									</ul>
								)}
							</TooltipContent>
						</Tooltip>
					</TooltipProvider>
				);
			},
			sortable: true,
		},
		s1Location: {
			key: "s1_anlegg",
			header: t("columns.s1Location"),
			cell: (o) => <span>{o.s1_anlegg}</span>,
			sortable: true,
		},
		s2Equipment: {
			key: "s2_utstyr",
			header: t("columns.s2Equipment"),
			cell: (o) => <span>{o.s2_utstyr}</span>,
			sortable: true,
		},
		orderNumber: {
			key: "ordrenr",
			header: t("columns.orderNumber"),
			cell: (o) => <span>{o.ordrenr}</span>,
			sortable: true,
		},
		installationDate: {
			key: "installasjonsdato",
			header: t("columns.installationDate"),
			cell: (o) => <span>{o.installasjonsdato ?? "-"}</span>,
			sortable: true,
		},
		productionDate: {
			key: "produksjonsdato",
			header: t("columns.productionDate"),
			cell: (o) => <span>{o.produksjonsdato ?? "-"}</span>,
			sortable: true,
		},
		fillingDate: {
			key: "pafyllingsdato",
			header: t("columns.fillingDate"),
			cell: (o) => <span>{o.pafyllingsdato ?? "-"}</span>,
			sortable: true,
		},
		nextInspectionDate: {
			key: "neste_inspeksjonsdato",
			header: t("columns.nextInspectionDate"),
			cell: (o) => <span>{o.neste_inspeksjonsdato ?? "-"}</span>,
			sortable: true,
		},
		actions: {
			key: "handling",
			header: () => {
				const checked: boolean | "indeterminate" = allSelectedOnPage
					? true
					: someSelectedOnPage
						? "indeterminate"
						: false;
				return (
					<Checkbox
						onClick={(e) => e.stopPropagation()}
						disabled={transformedAssets.length === 0}
						checked={checked}
						aria-label={tHoseActions("selectAllOnPage")}
						onCheckedChange={() => {
							handleSelectAllOnPage();
						}}
					/>
				);
			},
			cell: (order: HoseOrder) => (
				<Checkbox
					onClick={(e) => e.stopPropagation()}
					checked={isRowSelected(order.hexagonId)}
					onCheckedChange={(val) => {
						handleSelectRow(order.hexagonId, val);
					}}
				/>
			),
		},
		rowActions: {
			key: "action",
			header: t("columns.handlinger"),
			// header: () => (
			// 	<HoseActionsDropdown
			// 		selectedCount={selectedCount}
			// 		isAddingToCart={isAddingToCart}
			// 		onAddToCart={async () => {
			// 			setCartModalOpen(true);
			// 			await handleBulkAction("cart");
			// 			localStorage.setItem("selectedHoseRows", JSON.stringify([]));
			// 		}}
			// 		onContactSupport={() => {
			// 			if (selectedCount === 0) {
			// 				toast.error(t("errors.selectItemsFirst"));
			// 				return;
			// 			}
			// 			setSupportOpen(true);
			// 		}}
			// 		onReportReplacement={() => {
			// 			if (selectedCount === 0) return;
			// 			setRfqOpen(true);
			// 		}}
			// 		onDiscardEquipment={() => {
			// 			if (selectedCount === 0) return;
			// 			setDiscardOpen(true);
			// 		}}
			// 		onPrintCertificate={() => handleBulkAction("print-cert")}
			// 		onPrintTags={() => {
			// 			if (selectedCount === 0) return;
			// 			setPrintTagsOpen(true);
			// 		}}
			// 		onPrintTestCertificates={() => {
			// 			if (selectedCount === 0) return;
			// 			setPrintOpen(true);
			// 		}}
			// 		onExport={() => handleBulkAction("export")}
			// 		onSelectAll={() => handleSelectAllGlobally(!allAcrossPages)}
			// 		onSelectAllOnPage={handleSelectAllOnPage}
			// 		allSelected={allSelectedGlobally}
			// 		allSelectedOnPage={allSelectedOnPage}
			// 	/>
			// ),
			cell: (order: HoseOrder) => (
				<div
					className="flex items-center justify-center gap-2"
					onClick={(e) => e.stopPropagation()}>
					{isEcomBlocked(order) ? (
						<TooltipProvider>
							<Tooltip>
								<TooltipTrigger asChild>
									{/* 4699: a greyed-out cart still read as "buy". Hoses that
										can't be bought get an RFQ action instead of a cart. */}
									<Button
										variant="ghost"
										size="icon"
										aria-label={`${t("selection.singleBlockedTitle")} ${tHoseActions("sendRfq")}`}
										className="h-10 w-10 rounded-full text-[#0F1912] hover:bg-[#E5E7E6] focus-visible:ring-4 focus-visible:ring-[#C1C4C2] focus-visible:outline-hidden"
										onClick={() => {
											selectSingleRow(order.hexagonId);
											setRfqOpen(true);
										}}>
										<Mail className="h-5 w-5 text-[#5A615D]" />
									</Button>
								</TooltipTrigger>
								<TooltipContent
									side="top"
									align="end"
									sideOffset={8}
									className="max-w-[280px] rounded-md border-none bg-[#1A211C] p-4 text-left text-white shadow-lg">
									<p className="mb-2 text-sm font-semibold">
										{t("selection.singleBlockedTitle")}
									</p>
									<p className="text-sm leading-5 font-normal">
										{t("selection.singleBlockedBody")}
									</p>
									<p className="mt-2 text-sm font-semibold">
										{tHoseActions("sendRfq")}
									</p>
								</TooltipContent>
							</Tooltip>
						</TooltipProvider>
					) : (
						<Button
							variant="ghost"
							size="icon"
							disabled={isAddingToCart}
							aria-label={tHoseActions("addToCart")}
							className="h-10 w-10 rounded-full text-[#0F1912] hover:bg-[#E5E7E6] focus-visible:ring-4 focus-visible:ring-[#C1C4C2] focus-visible:outline-hidden"
							onClick={() => void handleAddSingleToCart(order)}>
							<ShoppingCart className="h-5 w-5 text-[#0F1912]" />
						</Button>
					)}

					{/* <DropdownMenu>
						<DropdownMenuTrigger asChild>
							<Button
								variant="ghost"
								size="icon"
								className="h-10 w-10 rounded-full text-[#0F1912] hover:bg-[#E5E7E6] focus-visible:ring-4 focus-visible:ring-[#C1C4C2] focus-visible:outline-hidden">
								<MoreHorizontal className="h-5 w-5" />
							</Button>
						</DropdownMenuTrigger>
						<DropdownMenuContent
							align="end"
							className="w-[300px]">
							<DropdownMenuItem
								disabled={isEcomBlocked(order) || isAddingToCart}
								className="flex items-center gap-3"
								onClick={() => void handleAddSingleToCart(order)}>
								<ShoppingCart className="h-4 w-4 text-[#005522]" />
								<span>Legg til handlekurv</span>
							</DropdownMenuItem>
							<DropdownMenuItem
								className="flex items-center gap-3"
								onClick={() => {
									selectSingleRow(order.hexagonId);
									setSupportOpen(true);
								}}>
								<Mail className="h-4 w-4 text-[#005522]" />
								<span>Kontakt TESS support</span>
							</DropdownMenuItem>
							<DropdownMenuItem
								className="flex items-center gap-3"
								onClick={() => {
									selectSingleRow(order.hexagonId);
									setRfqOpen(true);
								}}>
								<Mail className="h-4 w-4 text-[#005522]" />
								<span>Send forespørsel om tilbud (RFQ)</span>
							</DropdownMenuItem>
						</DropdownMenuContent>
					</DropdownMenu> */}
				</div>
			),
		},
	};

	const activeColumns = useMemo(() => {
		const selectedSet = new Set(visibleSelectedColumns);
		const cols: Column<HoseOrder>[] = [];

		if (selectedSet.has("actions")) {
			cols.push(allColumns["actions"]);
		}

		for (const key of visibleColumnOrder) {
			if (key === "actions") continue;
			if (!selectedSet.has(key)) continue;
			const col = allColumns[key];
			if (!col) continue;
			cols.push(col);
		}

		cols.push(allColumns["rowActions"]);
		return cols;
	}, [
		visibleSelectedColumns,
		visibleColumnOrder,
		transformedAssets,
		allSelectedOnPage,
		someSelectedOnPage,
		handleSelectAllOnPage,
		selectedRows,
		allAcrossPages,
		deselectedIds,
		selectedCount,
	]);

	const handleColumnChange = (value: string): void => {
		setSelectedColumns((prev) =>
			prev.includes(value)
				? prev.filter((col) => col !== value)
				: [...prev, value],
		);
	};

	const handleReorderColumns = (nextOrder: string[]) => {
		setColumnOrder(nextOrder);
		if (typeof window === "undefined") return;
		window.localStorage.setItem(
			HOSE_COLUMNS_ORDER_KEY,
			JSON.stringify(nextOrder),
		);
	};

	const columnLabels = useMemo<Record<string, string>>(
		() => ({
			id: t("columns.id"),
			customerId: t("columns.customerId"),
			description: t("columns.description"),
			s1Location: t("columns.s1Location"),
			s2Equipment: t("columns.s2Equipment"),
			orderNumber: t("columns.orderNumber"),
			actions: t("columns.handlinger"),
			installationDate: t("columns.installationDate"),
			productionDate: t("columns.productionDate"),
			fillingDate: t("columns.fillingDate"),
			nextInspectionDate: t("columns.nextInspectionDate"),
		}),
		[t],
	);

	const handleFilterChange = async (
		value: string,
		checked?: boolean,
	): Promise<void> => {
		setSelectedFilters((prev) => {
			const next =
				checked === undefined
					? prev.includes(value)
						? prev.filter((v) => v !== value)
						: [...prev, value]
					: checked
						? [...new Set([...prev, value])]
						: prev.filter((v) => v !== value);

			fetchAssets({
				page: 1,
				pageSize: pagination.pageSize,
				...getActiveFilters({ selectedFilters: next }),
				...(searchQuery ? { search: searchQuery } : {}),
			});
			return next;
		});
	};

	const handleAgeRangeChange = async (value: string) => {
		const newRanges = selectedAgeRanges.includes(value)
			? selectedAgeRanges.filter((r) => r !== value)
			: [...selectedAgeRanges, value];
		setSelectedAgeRanges(newRanges);
		await fetchAssets({
			page: 1,
			pageSize: pagination.pageSize,
			...getActiveFilters({ selectedAgeRanges: newRanges }),
			...(searchQuery ? { search: searchQuery } : {}),
		});
	};

	const clearOverviewParams = () => {
		if (!overviewS1 && !overviewS2 && !overviewFilter) return;
		const next = new URLSearchParams(searchParams.toString());
		next.delete("s1");
		next.delete("s2");
		next.delete("filter");
		router.replace(`/profile?${next.toString()}`, { scroll: false });
	};

	const handleClearAllFilters = async () => {
		setSelectedFilters([]);
		setSelectedAgeRanges([]);
		clearOverviewParams();
		await fetchAssets({
			page: 1,
			pageSize: pagination.pageSize,
			...getActiveFilters({ selectedFilters: [], selectedAgeRanges: [] }),
			...(searchQuery ? { search: searchQuery } : {}),
		});
	};

	const tFilters = useTranslations("HoseFiltersDropdown");
	const hasActiveTableFilters =
		selectedFilters.length > 0 ||
		selectedAgeRanges.length > 0 ||
		!!overviewS2 ||
		overviewFilter === "ptOverdue" ||
		overviewFilter === "pt3" ||
		overviewFilter === "pt6";

	const filteredS1Codes =
		profile?.defaultCustomerNumber === SHOW_ONLY_HOSE_MANAGEMENT_CUSTOMER_NUMBER
			? (s1Codes || [])
					.filter((s1) => s1.S1Code && s1.S1Name)
					.filter(
						(s1) =>
							s1.S1Code === S1_CODE_TROLL_A ||
							s1.S1Code === S1_CODE_GUDRUN ||
							s1.S1Code === S1_CODE_DRAUPNER ||
							s1.S1Code === S1_CODE_VALEMON ||
							s1.S1Code === S1_CODE_SNORRE_A ||
							s1.S1Code === S1_CODE_GULLFAKS_A ||
							s1.S1Code === S1_CODE_SNORRE_B ||
							s1.S1Code === S1_CODE_GULLFAKS_B ||
							s1.S1Code === S1_CODE_GULLFAKS_C ||
							s1.S1Code === S1_CODE_NORNE_SHIP ||
							s1.S1Code === S1_CODE_1765_OSEBERG_C ||
							s1.S1Code === S1_CODE_1772_OSEBERG_FELTSENTER_ABDH ||
							s1.S1Code === S1_CODE_1219_AASTA_HANSTEEN ||
							s1.S1Code === S1_CODE_1821_NJORD_B ||
							s1.S1Code === S1_CODE_1766_OSEBERG_SOR ||
							s1.S1Code === S1_CODE_1767_OSEBERG_OST ||
							s1.S1Code === S1_CODE_1820_NJORD_A ||
							s1.S1Code === S1_CODE_1776_TROLL_C ||
							s1.S1Code === S1_CODE_1775_TROLL_B ||
							s1.S1Code === S1_CODE_1930_JOHAN_CASTBERG ||
							s1.S1Code === S1_CODE_1755_GRANE ||
							s1.S1Code === S1_CODE_1170_HEIDRUN_A ||
							s1.S1Code === S1_CODE_1149_HEIDRUN_B ||
							s1.S1Code === S1_CODE_1140_SLEIPNER ||
							s1.S1Code === S1_CODE_1901_JOHAN_SVERDRUP ||
							s1.S1Code === S1_CODE_1100_STATFJORD_A ||
							s1.S1Code === S1_CODE_1101_STATFJORD_B ||
							s1.S1Code === S1_CODE_1102_STATFJORD_C ||
							s1.S1Code === S1_CODE_1190_ASGARD_A,
					)
					.sort((a, b) => {
						const plantA = /^\s*(\d+)/.exec(a.S1Name)?.[1];
						const plantB = /^\s*(\d+)/.exec(b.S1Name)?.[1];
						if (plantA && plantB) return Number(plantA) - Number(plantB);
						if (plantA) return -1;
						if (plantB) return 1;
						return a.S1Name.localeCompare(b.S1Name, "no");
					})
			: (s1Codes || []).filter((s1) => s1.S1Code && s1.S1Name);

	const selectedS1Name = filteredS1Codes.find(
		(s1) => s1.S1Code === selectedS1Code,
	)?.S1Name;
	const hasValidS1Selection = !!selectedS1Code && !!selectedS1Name;

	// Drop stale S1 values that are not in the current customer's list.
	// For Equinor, try to resolve punchout plant name → code via the loaded list.
	useEffect(() => {
		if (!selectedS1Code || filteredS1Codes.length === 0) return;
		if (selectedS1Name) return;

		const isEquinorCustomer =
			profile?.defaultCustomerNumber ===
			SHOW_ONLY_HOSE_MANAGEMENT_CUSTOMER_NUMBER;
		if (isEquinorCustomer) {
			const matched =
				matchS1FromList(selectedS1Code, filteredS1Codes) ??
				matchS1FromList(getEquinorDefaultS1Code(), filteredS1Codes) ??
				EQUINOR_S1_CODES.TROLL_A;
			setSelectedS1Code(matched);
			persistSelectedS1Code(matched);
			return;
		}
		setSelectedS1Code("");
		localStorage.removeItem("selectedS1Code");
	}, [
		selectedS1Code,
		selectedS1Name,
		filteredS1Codes,
		profile?.defaultCustomerNumber,
	]);

	return (
		<>
			<EquinorSupportDialog
				open={supportOpen}
				onOpenChange={setSupportOpen}
				profile={profile}
				selectedIds={
					selectedRequestIds.length > 0 ? selectedRequestIds : selectedRows
				}
				onRemoveId={handleRemoveSelectedId}
			/>

			<RFQRequestDialog
				open={rfqOpen}
				onOpenChange={setRfqOpen}
				profile={profile}
				selectedIds={
					selectedRequestIds.length > 0 ? selectedRequestIds : selectedRows
				}
				onRemoveId={handleRemoveSelectedId}
			/>

			<DiscardEquipmentDialog
				open={discardOpen}
				onOpenChange={setDiscardOpen}
				selectedIds={
					allAcrossPages
						? transformedAssets
								.filter((a) => !deselectedIds.has(a.hexagonId))
								.map((a) => a.hexagonId)
						: selectedRows
				}
				onRemoveId={handleRemoveSelectedId}
				onSubmit={async () => {
					toast.success(t("success.equipmentDiscarded"));
				}}
			/>

			<PrintTagsDialog
				open={printTagsOpen}
				onOpenChange={setPrintTagsOpen}
				selectedIds={
					allAcrossPages
						? transformedAssets
								.filter((a) => !deselectedIds.has(a.hexagonId))
								.map((a) => a.hexagonId)
						: selectedRows
				}
				onRemoveId={handleRemoveSelectedId}
				previewUrl="/images/presentation.png"
			/>

			<PrintCertificatesDialog
				open={printOpen}
				onOpenChange={setPrintOpen}
				selectedIds={
					allAcrossPages
						? transformedAssets
								.filter((a) => !deselectedIds.has(a.hexagonId))
								.map((a) => a.hexagonId)
						: selectedRows
				}
				onRemoveId={handleRemoveSelectedId}
				pdfUrl="https://www.orimi.com/pdf-test.pdf"
			/>

			<div className="space-y-6">
				<div className="flex items-baseline space-x-4">
					<div className="flex items-center">
						<h1 className="text-2xl font-semibold">{t("title")}</h1>
					</div>

					<div className="flex items-center gap-3">
						<p className="shrink-0 text-base font-normal text-[#5A615D]">
							{t("location")}:
						</p>
						<Select
							value={hasValidS1Selection ? selectedS1Code : undefined}
							onValueChange={(value) => {
								if (!value) return;
								setSelectedS1Code(value);
								persistSelectedS1Code(value);
							}}>
							<SelectTrigger className="h-9 w-[260px] border-[#C1C4C2] bg-white text-sm font-medium text-[#0F1912]">
								<div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden">
									<MapPin className="h-4 w-4 shrink-0 text-[#0F1912]" />
									<SelectValue
										className="truncate"
										placeholder={t("selectS1Location")}
									/>
								</div>
							</SelectTrigger>
							<SelectContent
								className="max-h-[300px] overflow-y-auto"
								onScroll={(e) => {
									const target = e.target as HTMLDivElement;
									if (
										target.scrollTop + target.clientHeight >=
											target.scrollHeight - 20 &&
										!loading &&
										s1CodesPagination.currentPage <
											s1CodesPagination.totalPages
									) {
										fetchS1Codes(
											s1CodesPagination.currentPage + 1,
											s1CodesPagination.pageSize,
											false,
										);
									}
								}}>
								{filteredS1Codes.map((s1) => (
									<SelectItem
										key={s1.S1Code}
										value={s1.S1Code}>
										{s1.S1Name}
									</SelectItem>
								))}
								{loading && s1CodesPagination.currentPage > 1 && (
									<div className="py-2 text-center text-sm text-gray-500">
										{t("loadingMore")}
									</div>
								)}
							</SelectContent>
						</Select>
					</div>
				</div>

				<div className="min-w-0 overflow-hidden rounded-lg border border-[#C1C4C2] bg-white">
					<div className="flex items-start justify-between space-y-4 p-4">
						<HoseSearchBar
							value={searchQuery}
							onChange={setSearchQuery}
							onSearch={() => {
								fetchAssets({
									page: 1,
									pageSize: itemsPerPage,
									search: searchQuery,
									...getActiveFilters(),
								});
								localStorage.setItem("searchQuery", searchQuery);
							}}
							onClear={() => {
								setSearchQuery("");
								setSelectedRows([]);
								setAllAcrossPages(false);
								setDeselectedIds(new Set());
								localStorage.removeItem("selectedHoseRows");
								setSelectedFilters([]);
								setSelectedAgeRanges([]);
								fetchAssets({ page: 1, pageSize: itemsPerPage });
								localStorage.removeItem("searchQuery");
							}}
						/>

						<div className="flex items-center space-x-4">
							<HoseColumnsDropdown
								options={visibleColumnOrder}
								selected={visibleSelectedColumns}
								onToggle={handleColumnChange}
								onReorder={handleReorderColumns}
								labels={columnLabels}
							/>

							<HoseFiltersDropdown
								selectedFilters={selectedFilters}
								selectedAgeRanges={selectedAgeRanges}
								onToggleFilter={(value) => handleFilterChange(value)}
								onToggleAgeRange={handleAgeRangeChange}
								onClearAll={handleClearAllFilters}
							/>
						</div>
					</div>

					{hasActiveTableFilters && (
						<div className="flex flex-wrap items-center gap-2 border-t border-[#E8EAE9] px-6 py-3">
							<span className="text-sm text-[#5A615D]">
								{t("activeFilters")}:
							</span>
							{overviewS2 ? (
								<button
									type="button"
									onClick={() => {
										const next = new URLSearchParams(searchParams.toString());
										next.delete("s2");
										router.replace(`/profile?${next.toString()}`, {
											scroll: false,
										});
									}}
									className="inline-flex items-center gap-1.5 rounded-full border border-[#C1C4C2] bg-[#F8F9F8] px-2.5 py-1 text-xs font-medium text-[#0F1912] hover:border-[#009640] hover:bg-[#DCF7E0]">
									S2: {overviewS2}
									<X className="h-3 w-3 text-[#5A615D]" />
									<span className="sr-only">{t("removeFilter")}</span>
								</button>
							) : null}
							{overviewFilter === "ptOverdue" ||
							overviewFilter === "pt3" ||
							overviewFilter === "pt6" ? (
								<button
									type="button"
									onClick={() => {
										const next = new URLSearchParams(searchParams.toString());
										next.delete("filter");
										router.replace(`/profile?${next.toString()}`, {
											scroll: false,
										});
									}}
									className="inline-flex items-center gap-1.5 rounded-full border border-[#C1C4C2] bg-[#F8F9F8] px-2.5 py-1 text-xs font-medium text-[#0F1912] hover:border-[#009640] hover:bg-[#DCF7E0]">
									{overviewFilter}
									<X className="h-3 w-3 text-[#5A615D]" />
									<span className="sr-only">{t("removeFilter")}</span>
								</button>
							) : null}
							{selectedFilters.map((filterKey) => {
								const labelKey =
									HOSE_FILTER_LABEL_KEYS[filterKey as HoseFilterKey];
								if (!labelKey) return null;
								return (
									<button
										key={filterKey}
										type="button"
										onClick={() => handleFilterChange(filterKey, false)}
										className="inline-flex items-center gap-1.5 rounded-full border border-[#C1C4C2] bg-[#F8F9F8] px-2.5 py-1 text-xs font-medium text-[#0F1912] hover:border-[#009640] hover:bg-[#DCF7E0]">
										{tFilters(labelKey)}
										<X className="h-3 w-3 text-[#5A615D]" />
										<span className="sr-only">{t("removeFilter")}</span>
									</button>
								);
							})}
							{selectedAgeRanges.map((ageKey) => {
								const labelKey =
									HOSE_AGE_LABEL_KEYS[ageKey as HoseAgeRangeKey];
								if (!labelKey) return null;
								return (
									<button
										key={ageKey}
										type="button"
										onClick={() => handleAgeRangeChange(ageKey)}
										className="inline-flex items-center gap-1.5 rounded-full border border-[#C1C4C2] bg-[#F8F9F8] px-2.5 py-1 text-xs font-medium text-[#0F1912] hover:border-[#009640] hover:bg-[#DCF7E0]">
										{tFilters(labelKey)}
										<X className="h-3 w-3 text-[#5A615D]" />
										<span className="sr-only">{t("removeFilter")}</span>
									</button>
								);
							})}
							<button
								type="button"
								onClick={handleClearAllFilters}
								className="ml-1 cursor-pointer text-sm font-medium text-[#005522] hover:underline">
								{tFilters("clearAll")}
							</button>
						</div>
					)}

					{selectedCount > 0 && (
						<div className="flex items-center justify-between gap-4 bg-[#DCF7E0] px-6 py-3">
							<div className="flex flex-wrap items-center gap-3">
								<div className="flex items-center gap-2 text-sm font-medium text-[#0F1912]">
									<span>
										{t("selection.summary", {
											selected: selectedCount,
											buyable: selectedBuyableCount,
											request: selectedRequestCount,
										})}
									</span>
									{selectedRequestCount > 0 && (
										<TooltipProvider>
											<Tooltip>
												<TooltipTrigger asChild>
													<button
														type="button"
														className="inline-flex h-5 w-5 items-center justify-center rounded-full text-[#0F1912] hover:bg-[#C8EBD0]"
														aria-label={t("selection.tooltipTitle")}>
														<Info className="h-4 w-4" />
													</button>
												</TooltipTrigger>
												<TooltipContent
													side="top"
													align="start"
													sideOffset={8}
													className="max-w-[320px] rounded-md border-none bg-[#1A211C] p-4 text-left text-white shadow-lg">
													<p className="mb-2 text-sm font-semibold">
														{t("selection.tooltipTitle")}
													</p>
													<p className="text-sm leading-5 font-normal">
														{t("selection.tooltipBody")}
													</p>
												</TooltipContent>
											</Tooltip>
										</TooltipProvider>
									)}
								</div>
								<Button
									onClick={async () => {
										await handleBulkAction("cart");
									}}
									disabled={isAddingToCart || selectedBuyableCount === 0}
									className="h-9 px-4 text-sm font-medium">
									<ShoppingCart className="mr-2 h-4 w-4" />
									{t("selection.addToCart", { count: selectedBuyableCount })}
								</Button>
								{selectedRequestCount > 0 ? (
									<DropdownMenu>
										<DropdownMenuTrigger asChild>
											<Button
												variant="outline"
												className="h-9 border-[#C1C4C2] bg-white px-4 text-sm font-medium text-[#0F1912] hover:bg-[#F8F9F8]">
												<MoreHorizontal className="h-4 w-4" />
												{t("selection.requestHoses", {
													count: selectedRequestCount,
												})}
											</Button>
										</DropdownMenuTrigger>
										<DropdownMenuContent
											align="start"
											className="w-[320px]">
											<DropdownMenuItem
												className="flex flex-col items-start gap-0.5 py-2.5"
												onClick={() => setSupportOpen(true)}>
												<span className="flex items-center gap-2 font-medium">
													<Mail className="h-4 w-4 text-[#005522]" />
													{t("selection.contactSupport")}
												</span>
												<span className="pl-6 text-xs text-[#5A615D]">
													{t("selection.contactSupportHint")}
												</span>
											</DropdownMenuItem>
											<DropdownMenuItem
												className="flex flex-col items-start gap-0.5 py-2.5"
												onClick={() => setRfqOpen(true)}>
												<span className="flex items-center gap-2 font-medium">
													<Mail className="h-4 w-4 text-[#005522]" />
													{t("selection.sendRfq")}
												</span>
												<span className="pl-6 text-xs text-[#5A615D]">
													{t("selection.sendRfqHint")}
												</span>
											</DropdownMenuItem>
										</DropdownMenuContent>
									</DropdownMenu>
								) : (
									<HoseActionsDropdown
										selectedCount={selectedCount}
										isAddingToCart={isAddingToCart}
										disableAddToCart={selectedBuyableCount === 0}
										onAddToCart={async () => {
											await handleBulkAction("cart");
										}}
										onContactSupport={() => {
											if (selectedCount === 0) {
												toast.error(t("errors.selectItemsFirst"));
												return;
											}
											setSupportOpen(true);
										}}
										onSendRfq={() => {
											if (selectedCount === 0) {
												toast.error(t("errors.selectItemsFirst"));
												return;
											}
											setRfqOpen(true);
										}}
										onReportReplacement={() => {
											if (selectedCount === 0) return;
										}}
										onDiscardEquipment={() => {
											if (selectedCount === 0) return;
											setDiscardOpen(true);
										}}
										onPrintCertificate={() => handleBulkAction("print-cert")}
										onPrintTags={() => {
											if (selectedCount === 0) return;
											setPrintTagsOpen(true);
										}}
										onPrintTestCertificates={() => {
											if (selectedCount === 0) return;
											setPrintOpen(true);
										}}
										onExport={() => handleBulkAction("export")}
										onSelectAll={() =>
											handleSelectAllGlobally(!allAcrossPages)
										}
										onSelectAllOnPage={handleSelectAllOnPage}
										allSelected={allSelectedGlobally}
										allSelectedOnPage={allSelectedOnPage}
										align="start"
										triggerButton={
											<Button
												variant="outline"
												className="h-9 border-[#C1C4C2] bg-white px-4 text-sm font-medium text-[#0F1912] hover:bg-[#F8F9F8]">
												<MoreHorizontal className="h-4 w-4" />
												{t("selection.moreActions")}
											</Button>
										}
									/>
								)}
							</div>
							<Button
								variant="outlineGrey"
								onClick={clearSelection}
								className="h-9 gap-2 border-[#C1C4C2] bg-white px-3 text-sm font-medium text-[#0F1912] hover:border-[#C1C4C2] hover:bg-white">
								<X className="h-4 w-4" />
								{t("selection.clear")}
							</Button>
						</div>
					)}

					<DataTable<HoseOrder>
						data={loading ? [] : transformedAssets}
						columns={activeColumns}
						currentPage={pagination.currentPage}
						totalPages={pagination.totalPages}
						totalItems={pagination.totalItems}
						itemsPerPage={pagination.pageSize}
						onPageChange={handlePageChange}
						itemsPerPageOptions={ITEMS_PER_PAGE_OPTIONS}
						onItemsPerPageChange={handleItemsPerPageChange}
						itemsPerPageLabel={t("pagination.itemsPerPage")}
						perPageOptionLabel={(size) =>
							t("pagination.perPageOption", { size })
						}
						isLoading={loading}
						selectedIds={selectedRows}
						selectedRowBgClass="bg-[#DCF7E0]"
						// 4701: only the description opens the hose; a click anywhere
						// else on the row selects it (same as its checkbox)
						onRowClick={(row) =>
							handleSelectRow(row.hexagonId, !isRowSelected(row.hexagonId))
						}
					/>
				</div>
			</div>
		</>
	);
}
