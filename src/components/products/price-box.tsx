"use client";

import { type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import {
	Tooltip,
	TooltipContent,
	TooltipProvider,
	TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { formatNorwegianCurrency } from "@/utils/formatCurrency";
import { Info, Loader2, ShoppingCart } from "lucide-react";

import QuantityButtons from "../ui/quantity-buttons";

/**
 * PriceBox — DevOps 4415 "Discounts visible" (design B, Mathias-approved
 * 29 Nov). Renders one of four states:
 *
 *   1. Neither discount nor surcharge   → one price line, same as legacy box.
 *   2. Discount only                    → Bruttopris · Rabatt · Pris etter rabatt.
 *   3. Surcharge only                   → Pris · Råvaretillegg · Pris inkl. tillegg.
 *   4. Discount + surcharge             → Bruttopris · Rabatt · Råvaretillegg · Pris etter rabatt (inkl. råvaretillegg).
 *
 * Narrow boxes (<560 px) stack the price fields as rows and give the
 * "Legg i kurv" button its own full-width row. We gate on viewport
 * (`sm:` ≈ 640 px) rather than container queries — the product page's
 * price box tracks the viewport width closely enough for that to match
 * the design.
 *
 * `netPricePerUnit` already includes the discount but NOT the surcharge
 * — add `surchargePerUnit` locally for the final "pay-this" number, so
 * the total line shows what the customer actually pays. All prices
 * ex. VAT; the source of each figure is spelled out in
 * `priceBoxFromPrice.ts`.
 */

interface PriceBoxProps {
	grossPricePerUnit: number;
	netPricePerUnit: number;
	discountPercent: number;
	discountPerUnit: number;
	surchargePerUnit: number;
	surchargeCode?: string;
	surchargeDescription?: string;
	unit: string;
	quantity: number;
	step: number;
	min?: number;
	onQuantityChange: (next: number) => void;
	onIncrease: () => void;
	onDecrease: () => void;
	onAddToCart: () => void;
	adding?: boolean;
	loading?: boolean;
	addToCartDisabled?: boolean;
	addToCartLabel: string;
	addingLabel: string;
	loadingPriceLabel: string;
	totalLabel: string;
	/** Rendered immediately before the "Legg i kurv" button in both the
	 *  compact and full price-box layouts. Used by the product page to
	 *  slot in the "Lagre i mine lister" bookmark toggle. */
	leadingAccessory?: ReactNode;
	locale: string;
}

const qtyFmt = new Intl.NumberFormat("nb-NO", { maximumFractionDigits: 3 });

function perUnit(amount: number, unit: string): string {
	const u = unit?.toLowerCase() || "stk";
	return `${formatNorwegianCurrency(amount)}/${u}`;
}

function formatPercent(value: number): string {
	// Keep 0-1 decimal — "15 %" or "12,5 %".
	return `${qtyFmt.format(Math.round(value * 10) / 10)} %`;
}

// All fields share one neutral tone. The discount used to be red, but it is the
// customer's agreed price, not an error or a sale, so red sent the wrong signal.
type Field = {
	label: ReactNode;
	value: string;
};

export function PriceBox(props: PriceBoxProps) {
	const {
		grossPricePerUnit,
		netPricePerUnit,
		discountPercent,
		discountPerUnit,
		surchargePerUnit,
		surchargeCode,
		surchargeDescription,
		unit,
		quantity,
		step,
		min,
		onQuantityChange,
		onIncrease,
		onDecrease,
		onAddToCart,
		adding = false,
		loading = false,
		addToCartDisabled = false,
		addToCartLabel,
		addingLabel,
		loadingPriceLabel,
		totalLabel,
		leadingAccessory,
		locale,
	} = props;

	const hasDiscount = discountPercent > 0 && discountPerUnit > 0;
	const hasSurcharge = surchargePerUnit > 0;
	// Effective per-unit "pay-this" price: net price already has the
	// discount baked in by BE; we add the surcharge locally for the row
	// label and the total multiplier.
	const payPerUnit = netPricePerUnit + surchargePerUnit;
	const total = payPerUnit * quantity;

	const stepper = (
		<QuantityButtons
			quantity={quantity}
			allowInput
			step={step}
			min={min ?? step}
			unit={unit}
			onQuantityChange={onQuantityChange}
			onIncrease={onIncrease}
			onDecrease={onDecrease}
		/>
	);

	const totalBlock = (
		<div className="flex flex-col">
			<span className="text-xl leading-none font-semibold text-black">
				{loading ? loadingPriceLabel : formatNorwegianCurrency(total)}
			</span>
			<span className="mt-2 text-sm font-normal text-gray-500">
				{totalLabel}
			</span>
		</div>
	);

	const addButton = (full: boolean) => (
		<Button
			disabled={adding || addToCartDisabled}
			className={cn(
				"min-w-0 rounded-lg border-0 px-4 font-light hover:opacity-90 disabled:opacity-60",
				full && "w-full",
			)}
			onClick={onAddToCart}>
			{adding ? (
				<>
					<Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
					{addingLabel}
				</>
			) : (
				<>
					<ShoppingCart className="mr-1.5 h-4 w-4" />
					{addToCartLabel}
				</>
			)}
		</Button>
	);

	// ---------- State 1: plain (no discount, no surcharge) ----------
	if (!hasDiscount && !hasSurcharge) {
		return (
			<div
				className="flex flex-col gap-4 overflow-hidden rounded-lg border bg-white sm:flex-row sm:items-stretch sm:gap-0"
				style={{ borderColor: "#C1C4C2" }}>
				<div className="flex flex-1 flex-col justify-center px-4 py-3">
					<span className="text-xl leading-none font-semibold text-black">
						{loading ? loadingPriceLabel : perUnit(grossPricePerUnit, unit)}
					</span>
					<span className="mt-2 text-sm font-normal text-gray-500">
						{locale === "no" ? "Pris eks. mva" : "Price excl. VAT"}
					</span>
				</div>
				<div
					className="flex flex-1 items-center justify-center border-l px-4 py-3"
					style={{ borderColor: "#C1C4C2" }}>
					{stepper}
				</div>
				<div
					className="flex flex-[1.5] items-center justify-between gap-3 border-l px-4 py-3"
					style={{ borderColor: "#C1C4C2", backgroundColor: "#F8F9F8" }}>
					{totalBlock}
					<div className="flex items-center gap-2">
						{leadingAccessory}
						{addButton(false)}
					</div>
				</div>
			</div>
		);
	}

	// ---------- States 2-4: build the fields row dynamically ----------
	const fields: Field[] = [];
	fields.push({
		label: hasDiscount
			? locale === "no"
				? "Bruttopris"
				: "Gross price"
			: locale === "no"
				? "Pris"
				: "Price",
		value: perUnit(grossPricePerUnit, unit),
	});
	if (hasDiscount) {
		fields.push({
			label:
				locale === "no"
					? `Rabatt (${formatPercent(discountPercent)})`
					: `Discount (${formatPercent(discountPercent)})`,
			value: `−${perUnit(discountPerUnit, unit)}`,
		});
	}
	if (hasSurcharge) {
		const tooltipText = surchargeCode
			? `${surchargeDescription ?? ""} (${surchargeCode})`.trim()
			: surchargeDescription;
		fields.push({
			label: (
				<span className="inline-flex items-center gap-1">
					{locale === "no" ? "Råvaretillegg" : "Surcharge"}
					{tooltipText && (
						<TooltipProvider delayDuration={100}>
							<Tooltip>
								<TooltipTrigger asChild>
									<button
										type="button"
										aria-label={tooltipText}
										className="inline-flex text-gray-500">
										<Info className="h-3.5 w-3.5" />
									</button>
								</TooltipTrigger>
								<TooltipContent
									side="top"
									className="max-w-[240px] text-xs">
									{tooltipText}
								</TooltipContent>
							</Tooltip>
						</TooltipProvider>
					)}
				</span>
			),
			value: `+${perUnit(surchargePerUnit, unit)}`,
		});
	}

	const resultLabel = hasDiscount
		? locale === "no"
			? "Pris etter rabatt"
			: "Price after discount"
		: locale === "no"
			? "Pris inkl. tillegg"
			: "Price incl. surcharge";
	const resultNote =
		hasDiscount && hasSurcharge
			? locale === "no"
				? "inkl. råvaretillegg"
				: "incl. surcharge"
			: null;

	return (
		<div
			className="overflow-hidden rounded-lg border bg-white"
			style={{ borderColor: "#C1C4C2" }}>
			{/* Price fields row */}
			<div
				className="border-b"
				style={{ borderColor: "#C1C4C2", backgroundColor: "#F8F9F8" }}>
				{/* Desktop (≥ sm) — equal columns, right-most column highlights the net */}
				<div
					className="hidden sm:grid"
					style={{
						gridTemplateColumns: `repeat(${fields.length + 1}, minmax(0, 1fr))`,
					}}>
					{fields.map((f, i) => (
						<div
							key={i}
							className="flex flex-col gap-1 border-r px-4 py-3"
							style={{ borderColor: "#C1C4C2" }}>
							<span className="text-[13px] text-gray-500">{f.label}</span>
							<span
								className="text-base text-gray-700">
								{f.value}
							</span>
						</div>
					))}
					<div className="flex flex-col gap-1 px-4 py-3">
						<span className="text-[13px] font-semibold text-black">
							{resultLabel}
						</span>
						<span className="text-xl font-bold text-black">
							{perUnit(payPerUnit, unit)}
						</span>
						{resultNote && (
							<span className="text-xs text-gray-500">{resultNote}</span>
						)}
					</div>
				</div>

				{/* Mobile / narrow box — stacked rows with the final line separated */}
				<div className="flex flex-col gap-2 px-4 py-3 sm:hidden">
					{fields.map((f, i) => (
						<div
							key={i}
							className="flex justify-between text-sm text-gray-700">
							<span>{f.label}</span>
							<span>{f.value}</span>
						</div>
					))}
					<div
						className="h-px"
						style={{ backgroundColor: "#C1C4C2" }}
					/>
					<div className="flex items-baseline justify-between">
						<span className="text-sm font-semibold text-black">
							{resultLabel}
						</span>
						<span className="text-xl font-bold text-black">
							{perUnit(payPerUnit, unit)}
						</span>
					</div>
					{resultNote && (
						<span className="-mt-1 text-right text-xs text-gray-500">
							{resultNote}
						</span>
					)}
				</div>
			</div>

			{/* Quantity + total + button */}
			<div className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
				<div className="flex items-center justify-between sm:contents">
					{stepper}
					<div className="sm:hidden">{totalBlock}</div>
				</div>
				<div className="hidden items-center gap-4 sm:flex">
					{totalBlock}
					<div className="flex items-center gap-2">
						{leadingAccessory}
						{addButton(false)}
					</div>
				</div>
				<div className="flex items-center gap-2 sm:hidden">
					{leadingAccessory}
					{addButton(true)}
				</div>
			</div>
		</div>
	);
}
