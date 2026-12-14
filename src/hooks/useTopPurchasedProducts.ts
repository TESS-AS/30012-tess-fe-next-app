import { useMemo } from "react";

import { useOrderHistory } from "@/hooks/useOrderHistory";
import type { OrderLine } from "@/types/orderHistory.types";

export interface TopPurchasedProduct {
	productNumber: string;
	itemNumber: string;
	itemName: string;
	unit: string;
	/** Summed quantity across all orders in the window. */
	totalQuantity: number;
	/** Number of distinct orders this item appeared on — used as a tiebreak
	 *  when two items have the same totalQuantity. */
	orderCount: number;
	/** Most-recent net price seen for this item. Design shows price-per-row,
	 *  so we surface the latest one we saw rather than averaging. */
	lastNetPrice: number;
}

interface UseTopPurchasedProductsResult {
	products: TopPurchasedProduct[];
	isLoading: boolean;
}

/** Fetches recent order history for a customer and aggregates line items by
 *  itemNumber to surface what they've bought most. No BE endpoint exists for
 *  this — we page through orders ourselves and sum FE-side. One page of 100
 *  orders is enough headroom for a 90-day window given typical TESS volumes;
 *  bump `pageSize` or add paging if a customer is hitting the ceiling. */
export function useTopPurchasedProducts(
	customerNumber: string | undefined,
	options: { limit?: number; enabled?: boolean } = {},
): UseTopPurchasedProductsResult {
	const { limit = 10, enabled = true } = options;

	const { orders, isLoading } = useOrderHistory(
		customerNumber ?? "",
		"",
		1,
		100,
		undefined,
		enabled && !!customerNumber,
		false,
	);

	const products = useMemo(() => {
		if (!orders?.length) return [];

		const windowStart = Date.now() - 90 * 24 * 60 * 60 * 1000;
		const byItem = new Map<string, TopPurchasedProduct>();

		for (const order of orders) {
			const orderTime = new Date(order.date).getTime();
			if (!Number.isFinite(orderTime) || orderTime < windowStart) continue;

			for (const line of order.items ?? []) {
				if (!line.itemNumber || line.lineStatus === 0) continue;
				if (!Number.isFinite(line.quantity) || line.quantity <= 0) continue;

				const existing = byItem.get(line.itemNumber);
				if (existing) {
					existing.totalQuantity += line.quantity;
					existing.orderCount += 1;
					// Keep the most-recent price we saw. `orders` comes back
					// newest-first from BE, so first-seen is latest.
					existing.lastNetPrice ||= line.netPrice;
				} else {
					byItem.set(line.itemNumber, buildEntry(line));
				}
			}
		}

		return [...byItem.values()]
			.sort(
				(a, b) =>
					b.totalQuantity - a.totalQuantity ||
					b.orderCount - a.orderCount,
			)
			.slice(0, limit);
	}, [orders, limit]);

	return { products, isLoading };
}

function buildEntry(line: OrderLine): TopPurchasedProduct {
	return {
		productNumber: line.productNumber,
		itemNumber: line.itemNumber,
		itemName: line.itemName,
		unit: line.unit,
		totalQuantity: line.quantity,
		orderCount: 1,
		lastNetPrice: line.netPrice,
	};
}
