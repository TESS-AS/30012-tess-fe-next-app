"use client";

import { useState, useEffect } from "react";
import { useMemo } from "react";

import { Button } from "@/components/ui/button";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { SAP_CUSTOMER } from "@/constants/checkout";
import { useGetProfileData } from "@/hooks/useGetProfileData";
import { useAppContext } from "@/lib/appContext";
import { priceBoxFromPrice } from "@/lib/priceBoxFromPrice";
import { resolveProductUnit } from "@/lib/product-unit";
import {
	buildWarehouseOptions,
	pickPreferredWarehouse,
	resolveWarehouse,
} from "@/lib/warehouse";
import { addToCart, getCart } from "@/services/carts.service";
import { calculateItemPrice } from "@/services/product.service";
import type { PriceResponse } from "@/types/search.types";
import { Files, CheckCircle, ChevronDown, Info } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "react-toastify";

import { AddToListButton } from "./add-to-list-button";
import { PriceBox } from "./price-box";
import { ProductDocumentsDrawer } from "./product-documents-drawer";
import { AddToKsuCard } from "../assortments/AddToKsuCard";

interface ProductInfoProps {
	name: string;
	category: string;
	price?: number;
	pdfUrl?: string;
	productNumber?: string;
	gtin?: string | null;
	imageUrl?: string;
	application?: string;
	locale: string;
	selectedItemNumber?: string;
	shortDescription?: string;
	columnAttributes?: Record<string, any> | null;
	variants?: Array<{ itemNumber?: string }>;
	selectedWarehouse?: string;
	onWarehouseChange?: (itemNumber: string, warehouseNumber: string) => void;
	/** Current quantity selected for the active variant (from variant table) */
	selectedQuantity?: number;
	onQuantityChange?: (itemNumber: string, quantity: number) => void;
}

export function ProductInfo({
	name,
	price,
	pdfUrl,
	productNumber,
	gtin,
	imageUrl,
	application,
	locale,
	selectedItemNumber,
	shortDescription,
	columnAttributes,
	variants = [],
	selectedWarehouse,
	onWarehouseChange,
	selectedQuantity,
	onQuantityChange,
}: ProductInfoProps) {
	const tk = useTranslations("Kundekatalog");
	const firstItemNumber = variants?.[0]?.itemNumber;
	const t = useTranslations("Product");
	const { data: profile } = useGetProfileData();
	const {
		isCartChanging,
		setIsCartChanging,
		setIsAuthOpen,
		showCartNotification,
	} = useAppContext();
	const [copiedSap, setCopiedSap] = useState(false);
	// Toggle for the "Les mer / Les mindre" collapse on long descriptions.
	// Collapsed state line-clamps to 3 lines; expanded shows the full text.
	const [isDescriptionExpanded, setIsDescriptionExpanded] = useState(false);
	const [quantity, setQuantity] = useState(1);
	const [calculatedPrice, setCalculatedPrice] = useState<number | null>(null);
	// Unit price is cached separately so quantity changes don't briefly render
	// `oldCalculatedPrice / newQuantity` while the refetch is in flight.
	const [unitPrice, setUnitPrice] = useState<number | null>(null);
	// Full response is retained alongside bestPrice/unitPrice so the new
	// PriceBox (4415) can render discount + surcharge breakdowns without
	// another trip to the price endpoint. Null until the first load lands.
	const [priceResponse, setPriceResponse] = useState<PriceResponse | null>(
		null,
	);
	const [loadingPrice, setLoadingPrice] = useState(false);
	const [adding, setAdding] = useState(false);

	const isSapCustomer = SAP_CUSTOMER.includes(
		profile?.defaultCustomerNumber || "",
	);

	const multiple = useMemo(() => {
		const multipleValue = columnAttributes?.productData?.multiple;
		if (!multipleValue) return 1;
		const parsed = parseFloat(multipleValue);
		return isNaN(parsed) || parsed <= 0 ? 1 : parsed;
	}, [columnAttributes?.productData?.multiple]);

	useEffect(() => {
		setQuantity(multiple);
	}, [multiple]);

	// When variant changes, default local quantity to `multiple` (the BE-defined
	// pack size) if no external quantity is provided — products with
	// multiple > 1 can't be sold below that quantity.
	useEffect(() => {
		if (selectedItemNumber && selectedQuantity === undefined) {
			setQuantity(multiple);
		}
	}, [selectedItemNumber, selectedQuantity, multiple]);

	// Get short and long description from columnAttributes productData (with cross-locale fallback for long when empty)
	const getShortDescription = () => {
		if (!columnAttributes?.productData) return undefined;
		const desc =
			locale === "no"
				? columnAttributes.productData.shortDescNo
				: columnAttributes.productData.shortDescEn;
		return desc !== undefined ? desc : undefined;
	};

	const getLongDescription = () => {
		if (!columnAttributes?.productData) return undefined;
		const pd = columnAttributes.productData as Record<
			string,
			string | undefined
		>;
		const primary = locale === "no" ? pd.longDescNo : pd.longDescEn;
		const fallback = locale === "no" ? pd.longDescEn : pd.longDescNo;
		const desc =
			primary !== undefined && primary.trim() !== ""
				? primary
				: fallback !== undefined && fallback.trim() !== ""
					? fallback
					: primary;
		return desc !== undefined ? desc : undefined;
	};

	const shortDescFromAttributes = getShortDescription();
	const longDescFromAttributes = getLongDescription();

	const shortDescriptionValue =
		shortDescFromAttributes !== undefined
			? shortDescFromAttributes || null
			: shortDescription || null;
	const longDescription =
		longDescFromAttributes !== undefined
			? longDescFromAttributes || null
			: null;

	// Description collapse/expand: show the short description by default and
	// swap to the long one on "Les mer". Falls back to whichever exists when
	// only one is populated, so single-description products just render that
	// text without a toggle.
	const shortText =
		shortDescriptionValue && shortDescriptionValue.trim() !== ""
			? shortDescriptionValue
			: null;
	const longText =
		longDescription && longDescription.trim() !== "" ? longDescription : null;
	const previewDescription = shortText ?? longText;
	const fullDescription = longText ?? shortText;
	const hasMoreToReveal = Boolean(
		previewDescription &&
			fullDescription &&
			previewDescription !== fullDescription,
	);
	const description = isDescriptionExpanded
		? fullDescription
		: previewDescription;

	const getSapNumber = () => {
		if (!selectedItemNumber || !columnAttributes) return null;

		const attrs = columnAttributes[selectedItemNumber]?.attributes || [];
		const sapAttr = attrs.find(
			(attr: any) => attr.name?.toLowerCase() === "sap nr",
		);
		return sapAttr?.valueDef || null;
	};

	const sapNumber = getSapNumber();

	const handleCopySap = () => {
		if (sapNumber) {
			navigator.clipboard.writeText(sapNumber);
			setCopiedSap(true);
			setTimeout(() => setCopiedSap(false), 1000);
		}
	};

	const warehouseOptions = useMemo(() => {
		if (!selectedItemNumber || !columnAttributes) return [];
		const variantData =
			columnAttributes[selectedItemNumber] ??
			columnAttributes[String(selectedItemNumber)];
		return buildWarehouseOptions(variantData?.inventory, {
			warehouseLabel: locale === "no" ? "Lager" : "Warehouse",
		});
	}, [selectedItemNumber, columnAttributes, locale]);

	const resolvedWarehouse = useMemo(() => {
		if (!selectedItemNumber || !columnAttributes) return null;
		const variantData =
			columnAttributes[selectedItemNumber] ??
			columnAttributes[String(selectedItemNumber)];
		return resolveWarehouse(variantData?.inventory, selectedWarehouse, {
			warehouseNumber: profile?.defaultWarehouseNumber,
			companyNumber: profile?.defaultCompanyNumber
				? String(profile.defaultCompanyNumber)
				: undefined,
		});
	}, [selectedWarehouse, selectedItemNumber, columnAttributes, profile]);

	const activeWarehouseNumber =
		resolvedWarehouse?.warehouseNumber ?? profile?.defaultWarehouseNumber ?? "";
	// The selected warehouse may belong to a different company than the user's
	// default — pricing/discounts must be scoped to that warehouse's company so
	// the cart matches (BE: "warehouse, company, customerNumber must be the same").
	const activeCompanyNumber =
		resolvedWarehouse?.companyNumber != null
			? String(resolvedWarehouse.companyNumber)
			: profile?.defaultCompanyNumber
				? String(profile.defaultCompanyNumber)
				: "1";

	const selectedWarehouseBalance = resolvedWarehouse?.balance ?? 0;
	const selectedWarehouseName =
		resolvedWarehouse?.warehouseName ?? "hovedlager";

	// Normalize Select value to match an option (options use warehouseNumber).
	const selectValue = useMemo(() => {
		if (warehouseOptions.length === 0) return "";
		if (resolvedWarehouse?.warehouseNumber) {
			const match = warehouseOptions.find(
				(w) => w.warehouseNumber === resolvedWarehouse.warehouseNumber,
			);
			if (match) return match.warehouseNumber;
		}
		return warehouseOptions[0].warehouseNumber;
	}, [resolvedWarehouse, warehouseOptions]);

	const unit = resolveProductUnit(
		selectedItemNumber
			? columnAttributes?.[selectedItemNumber]?.attributes
			: undefined,
	);

	const contentDescription = useMemo(() => {
		if (!selectedItemNumber || !columnAttributes) return null;
		const variantSlot = columnAttributes[selectedItemNumber];
		if (!variantSlot || Array.isArray(variantSlot)) return null;
		const raw = (variantSlot as { contentDescription?: string | null })
			.contentDescription;
		const value = String(raw ?? "").trim();
		if (!value) return null;
		return {
			label: locale === "no" ? "Innholdsbeskrivelse" : "Content description",
			value,
		};
	}, [selectedItemNumber, columnAttributes, locale]);

	// Label for trigger: when we have a valid selection, show that option's label (never "Ingen lager")
	const selectedOption = selectValue
		? warehouseOptions.find((w) => w.warehouseNumber === selectValue)
		: null;
	const warehouseTriggerLabel = selectedOption
		? `${selectedOption.balance} ${unit} på ${selectedOption.warehouseName}`
		: warehouseOptions.length === 0
			? "Ingen lager"
			: "Velg lager";

	// Initialize warehouse selection if not set
	useEffect(() => {
		if (
			selectedItemNumber &&
			warehouseOptions.length > 0 &&
			!selectedWarehouse &&
			onWarehouseChange
		) {
			const preferred = pickPreferredWarehouse(
				warehouseOptions,
				profile?.defaultWarehouseNumber,
			);
			if (preferred) {
				onWarehouseChange(selectedItemNumber, preferred.warehouseNumber);
			}
		}
	}, [
		selectedItemNumber,
		warehouseOptions,
		selectedWarehouse,
		onWarehouseChange,
	]);

	// Calculate price for the active warehouse so the displayed price matches
	// what the cart will recalculate (cart re-prices using the cart line's
	// stored warehouseNumber — see appContext.loadCartData).
	useEffect(() => {
		const loadPrice = async () => {
			if (!selectedItemNumber || !profile) return;
			setLoadingPrice(true);
			const effectiveQuantity = selectedQuantity ?? quantity;
			try {
				const result = await calculateItemPrice(
					[
						{
							itemNumber: selectedItemNumber,
							quantity: effectiveQuantity,
							warehouseNumber: profile.defaultWarehouseNumber,
						},
					],
					profile.defaultCustomerNumber,
					String(profile.defaultCompanyNumber ?? ""),
				);

				if (result?.[0]) {
					const pr = result[0] as PriceResponse;
					const bestPrice = pr.bestPrice || 0;
					setPriceResponse(pr);
					setCalculatedPrice(bestPrice);
					setUnitPrice(bestPrice / Math.max(effectiveQuantity, 1));
				}
			} catch (err) {
				console.error("Failed to load price", err);
				setPriceResponse(null);
				setCalculatedPrice(null);
				setUnitPrice(null);
			} finally {
				setLoadingPrice(false);
			}
		};

		loadPrice();
	}, [
		selectedItemNumber,
		selectedQuantity,
		quantity,
		profile,
		activeWarehouseNumber,
		activeCompanyNumber,
	]);

	const effectiveQuantity = selectedQuantity ?? quantity;

	// Add to cart handler
	const handleAddToCart = async () => {
		if (!selectedItemNumber || !productNumber) return;

		setAdding(true);
		try {
			const response = await addToCart({
				productNumber,
				itemNumber: selectedItemNumber,
				quantity: selectedQuantity ?? quantity,
				warehouseNumber: activeWarehouseNumber,
				companyNumber: activeCompanyNumber,
			});

			if (response?.message === "Error adding to cart") {
				throw new Error(response.message);
			}

			setIsCartChanging(!isCartChanging);
			showCartNotification({
				itemName: columnAttributes?.[selectedItemNumber]?.itemName ?? name,
				itemNumber: selectedItemNumber,
				quantity: selectedQuantity ?? quantity,
				imageUrl,
			});

			await getCart();
		} catch (err) {
			console.error("Error adding to cart:", err);
			toast(t("errorAddingToCart"), {
				type: "error",
				position: "bottom-right",
				autoClose: 2000,
			});
		} finally {
			setAdding(false);
		}
	};

	return (
		<div>
			<div className="flex flex-col gap-1 lg:flex-row lg:items-center lg:justify-between">
				<h1 className="text-xl font-semibold lg:text-3xl">{name}</h1>
				{sapNumber && isSapCustomer && (
					<div className="flex items-center gap-4">
						<div className="relative">
							<button
								type="button"
								onClick={handleCopySap}
								className="inline-flex items-center gap-1.5 text-xs font-light text-gray-500">
								<span className="font-semibold text-black">SAP:</span>
								<span>{sapNumber}</span>
								<Files className="h-4 w-4 cursor-pointer text-gray-500" />
							</button>
							{copiedSap && (
								<div className="absolute top-full left-0 mt-1 rounded-md bg-gray-800 px-2 py-1 text-xs text-white shadow">
									{t("copied")}
								</div>
							)}
						</div>
					</div>
				)}
			</div>
			{description && (
				<div className="mt-2">
					<p className="text-md font-light text-black">{description}</p>
					{/* Toggle only when there's actually a longer version to show —
					 *  products with only a short OR only a long description render
					 *  the single available text without a dead button. */}
					{hasMoreToReveal && (
						<button
							type="button"
							onClick={() => setIsDescriptionExpanded((prev) => !prev)}
							className="mt-1 cursor-pointer text-sm font-medium text-[#005522] hover:underline">
							{isDescriptionExpanded ? t("readLess") : t("readMore")}
						</button>
					)}
				</div>
			)}

			{/* Product action section: details card (with buttons inside), then price + quantity + add card */}
			{selectedItemNumber && columnAttributes && (
				<div className="mt-4 space-y-4">
					{/* Green details card: labels+values on the left, action buttons on the right */}
					<div
						className="flex flex-col gap-4 rounded-lg border px-4 py-3 sm:flex-row sm:items-start"
						style={{
							borderColor: "#C1C4C2",
							backgroundColor: "#F0FCF2",
						}}>
						<div className="min-w-0 flex-1">
							<div className="grid grid-cols-[auto_1fr] items-start gap-x-3 gap-y-4 text-base">
								<span className="font-semibold text-black">
									{locale === "no" ? "Varenummer:" : "Item number:"}
								</span>
								<span className="font-light text-black">
									{selectedItemNumber}
								</span>

								<span className="font-semibold text-black">
									{locale === "no" ? "Varenavn:" : "Item name:"}
								</span>
								<span className="font-light text-black uppercase">
									{columnAttributes?.[selectedItemNumber]?.itemName ?? name}
								</span>

								{profile && warehouseOptions.length === 0 && (
									<>
										<span className="pt-2 font-semibold text-black">
											{locale === "no" ? "Lagerstatus:" : "Stock status:"}
										</span>
										<div className="flex min-w-[220px] flex-col gap-2">
											<div
												className="flex items-center justify-between rounded-lg border bg-white px-3 py-2"
												style={{ borderColor: "#C1C4C2" }}>
												<span className="text-sm text-gray-800">
													{locale === "no" ? "Ikke på lager" : "Out of stock"}
												</span>
												<ChevronDown className="h-4 w-4 text-gray-400" />
											</div>
											<p className="text-sm text-gray-600">
												{locale === "no" ? (
													<>
														Dette produktet er ikke på lager.{" "}
														<a
															href="/kontakt-oss"
															className="text-[#009640] underline hover:text-[#005522]">
															Kontakt oss
														</a>{" "}
														for leveringstid.
													</>
												) : (
													<>
														This product is out of stock.{" "}
														<a
															href="/kontakt-oss"
															className="text-[#009640] underline hover:text-[#005522]">
															Contact us
														</a>{" "}
														for delivery time.
													</>
												)}
											</p>
										</div>
									</>
								)}

								{profile && warehouseOptions.length > 0 && (
									<>
										<span className="font-semibold text-black">
											{locale === "no" ? "Tilgjengelighet:" : "Availability:"}
										</span>
										<Select
											value={selectValue}
											onValueChange={async (value) => {
												if (selectedItemNumber) {
													onWarehouseChange?.(selectedItemNumber, value);
													if (profile) {
														setLoadingPrice(true);
														try {
															// Always price against the user's default warehouse/company.
															// ERP redirects L01 (central) orders to the user's own warehouse
															// via MDC, so the displayed price must reflect the default warehouse
															// regardless of what the picker shows.
															const result = await calculateItemPrice(
																[
																	{
																		itemNumber: selectedItemNumber,
																		quantity,
																		warehouseNumber:
																			profile.defaultWarehouseNumber,
																	},
																],
																profile.defaultCustomerNumber,
																String(profile.defaultCompanyNumber ?? ""),
															);
															if (result?.[0]) {
																const pr = result[0] as PriceResponse;
																const bestPrice = pr.bestPrice || 0;
																setPriceResponse(pr);
																setCalculatedPrice(bestPrice);
																setUnitPrice(bestPrice / Math.max(quantity, 1));
															}
														} catch (err) {
															console.error("Failed to load price", err);
														} finally {
															setLoadingPrice(false);
														}
													}
												}
											}}>
											<SelectTrigger
												className="inline-flex h-auto min-w-[220px] items-center justify-between gap-2 rounded-lg px-3 py-2 shadow-none outline-none focus:ring-0"
												style={{
													backgroundColor: "#F8F9F8",
													borderColor: "#8A8F8C",
												}}>
												<div className="flex items-center gap-1.5">
													{selectedOption && selectedOption.balance > 0 && (
														<CheckCircle className="h-4 w-4 flex-shrink-0 text-green-600" />
													)}
													<span className="text-sm text-black">
														{warehouseTriggerLabel}
													</span>
												</div>
											</SelectTrigger>
											<SelectContent className="max-h-[300px] overflow-y-auto">
												{warehouseOptions.length === 0 ? (
													<div className="px-2 py-1 text-sm text-gray-500">
														{locale === "no"
															? "Ingen lager tilgjengelig"
															: "No warehouse available"}
													</div>
												) : (
													warehouseOptions.map((w, index: number) => (
														<SelectItem
															key={`${selectedItemNumber}-${w.warehouseNumber}-${index}`}
															value={w.warehouseNumber}>
															<div className="flex items-center gap-2">
																<CheckCircle className="h-4 w-4 flex-shrink-0 text-green-600" />
																<span className="truncate">
																	{w.balance} {unit}{" "}
																	{locale === "no" ? "på" : "at"}{" "}
																	{w.warehouseName}
																</span>
															</div>
														</SelectItem>
													))
												)}
											</SelectContent>
										</Select>
									</>
								)}
							</div>
						</div>

						{/* Velg varianter + Dokumentasjon buttons (right column inside green card) */}
						<div className="flex w-full shrink-0 flex-col gap-2 sm:w-auto sm:min-w-[180px]">
							{variants.length > 0 && (
								<Button
									type="button"
									variant="outline"
									className="h-auto w-full rounded-lg border-gray-200 bg-white px-3 py-1.5 text-xs font-normal text-black hover:bg-gray-50"
									onClick={() => {
										const el = document.getElementById("product-table-details");
										el?.scrollIntoView({ behavior: "smooth", block: "start" });
									}}>
									{locale === "no"
										? `Velg varianter (${variants.length})`
										: `Select variants (${variants.length})`}
								</Button>
							)}
							<ProductDocumentsDrawer
								columnAttributes={columnAttributes}
								selectedItemNumber={selectedItemNumber}
								firstItemNumber={firstItemNumber}
								locale={locale}
								name={name}
								productNumber={productNumber}
								imageUrl={imageUrl}
								application={application}
								gtin={gtin}
								variants={variants}
								profile={profile}
								isSapCustomer={isSapCustomer}
							/>
						</div>
					</div>

					{/* Price box (DevOps 4415 "Discounts visible") — shows gross,
						discount, surcharge and net per unit when the logged-in
						customer has a discount or the item has a surcharge.
						Falls back to the plain one-price layout otherwise, so
						items without either look exactly as before. */}
					{profile ? (
						(() => {
							const figures = priceBoxFromPrice(
								priceResponse,
								effectiveQuantity,
							);
							// Price not loaded yet: render the box with gross=0 so
							// layout doesn't jump; `loading` hides the number.
							const grossPricePerUnit =
								figures?.grossPrice ?? unitPrice ?? 0;
							const netPricePerUnit =
								figures?.netPricePerUnit ?? unitPrice ?? 0;
							return (
								<PriceBox
									grossPricePerUnit={grossPricePerUnit}
									netPricePerUnit={netPricePerUnit}
									discountPercent={figures?.discountPercent ?? 0}
									discountPerUnit={figures?.discountPerUnit ?? 0}
									surchargePerUnit={figures?.surchargePerUnit ?? 0}
									surchargeCode={figures?.surchargeCode}
									surchargeDescription={figures?.surchargeDescription}
									unit={unit}
									quantity={effectiveQuantity}
									step={multiple}
									min={multiple}
									onQuantityChange={(next) => {
										setQuantity(next);
										if (selectedItemNumber && onQuantityChange) {
											onQuantityChange(selectedItemNumber, next);
										}
									}}
									onIncrease={() => {
										const next = effectiveQuantity + multiple;
										setQuantity(next);
										if (selectedItemNumber && onQuantityChange) {
											onQuantityChange(selectedItemNumber, next);
										}
									}}
									onDecrease={() => {
										const next = Math.max(
											multiple,
											effectiveQuantity - multiple,
										);
										setQuantity(next);
										if (selectedItemNumber && onQuantityChange) {
											onQuantityChange(selectedItemNumber, next);
										}
									}}
									onAddToCart={handleAddToCart}
									adding={adding}
									loading={loadingPrice}
									addToCartDisabled={!selectedItemNumber}
									addToCartLabel={t("addToCart")}
									addingLabel={t("adding")}
									loadingPriceLabel={t("loadingPrice")}
									totalLabel={
										locale === "no"
											? "Totalpris eks. mva"
											: "Total excl. VAT"
									}
									leadingAccessory={
										selectedItemNumber ? (
											<AddToListButton
												itemNumber={selectedItemNumber}
												itemName={name}
												unit={unit}
												quantity={effectiveQuantity}
											/>
										) : null
									}
									locale={locale}
								/>
							);
						})()
					) : (
						<div
							className="flex items-center justify-center rounded-lg border bg-white px-4 py-6"
							style={{ borderColor: "#C1C4C2" }}>
							<p className="text-sm text-gray-500">
								<button
									type="button"
									className="text-[#009640] underline hover:text-[#005522]"
									onClick={() => setIsAuthOpen(true)}>
									Logg inn
								</button>{" "}
								for pris
							</p>
						</div>
					)}

					{/* KSU entry point for admin/superuser — add this product to
						a chosen KSU without leaving the detail page. Card returns
						null for non-privileged users. */}
					<AddToKsuCard
						productNumbers={productNumber ? [productNumber] : undefined}
						itemNumbers={selectedItemNumber ? [selectedItemNumber] : undefined}
						actionLabel={tk("addItem")}
					/>

					{contentDescription && (
						<div
							className="flex items-start gap-2 rounded-lg border px-4 py-3"
							style={{ borderColor: "#C1C4C2", backgroundColor: "#F8F9F8" }}>
							<Info className="mt-0.5 h-4 w-4 shrink-0 text-gray-500" />
							<p className="text-sm leading-snug text-black">
								<span className="font-semibold">
									{contentDescription.label}:
								</span>{" "}
								<span className="font-normal">{contentDescription.value}</span>
							</p>
						</div>
					)}
				</div>
			)}
		</div>
	);
}
