"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { useGetColumnAttributes } from "@/hooks/useGetColumnAttributes";
import { useGetProfileData } from "@/hooks/useGetProfileData";
import type { TopPurchasedProduct } from "@/hooks/useTopPurchasedProducts";
import { useAppContext } from "@/lib/appContext";
import { addToCart } from "@/services/carts.service";
import { formatNorwegianCurrency } from "@/utils/formatCurrency";
import { ImageOff, Loader2, Minus, Plus, ShoppingCart } from "lucide-react";
import { toast } from "react-toastify";

interface BestillIgjenRowProps {
	product: TopPurchasedProduct;
}

/** Pull the first image URL off the /columnAttributes response. Variant
 *  level (`data[itemNumber].mediaId[0]`) wins when present; falls back to
 *  product level (`data.productData.mediaId`). thumbnail_url is preferred
 *  — it's a smaller BE-resized asset meant for list views like this one. */
function resolveThumbnail(
	attrs: ReturnType<typeof useGetColumnAttributes>["data"],
	itemNumber: string,
): string | undefined {
	if (!attrs) return undefined;

	const itemEntry = attrs[itemNumber];
	if (itemEntry && typeof itemEntry === "object" && "mediaId" in itemEntry) {
		const variantMedia = itemEntry.mediaId?.[0];
		if (variantMedia) {
			return variantMedia.thumbnail_url || variantMedia.url;
		}
	}

	const productMedia = attrs.productData?.mediaId;
	if (productMedia) {
		return productMedia.thumbnail_url || productMedia.url;
	}

	return undefined;
}

export function BestillIgjenRow({ product }: BestillIgjenRowProps) {
	const { data: profile } = useGetProfileData();
	const { setIsCartChanging, showCartNotification } = useAppContext();
	const [qty, setQty] = useState(1);
	const [isAdding, setIsAdding] = useState(false);

	// /columnAttributes is a per-item call, fired once per row. React Query
	// isn't used by this hook so there's no dedupe across rows, but each
	// row only fires once on mount — fine for 10 Bestill-igjen rows.
	const { data: attrs, isLoading: isLoadingImage } = useGetColumnAttributes(
		product.itemNumber,
	);
	const thumbnailUrl = resolveThumbnail(attrs, product.itemNumber);

	const warehouseNumber = profile?.defaultWarehouseNumber
		? String(profile.defaultWarehouseNumber)
		: "";
	const companyNumber = profile?.defaultCompanyNumber
		? String(profile.defaultCompanyNumber)
		: "1";

	const handleAdd = async () => {
		if (isAdding || !warehouseNumber) return;
		setIsAdding(true);
		try {
			const response = await addToCart({
				productNumber: product.productNumber,
				itemNumber: product.itemNumber,
				quantity: qty,
				warehouseNumber,
				companyNumber,
				itemName: product.itemName,
			});
			if (response?.message === "Error adding to cart") {
				throw new Error(response.message);
			}
			setIsCartChanging((v) => !v);
			showCartNotification({
				itemName: product.itemName,
				itemNumber: product.itemNumber,
				quantity: qty,
			});
		} catch {
			toast.error("Kunne ikke legge i kurv");
		} finally {
			setIsAdding(false);
		}
	};

	return (
		<div className="flex items-center gap-4 border-b border-[#E5E7E6] py-3 last:border-b-0">
			<div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-md border border-[#E5E7E6] bg-[#F8F9F8]">
				{isLoadingImage ? (
					<div className="h-full w-full animate-pulse bg-[#E5E7E6]" />
				) : thumbnailUrl ? (
					// Not using next/image — BE serves image URLs from an arbitrary
					// host and configuring remotePatterns for every attribute host
					// is more friction than this little thumbnail is worth.
					// eslint-disable-next-line @next/next/no-img-element
					<img
						src={thumbnailUrl}
						alt=""
						className="h-full w-full object-contain"
					/>
				) : (
					<ImageOff
						className="h-5 w-5 text-[#C1C4C2]"
						aria-hidden
					/>
				)}
			</div>

			<div className="min-w-0 flex-1">
				<p className="truncate text-sm font-medium text-[#0F1912]">
					{product.itemName}
				</p>
				<p className="truncate text-xs text-[#5A615D]">
					Varenr. {product.itemNumber}
				</p>
			</div>

			<div className="flex shrink-0 items-center gap-3">
				<span className="text-sm text-[#0F1912]">
					{product.lastNetPrice > 0
						? formatNorwegianCurrency(product.lastNetPrice * qty)
						: "[pris]"}
				</span>

				<button
					type="button"
					aria-label="Reduser antall"
					onClick={() => setQty((q) => Math.max(1, q - 1))}
					disabled={qty <= 1}
					className="flex h-9 w-9 items-center justify-center rounded-md border border-[#C1C4C2] bg-white text-[#0F1912] transition-colors hover:border-[#009640] hover:bg-[#F0FCF2] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-[#C1C4C2] disabled:hover:bg-white">
					<Minus
						className="h-4 w-4"
						strokeWidth={2}
					/>
				</button>

				<span className="min-w-[1.5rem] text-center text-sm font-medium text-[#0F1912]">
					{qty}
				</span>

				<button
					type="button"
					aria-label="Øk antall"
					onClick={() => setQty((q) => q + 1)}
					className="flex h-9 w-9 items-center justify-center rounded-md border border-[#C1C4C2] bg-white text-[#0F1912] transition-colors hover:border-[#009640] hover:bg-[#F0FCF2]">
					<Plus
						className="h-4 w-4"
						strokeWidth={2}
					/>
				</button>

				<Button
					variant="greenSolid"
					onClick={handleAdd}
					disabled={isAdding || !warehouseNumber}
					className="shrink-0 gap-1.5">
					{isAdding ? (
						<Loader2 className="h-4 w-4 animate-spin" />
					) : (
						<ShoppingCart className="h-4 w-4" />
					)}
					Legg i kurv
				</Button>
			</div>
		</div>
	);
}
