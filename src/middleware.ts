import { NextRequest, NextResponse } from "next/server";

const supportedLocales = ["en", "no"];

function redirectToLocale(request: NextRequest): NextResponse | null {
	const { pathname } = request.nextUrl;

	const hasLocale = supportedLocales.some(
		(locale) =>
			pathname === `/${locale}` || pathname.startsWith(`/${locale}/`),
	);

	if (!hasLocale) {
		const locale = "no";
		// Clone the incoming URL so we preserve `?…` and `#…`. Building via
		// `new URL(path, base)` here would drop the query on the way through
		// (path with no `?` overrides the base's search), which silently ate
		// `?itemNumber=` from search-result variant redirects.
		const redirectUrl = request.nextUrl.clone();
		redirectUrl.pathname = `/${locale}${pathname}`;
		return NextResponse.redirect(redirectUrl);
	}

	return null;
}

function rewriteProductUrls(request: NextRequest): NextResponse | null {
	const url = request.nextUrl.clone();
	const segments = url.pathname.split("/").filter(Boolean);

	if (segments.length < 2) return null;

	const [locale, ...rest] = segments;

	if (rest[0] === "__default") return null;

	// CASE 1: /locale/search/:productId
	if (rest[0] === "search" && rest.length === 2) {
		const [, productId] = rest;
		const filled = ["__default", "__default", "__default", productId];
		url.pathname = `/${locale}/${filled.join("/")}`;
		return NextResponse.rewrite(url);
	}

	// CASE 2: /locale/category[/subcategory]/productId (only if ID looks valid)
	if (rest.length === 2 || rest.length === 3) {
		const maybeProductId = rest.at(-1);
		// Detect SEO-slugged product IDs like
		// `P_AV101029xØreklokkeHellbergXstreamLD` emitted by BE's search
		// redirect — the real ID is only the `P_<letters><digits>` prefix,
		// everything after is a product name baked into the URL. Strip it
		// so the product page receives the clean ID that /columnAttributes
		// can resolve. The Norwegian `Ø` in the slug previously made this
		// URL fail the plain `[A-Za-z0-9_-]+` check and fall through to
		// the category page (empty render).
		const seoSluggedMatch = maybeProductId?.match(/^(P_[A-Za-z]*\d+)/);
		const cleanedProductId =
			seoSluggedMatch && seoSluggedMatch[1] !== maybeProductId
				? seoSluggedMatch[1]
				: maybeProductId;

		const isProductId = cleanedProductId
			? // P_ prefixed IDs with alphanumeric and special chars
				/^P_[A-Za-z0-9_-]+$/.test(cleanedProductId) ||
				// Pure numeric IDs
				/^\d+$/.test(cleanedProductId) ||
				// Prefixed IDs with optional hyphenated suffixes
				/^(AT|TR|VH|VS|US|GW|KN|KF|CW|GK|AV|JB|AU|AS|AK|VM|ZS)\d+(?:-[A-Za-z0-9]+)?$/i.test(
					cleanedProductId,
				) ||
				// Special p_rw format
				/^p_rw\d+$/i.test(cleanedProductId) ||
				// Digits + underscore + suffix (e.g. "1015_flenser"). BE's
				// search redirect for products like AV1010293 points at the
				// 3-segment category URL and uses this format for the leaf
				// slug. Without this pattern the URL falls through to the
				// category page and /columnAttributes is never called.
				/^\d+_[A-Za-z0-9_-]+$/.test(cleanedProductId)
			: false;

		if (isProductId && cleanedProductId) {
			const filled = [...rest];
			filled[filled.length - 1] = cleanedProductId; // strip SEO slug if present
			while (filled.length < 4) {
				filled.splice(filled.length - 1, 0, "__default");
			}
			url.pathname = `/${segments[0]}/${filled.join("/")}`;
			return NextResponse.rewrite(url);
		}
	}

	return null;
}

export default function middleware(request: NextRequest) {
	const localeRedirect = redirectToLocale(request);
	if (localeRedirect) return localeRedirect;

	const rewritten = rewriteProductUrls(request);
	if (rewritten) return rewritten;

	return NextResponse.next();
}

// Only apply to non-static, non-api, non-next routes.
//
// NOTE: the previous `.*\\..*` alternative excluded ANY path containing a
// dot anywhere, which 404'd legitimate product URLs whose IDs include a
// decimal point (e.g. `/no/search/P_FS10443-1.6`). We now exclude only
// paths ending in a known static-asset extension, so dotted product IDs
// still reach `rewriteProductUrls` and get mapped to the dynamic route.
export const config = {
	matcher: [
		"/((?!_next|favicon.ico|api|auth|.*\\.(?:css|js|mjs|map|png|jpe?g|svg|gif|webp|avif|ico|woff2?|ttf|eot|txt|xml|json|pdf)$).*)",
	],
};
