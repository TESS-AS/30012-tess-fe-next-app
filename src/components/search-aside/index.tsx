"use client";

import { Search, Folder } from "lucide-react";
import { useTranslations } from "next-intl";

export type Suggestion = string;
export type CategoryLink = {
	id: string | number;
	name: string;
	count: number;
	slug?: string[]; // Optional slug array for building URLs
	parents?: string[]; // Names of the parent categories, root first (4840)
};

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const highlightMatch = (text: string, query: string) => {
	const q = query.trim();
	if (!q) return text;
	const re = new RegExp(`(${escapeRe(q)})`, "gi");
	return text.split(re).map((part, i) =>
		part.toLowerCase() === q.toLowerCase() ? (
			<span
				key={i}
				className="font-bold text-[#009640]">
				{part}
			</span>
		) : (
			<span key={i}>{part}</span>
		),
	);
};

export default function SearchAside({
	suggestions,
	categories,
	query,
	onPick,
	maxCategories = 5,
	buildSuggestionHref = (suggestion) =>
		`/search?query=${encodeURIComponent(suggestion)}`,
	buildCategoryHref = (c) => {
		// If slug array is available, use it to build the URL
		if (c.slug && Array.isArray(c.slug) && c.slug.length > 0) {
			return `/${c.slug.join("/")}`;
		}
		// Fallback to old behavior
		return `/category/${encodeURIComponent(c.name.toLowerCase().replace(/\s+/g, "-"))}`;
	},
}: {
	suggestions: Suggestion[];
	categories: CategoryLink[];
	query: string;
	onPick: (href: string) => void;
	maxCategories?: number;
	buildSuggestionHref?: (s: Suggestion) => string;
	buildCategoryHref?: (c: CategoryLink) => string;
}) {
	const t = useTranslations();

	return (
		<div className="space-y-5">
			<div>
				<h4 className="mb-1.5 px-2 text-xs font-bold tracking-[0.08em] text-[#4A524D] uppercase">
					{t("Search.suggestions")}
				</h4>
				{suggestions?.length ? (
					<ul className="space-y-1">
						{suggestions.map((suggestion, idx) => {
							const href = buildSuggestionHref(suggestion);
							return (
								<li key={`${suggestion}-${idx}`}>
									<button
										type="button"
										onClick={() => onPick(href)}
										title={suggestion}
										className="flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-[15px] text-[#0F1912] hover:bg-white">
										<Search className="h-4 w-4 shrink-0 text-[#4A524D]" />
										<span className="min-w-0 flex-1 truncate">
											{highlightMatch(suggestion, query)}
										</span>
									</button>
								</li>
							);
						})}
					</ul>
				) : (
					<p className="py-1 text-sm text-gray-500">
						{t("Search.noSuggestions")}
					</p>
				)}
			</div>

			<div>
				<h4 className="mb-1.5 px-2 text-xs font-bold tracking-[0.08em] text-[#4A524D] uppercase">
					{t("Search.categories")}
				</h4>
				{categories?.length ? (
					<ul className="space-y-1">
						{(categories.length > maxCategories
							? categories.slice(0, maxCategories)
							: categories
						).map((cat) => {
							const href = buildCategoryHref(cat);
							// 4840: show the category's own name with its parent path,
							// not the top-level slug repeated for every hit.
							const parentPath = (cat.parents ?? []).join(" › ");
							return (
								<li key={cat.id}>
									<button
										type="button"
										onClick={() => onPick(href)}
										title={`"${query}" i ${cat.name}`}
										className="flex w-full items-start gap-2.5 rounded-md px-2 py-1.5 text-left text-[#0F1912] hover:bg-white">
										<Folder className="mt-0.5 h-4 w-4 shrink-0 text-[#4A524D]" />
										<span className="min-w-0 flex-1">
											<span className="block truncate text-[15px] font-semibold">
												{cat.name}
											</span>
											{parentPath && (
												<span className="block truncate text-[13px] text-[#4A524D]">
													{parentPath}
												</span>
											)}
										</span>
									</button>
								</li>
							);
						})}
					</ul>
				) : (
					<p className="py-1 text-sm text-gray-500">
						{t("Search.noProductsFound")}
					</p>
				)}
			</div>
		</div>
	);
}
