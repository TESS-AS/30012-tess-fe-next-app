import type { PriceMethodMatch, PriceResponse } from "@/types/search.types";

/**
 * Maps a `PriceResponse` (from `/item/price/…`) + a quantity to the
 * per-unit figures the PriceBox renders.
 *
 * Per-spec (DevOps 4415, 2026-11-29 BE contract):
 *  - Bruttopris = `basePrice` (already per unit).
 *  - Rabatt % = winning method's `value` when `type === "percentage discount"`,
 *    else derived from `flatDiscount / basePriceTotal × 100`.
 *  - Rabatt kr = `flatDiscount / quantity` (BE ships the total discount
 *    across the requested qty, we render per unit).
 *  - Pris etter rabatt = `bestPrice / quantity`.
 *  - Show the discount row only when `bestSource !== "base"` AND
 *    `flatDiscount > 0`. Any other state renders the plain box.
 *
 * `methodMatches` shape: production is an object keyed by rule name
 * (`methodMatches[bestSource]`). Older swagger documented an array —
 * handled defensively.
 */
export interface PriceBoxFigures {
	grossPrice: number;
	discountPercent: number;
	discountPerUnit: number;
	netPricePerUnit: number;
	surchargePerUnit: number;
	surchargeCode?: string;
	surchargeDescription?: string;
}

function extractWinner(
	methodMatches: PriceResponse["methodMatches"],
	bestSource: string,
): PriceMethodMatch | null {
	if (!methodMatches || !bestSource) return null;
	// Object-keyed shape (production): methodMatches[bestSource].
	if (!Array.isArray(methodMatches)) {
		const candidate = (methodMatches as Record<string, unknown>)[bestSource];
		if (candidate && typeof candidate === "object") {
			return candidate as PriceMethodMatch;
		}
		return null;
	}
	// Array shape (older swagger): find by type or source key.
	return (
		(methodMatches as PriceMethodMatch[]).find(
			(m) => m?.type === bestSource,
		) ?? null
	);
}

export function priceBoxFromPrice(
	price: PriceResponse | null | undefined,
	quantity: number,
): PriceBoxFigures | null {
	if (!price) return null;
	const safeQty = quantity > 0 ? quantity : 1;

	const grossPrice = price.basePrice ?? 0;
	const flatDiscount = price.flatDiscount ?? 0;
	const basePriceTotal = price.basePriceTotal ?? grossPrice * safeQty;
	const bestPrice = price.bestPrice ?? grossPrice * safeQty;
	const bestSource = price.bestSource ?? "base";

	// Gate: no discount row unless BE confirms a non-base winner AND a
	// positive flat discount. This matches the spec exactly and prevents
	// zero-discount rows showing up on items with a base-only price.
	const hasDiscount = bestSource !== "base" && flatDiscount > 0;

	let discountPercent = 0;
	if (hasDiscount) {
		const winner = extractWinner(price.methodMatches, bestSource);
		if (
			winner &&
			typeof winner.value === "number" &&
			typeof winner.type === "string" &&
			winner.type.toLowerCase().includes("percentage")
		) {
			discountPercent = winner.value;
		} else if (basePriceTotal > 0) {
			// Flat discount: derive the percent so the label stays accurate.
			discountPercent = (flatDiscount / basePriceTotal) * 100;
		}
	}

	const discountPerUnit = hasDiscount ? flatDiscount / safeQty : 0;
	const netPricePerUnit = hasDiscount ? bestPrice / safeQty : grossPrice;
	const surchargePerUnit =
		price.surCharge && price.surCharge > 0 ? price.surCharge : 0;

	return {
		grossPrice,
		discountPercent,
		discountPerUnit,
		netPricePerUnit,
		surchargePerUnit,
		surchargeCode: price.surchargeCode,
		surchargeDescription: price.surchargeDescription,
	};
}
