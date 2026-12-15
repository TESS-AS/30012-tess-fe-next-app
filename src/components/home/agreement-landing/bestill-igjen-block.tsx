"use client";

import { Skeleton } from "@/components/ui/skeleton";
import { useTopPurchasedProducts } from "@/hooks/useTopPurchasedProducts";

import { BestillIgjenRow } from "./bestill-igjen-row";

interface BestillIgjenBlockProps {
	customerNumber: string;
}

export function BestillIgjenBlock({ customerNumber }: BestillIgjenBlockProps) {
	const { products, isLoading } = useTopPurchasedProducts(customerNumber, {
		limit: 10,
	});

	return (
		<section
			aria-labelledby="bestill-igjen-heading"
			className="rounded-lg border border-[#C1C4C2] bg-white p-5">
			<header className="mb-3">
				<h2
					id="bestill-igjen-heading"
					className="text-xl font-bold text-[#0F1912]">
					Bestill igjen
				</h2>
				<p className="text-sm text-[#5A615D]">
					Det dere har kjøpt mest de siste 90 dagene
				</p>
			</header>

			{isLoading ? (
				<div className="flex flex-col gap-3">
					{Array.from({ length: 5 }).map((_, i) => (
						<Skeleton
							key={i}
							className="h-12 w-full"
						/>
					))}
				</div>
			) : products.length === 0 ? (
				<p className="py-6 text-center text-sm text-[#5A615D]">
					Ingen kjøpshistorikk de siste 90 dagene. Favorittene dine dukker
					opp her når dere begynner å bestille.
				</p>
			) : (
				<div className="flex flex-col">
					{products.map((product) => (
						<BestillIgjenRow
							key={product.itemNumber}
							product={product}
						/>
					))}
				</div>
			)}
		</section>
	);
}
