export interface IProductSearch {
	itemVariantCount: number;
	productName: string;
	productNumber: string;
	itemNumber?: string | null;
	thumbnail: string;
	itemName?: string | null;
	attribute1?: string | null;
	attribute2?: string | null;
	redirect?: string | null;
	redirectType?: string | null;
	ranking?: number | null;
	inStock?: boolean;
}

export const VARIANT_REDIRECT_TYPES = new Set([
	"itemNumber",
	"sap",
	"gtin",
	"skf",
	"supplier",
	"name",
]);

export type ISuggestions = string;

export interface ISearchList {
	product: SearchArray[];
	page: number;
	totalPages: number;
}

export interface SearchArray {
	productNumber: string;
	productName: string;
	media_m: string;
}

export interface SearchCategory {
	categoryNumber?: string;
	depth?: number;
	slug?: string[];
	name: string;
	productVariantCount: number;
}

export interface SearchResponse {
	suggestions: ISuggestions[];
	productRes: IProductSearch[];
	categories: SearchCategory[];
	numberOfHits?: number;
}

/** One discount / price-method candidate inside `methodMatches`. BE ships
 *  the object keyed by rule name (e.g. `kgvg_discount`) with the winner
 *  identified by `bestSource`. `type` is e.g. "percentage discount". */
export interface PriceMethodMatch {
	type: string;
	value: number;
	price: number;
	[extra: string]: unknown;
}

export interface PriceResponse {
	itemNumber: string;
	warehouseNumber: string;
	quantity: number;
	basePrice: number;
	basePriceTotal: number;
	quantityPrice: number;
	/** BE's price-rule candidates. Shape in production (tested 2026-11-29) is
	 *  an object keyed by rule name — the winning entry is at
	 *  `methodMatches[bestSource]`. Older swagger documented an array; keep
	 *  the type permissive for defensive consumers. */
	methodMatches: Record<string, PriceMethodMatch> | PriceMethodMatch[] | Record<string, unknown>;
	bestPrice: number;
	bestSource: string;
	surCharge: number;
	/** Human-readable surcharge label, e.g. "Råvaretillegg ulegerte elektroder". */
	surchargeDescription?: string;
	/** Internal surcharge code, e.g. "SV150". */
	surchargeCode?: string;
	flatDiscount: number;
}
