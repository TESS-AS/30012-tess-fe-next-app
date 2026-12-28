"use client";

import { cn } from "@/lib/utils";
import type { Category } from "@/types/categories.types";
import Link from "next/link";
import { useParams, useSelectedLayoutSegments } from "next/navigation";

interface SubcategoryChipsProps {
	parentSlug: string;
	subcategories: Category[];
}

/** PBI 4908: subcategory chips under the category heading
 *  (Hydraulikkslanger artboard — "Ferdigmonterte slanger · Hydraulikkslanger
 *  · Høytrykk vaskeslanger · …"). Pure navigation — each chip links to
 *  `/{parentSlug}/{subSlug}`, with the active subcategory highlighted. */
export function SubcategoryChips({
	parentSlug,
	subcategories,
}: SubcategoryChipsProps) {
	const segments = useSelectedLayoutSegments();
	const activeSlug =
		segments.length > 1 ? decodeURIComponent(segments[segments.length - 1]) : null;

	if (!subcategories || subcategories.length === 0) return null;

	return (
		<nav
			aria-label="Underkategorier"
			className="mb-4 flex flex-wrap gap-2">
			{subcategories.map((sub) => {
				const isActive = sub.slug === activeSlug;
				return (
					<Link
						key={sub.slug}
						href={`/${parentSlug}/${sub.slug}`}
						className={cn(
							"inline-flex items-center rounded-md border px-3 py-1.5 text-[13px] leading-[18px] transition-colors",
							isActive
								? "border-[#005222] bg-[#005222] text-white"
								: "border-[#C1C4C2] bg-white text-[#0F1912] hover:border-[#009640]",
						)}>
						{sub.name}
					</Link>
				);
			})}
		</nav>
	);
}
