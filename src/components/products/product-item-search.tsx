// ProductItem.tsx
import { useEffect, useState } from "react";

import { Modal, ModalHeader, ModalTitle } from "@/components/ui/modal";
import { useProfile } from "@/contexts/ProfileContext";
import { useGetColumnAttributes } from "@/hooks/useGetColumnAttributes";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { setProductReturnTarget } from "@/lib/productReturnNavigation";
import { categoryTreeToUrlPath } from "@/lib/utils";
import { loadCategoryTree } from "@/services/categories.service";
import { IProductSearch } from "@/types/search.types";
import { BadgeCheck, ChevronRight } from "lucide-react";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { useTranslations, useLocale } from "next-intl";

import ProductVariantTable from "../checkout/product-variant-table";
import { VariantModalHeader } from "../checkout/variant-modal-header";

interface Props {
	product: IProductSearch;
	currentLocale: string;
	setSearchQuery: (query: string) => void;
	isModalIdOpen: string | null;
	setIsModalIdOpen: (id: string | null) => void;
	getProductVariations: (
		productNumber: string,
		warehouseNumber: string,
		companyNumber: string,
	) => Promise<any[]>;
	setVariations: (variations: Record<string, any>) => void;
	variations: Record<string, any>;
	searchQuery: string;
	onClose?: () => void;
}

export function ProductItem({
	product,
	currentLocale,
	setSearchQuery,
	isModalIdOpen,
	setIsModalIdOpen,
	getProductVariations,
	setVariations,
	variations,
	searchQuery,
	onClose,
}: Props) {
	const { profile } = useProfile();
	const t = useTranslations();
	const locale = useLocale();
	const [selectedVariantNumber, setSelectedVariantNumber] = useState<
		string | null
	>(null);
	const [productLink, setProductLink] = useState<string>(
		`/produkt/${encodeURIComponent(product.productNumber)}`,
	);
	const router = useRouter();
	const pathname = usePathname();
	const searchParams = useSearchParams();

	const captureReturnTarget = () => {
		const q = (searchQuery || "").trim();
		if (q) {
			setProductReturnTarget(`/search?query=${encodeURIComponent(q)}`, {
				scrollY:
					typeof document !== "undefined"
						? document.getElementById("app-scroll-container")?.scrollTop ??
							window.scrollY
						: 0,
			});
			return;
		}
		const qs = searchParams.toString();
		setProductReturnTarget(qs ? `${pathname}?${qs}` : pathname, {
			scrollY:
				typeof document !== "undefined"
					? document.getElementById("app-scroll-container")?.scrollTop ??
						window.scrollY
					: 0,
		});
	};

	// Fetch category tree and build proper URL path
	useEffect(() => {
		if (product.redirect) {
			const trimmed = product.redirect.trim();
			setProductLink(trimmed.startsWith("/") ? trimmed : `/${trimmed}`);
			return;
		}

		const fetchCategoryPath = async () => {
			try {
				const categoryTree = await loadCategoryTree(product.productNumber);
				if (categoryTree && categoryTree.length > 0) {
					// Always use Norwegian for URL paths
					const pathSlugs = categoryTreeToUrlPath(categoryTree, "no");
					// Build URL: /category/subcategory/segment/productNumber
					// Use only the categories we have (no __default, no assortments)
					const pathParts = [...pathSlugs];
					// Only add product number if we have at least one category
					if (pathParts.length > 0) {
						pathParts.push(encodeURIComponent(product.productNumber));
						setProductLink(`/${pathParts.join("/")}`);
					} else {
						// Fallback: use product number only if no categories available
						setProductLink(`/produkt/${encodeURIComponent(product.productNumber)}`);
					}
				} else {
					// Fallback: use product number even without category tree
					setProductLink(`/produkt/${encodeURIComponent(product.productNumber)}`);
				}
			} catch (error) {
				console.error("Error loading category tree for product:", error);
				// Fallback to default product link with product number
				setProductLink(`/produkt/${encodeURIComponent(product.productNumber)}`);
			}
		};

		fetchCategoryPath();
	}, [product.productNumber, product.productName, product.redirect, locale]);

	const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
	// 4840: highlight only the first match per text, as bold green text.
	// Names like "(BUKSE) BUKSE HH 77521" otherwise got two green boxes.
	const highlightParts = (text: string, matches: string[] = []) => {
		if (!text || !matches.length) return text;
		const re = new RegExp(matches.map(escapeRe).join("|"), "i");
		const m = re.exec(text);
		if (!m) return text;
		return (
			<>
				{text.slice(0, m.index)}
				<span className="font-extrabold text-[#006B2E]">{m[0]}</span>
				{text.slice(m.index + m[0].length)}
			</>
		);
	};

	const matchedAttributes: string[] = (() => {
		const trimmedQuery = (searchQuery || "").trim();
		const q = trimmedQuery.toLowerCase();
		if (!q) return [];
		const set = new Set<string>();

		if (product.productName?.toLowerCase().includes(q)) set.add(trimmedQuery);

		[product.attribute1, product.attribute2].forEach((value) => {
			if (value && value.toLowerCase().includes(q)) set.add(value);
		});

		return Array.from(set);
	})();

	const { data: columnAttributes, isLoading: loadingAttrs } =
		useGetColumnAttributes(selectedVariantNumber ?? undefined);

	const handleProductClick = () => {
		captureReturnTarget();
		onClose?.();
		router.push(productLink);
	};

	const isExactHit = Boolean(product.redirect);
	const exactHitLabel = (() => {
		if (!isExactHit) return null;
		const type = product.redirectType ?? "";
		return t(`Search.exactHit.${type}`, { default: t("Search.exactHit.default") });
	})();

	const openVariantsModal = async (
		e: React.MouseEvent<HTMLButtonElement>,
	) => {
		e.stopPropagation();
		e.nativeEvent.stopImmediatePropagation();
		setIsModalIdOpen(product.productNumber);
		const productVariations = await getProductVariations(
			product.productNumber,
			profile?.defaultWarehouseNumber || "",
			profile?.defaultCompanyNumber || "",
		);
		setVariations((prev: Record<string, any>) => ({
			...prev,
			[product.productNumber]: productVariations,
		}));

		if (productVariations.length > 0) {
			setSelectedVariantNumber(productVariations[0].itemNumber);
		}
	};

	const attributePills = [product.attribute1, product.attribute2].filter(
		Boolean,
	) as string[];

	return (
		<div>
			<div
				onClick={handleProductClick}
				className="cursor-pointer">
				<div
					key={product.productNumber}
					className="group flex w-full cursor-pointer items-center gap-3 rounded-xl p-2 hover:bg-[#F6FAF7] sm:gap-[18px] sm:p-2.5">
					{/* 4840: larger image on a fixed grey tile, so nothing jumps while it loads. */}
					<div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-[10px] bg-[#F3F4F3] sm:h-[150px] sm:w-[150px]">
						{product.thumbnail ? (
							<Image
								src={product.thumbnail}
								alt={product.productName}
								unoptimized
								width={140}
								height={140}
								className="h-[72px] w-[72px] object-contain mix-blend-multiply sm:h-[140px] sm:w-[140px]"
								loading="eager"
							/>
						) : null}
					</div>
					<div className="flex min-w-0 flex-1 flex-col gap-1">
						<Link
							className="w-fit"
							href={productLink}
							onClick={captureReturnTarget}>
							<span className="text-base font-bold text-[#0F1912] sm:text-[17px]">
								{highlightParts(product.productName, matchedAttributes)}
							</span>
						</Link>
						<span className="text-[13.5px] text-[#4A524D]">
							{t("Search.itemNumber", { default: "Varenummer" })}:{" "}
							<span className="font-semibold text-[#0F1912]">
								{(product.itemNumber || product.productNumber).toUpperCase()}
							</span>
						</span>
						{product.itemName && (
							<p className="truncate text-[13.5px] text-[#4A524D]">
								{product.itemName}
							</p>
						)}
						{attributePills.length > 0 && (
							<div className="mt-0.5 flex flex-wrap gap-1.5">
								{attributePills.map((value, i) => (
									<span
										key={i}
										className="inline-flex items-center rounded bg-[#F2F4F3] px-2 py-0.5 text-[12.5px] text-[#4A524D]">
										{value}
									</span>
								))}
							</div>
						)}
						{isExactHit && (
							<span className="mt-1 inline-flex w-fit items-center gap-1 rounded bg-[#DCF7E0] px-2 py-1 text-xs font-medium text-[#005522]">
								<BadgeCheck className="h-4 w-4 fill-[#005522] text-white" />
								{t("Search.exactHit.prefix")}
								{exactHitLabel ? ` — ${exactHitLabel}` : ""}
							</span>
						)}
					</div>
					<div className="flex shrink-0 flex-col items-end gap-2.5">
						{product.inStock && (
							<span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#1E7A3F]">
								<span className="h-2 w-2 rounded-full bg-[#2E9E55]" />
								{t("Search.inMainWarehouse")}
							</span>
						)}
						{!isExactHit && (
							<button
								type="button"
								className="inline-flex items-center gap-0.5 rounded px-1 py-1 text-sm font-semibold text-[#006B2E] hover:underline"
								onClick={openVariantsModal}>
								{t("Search.variantCount", {
									count: product.itemVariantCount || 0,
								})}
								<ChevronRight className="h-4 w-4" />
							</button>
						)}
					</div>
				</div>
			</div>
			<Modal
				open={isModalIdOpen === product.productNumber}
				onOpenChange={(open) => {
					if (!open) {
						setIsModalIdOpen(null);
						setVariations((prev: Record<string, any>) => ({
							...prev,
							[product.productNumber]: [],
						}));
					}
				}}
				className="max-h-[90vh] min-w-[88%] overflow-y-auto">
				<ModalHeader className="border-b border-gray-200 pb-5">
					<ModalTitle>Velg produktvariant: {product.productName}</ModalTitle>
				</ModalHeader>
				<VariantModalHeader
					productName={product.productName}
					itemNumber={selectedVariantNumber ?? undefined}
					imageUrl={product.thumbnail}
					detailsHref={productLink}
				/>
				<div className="w-full overflow-hidden">
					<ProductVariantTable
						hasQuantity
						variants={variations[product.productNumber]}
						productNumber={product.productNumber}
						hasAddToCart
						columnAttributes={columnAttributes}
						loadingAttributes={loadingAttrs}
					/>
				</div>
			</Modal>
		</div>
	);
}
