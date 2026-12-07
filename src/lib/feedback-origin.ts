/**
 * Maps a pathname to a stable "origin" label for feedback analytics.
 *
 * The label is human-readable (goes into the feedback email + payload) and
 * also useful as a bucket for metrics ("1 feedback from shopping cart, 1
 * from product page …"). Keep labels Norwegian since that's what support
 * reads; `code` stays stable English for aggregation.
 */

export interface FeedbackOrigin {
	/** Stable identifier for metrics (never shown to users). */
	code: string;
	/** Label for the email + UI. */
	label: string;
	/** Raw pathname at submit time, locale segment stripped. */
	path: string;
}

const LOCALE_PREFIXES = ["/no", "/en"];

function stripLocale(pathname: string): string {
	for (const p of LOCALE_PREFIXES) {
		if (pathname === p) return "/";
		if (pathname.startsWith(`${p}/`)) return pathname.slice(p.length) || "/";
	}
	return pathname || "/";
}

/** Longest-match first so `/profile/ordre/:id` wins over `/profile`. */
const ROUTES: Array<{ match: RegExp; code: string; label: string }> = [
	{ match: /^\/checkout(\/|$)/, code: "checkout", label: "Kasse" },
	{ match: /^\/cart\/history(\/|$)/, code: "order-history", label: "Ordrehistorikk" },
	{ match: /^\/cart(\/|$)/, code: "cart", label: "Handlekurv" },
	{ match: /^\/punchout(\/|$)/, code: "punchout", label: "Punchout" },
	{
		match: /^\/profile\/ordre(\/|$)/,
		code: "order-confirmation",
		label: "Ordrebekreftelse",
	},
	{ match: /^\/profile(\/|$)/, code: "customer-pages", label: "Kundesider" },
	{ match: /^\/alle-kategorier(\/|$)/, code: "categories", label: "Kategorier" },
	{ match: /^\/faq(\/|$)/, code: "faq", label: "Kundeservice (FAQ)" },
	{ match: /^\/about(\/|$)/, code: "customer-service", label: "Kundeservice" },
	{ match: /^\/legal(\/|$)/, code: "customer-service", label: "Kundeservice" },
	{
		match: /^\/hose-configurator(\/|$)/,
		code: "hose-configurator",
		label: "Slangekonfigurator",
	},
	{ match: /^\/welcome(\/|$)/, code: "welcome", label: "Velkommen" },
	{ match: /^\/$/, code: "landing", label: "Forside" },
];

/** Detect the deepest route pattern a pathname matches. The product route is
 *  identified by the 4-segment category/subcategory/segment/product shape —
 *  anything shorter that's category-like counts as a category page. */
function matchRoute(stripped: string): { code: string; label: string } {
	for (const r of ROUTES) {
		if (r.match.test(stripped)) return { code: r.code, label: r.label };
	}
	// Dynamic category/product fallthrough — anything under the root that's
	// not caught above is a product list or detail page. Last URL segment
	// starts with `P_` → product detail; otherwise category/sub/segment.
	const segments = stripped.split("/").filter(Boolean);
	if (segments.length >= 4) {
		return { code: "product-detail", label: "Produktside" };
	}
	if (segments.length >= 1) {
		return { code: "category", label: "Kategoriside" };
	}
	return { code: "unknown", label: "Ukjent side" };
}

export function getFeedbackOrigin(pathname: string | null): FeedbackOrigin {
	const path = stripLocale(pathname ?? "/");
	const { code, label } = matchRoute(path);
	return { code, label, path };
}
