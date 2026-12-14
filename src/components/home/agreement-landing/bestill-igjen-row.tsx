"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { useGetProfileData } from "@/hooks/useGetProfileData";
import { useAppContext } from "@/lib/appContext";
import { addToCart } from "@/services/carts.service";
import type { TopPurchasedProduct } from "@/hooks/useTopPurchasedProducts";
import { Loader2, Minus, Plus, ShoppingCart } from "lucide-react";
import { toast } from "react-toastify";

interface BestillIgjenRowProps {
	product: TopPurchasedProduct;
}

export function BestillIgjenRow({ product }: BestillIgjenRowProps) {
	const { data: profile } = useGetProfileData();
	const { setIsCartChanging, showCartNotification } = useAppContext();
	const [qty, setQty] = useState(1);
	const [isAdding, setIsAdding] = useState(false);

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
			<div className="min-w-0 flex-1">
				<p className="truncate text-sm font-medium text-[#0F1912]">
					{product.itemName}
				</p>
				<p className="truncate text-xs text-[#5A615D]">
					Varenr. {product.itemNumber}
				</p>
			</div>

			<div className="flex items-center gap-1 rounded-md border border-[#C1C4C2] bg-white px-1">
				<span className="px-1.5 text-xs text-[#5A615D]">
					{product.unit?.toLowerCase() || "stk"}
				</span>
				<button
					type="button"
					aria-label="Reduser antall"
					onClick={() => setQty((q) => Math.max(1, q - 1))}
					className="rounded p-1 text-[#5A615D] hover:text-[#0F1912] disabled:opacity-40"
					disabled={qty <= 1}>
					<Minus className="h-3.5 w-3.5" />
				</button>
				<span className="min-w-[1.5rem] text-center text-sm text-[#0F1912]">
					{qty}
				</span>
				<button
					type="button"
					aria-label="Øk antall"
					onClick={() => setQty((q) => q + 1)}
					className="rounded p-1 text-[#5A615D] hover:text-[#0F1912]">
					<Plus className="h-3.5 w-3.5" />
				</button>
			</div>

			<Button
				variant="greenSolid"
				size="sm"
				onClick={handleAdd}
				disabled={isAdding || !warehouseNumber}
				className="shrink-0 gap-1.5 text-xs">
				{isAdding ? (
					<Loader2 className="h-3.5 w-3.5 animate-spin" />
				) : (
					<ShoppingCart className="h-3.5 w-3.5" />
				)}
				Legg i kurv
			</Button>
		</div>
	);
}
