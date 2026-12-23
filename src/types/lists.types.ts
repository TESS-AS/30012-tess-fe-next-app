/** Shapes shared across the Mine lister feature. Mirrors the BE
 *  `/lists*` endpoints documented in 30011's listSwagger.ts on dev-branch
 *  as of 2026-12-23 — keep this in lock-step when BE evolves. */

export type ListVisibility = "private" | "customer";

/** Row shape returned by `GET /lists`. Items + createdBy are optional
 *  because the swagger doesn't list them, but the table shows both — we
 *  render "—" / 0 when absent so the page never crashes on an older BE. */
export interface ListSummary {
	listId: number;
	listName: string;
	customerNumber: string;
	description?: string;
	visibility: ListVisibility;
	createdAt: string;
	updatedAt: string;
	createdBy?: string;
	itemCount?: number;
}

/** A line as returned inside `GET /lists/{id}` → `listLineDetails`.
 *  Pricing fields mirror the product page (bug 4632 — no `costPrices`
 *  must ever leak from BE; FE never asks for them either). */
export interface ListLineDetail {
	listLineNumber: number;
	productNumber: string | null;
	itemNumber: string;
	quantity: number;
	unit: string;
	itemName: string;
	addedAt?: string;
	basePrice: number | null;
	basePriceTotal: number | null;
	flatDiscount: number | null;
	sum: number | null;
	unitPriceAfterDiscount: number | null;
	surCharge: number | null;
}

/** `GET /lists/{id}` top-level shape. `list` carries the metadata (plus
 *  `createdBy` which the summary endpoint omits). */
export interface ListDetail {
	list: {
		listId: number;
		listName: string;
		createdBy?: string;
		customerNumber: string;
		description?: string;
		visibility: ListVisibility;
		createdAt: string;
		updatedAt: string;
		companyNumber?: string;
		warehouseNumber?: string;
	};
	listLineDetails: ListLineDetail[];
}

/** Body for `POST /lists/{id}/items`. BE upserts quantity if the
 *  `itemNumber` already exists in the list — so FE never has to pre-check. */
export interface AddListItemInput {
	itemNumber: string;
	quantity: number;
	unit: string;
}

/** Body for `POST /lists`. `visibility` is always "private" today;
 *  "customer" is reserved for the (deferred) list-sharing story. */
export interface CreateListInput {
	customerNumber: string;
	listName: string;
	description?: string;
	visibility?: ListVisibility;
}

export interface UpdateListInput {
	listName?: string;
	description?: string;
	visibility?: ListVisibility;
	customerNumber?: string;
}

export interface UpdateListLineInput {
	quantity?: number;
	unit?: string;
}

/** Result shape returned by the FE-side "Legg alle i kurv" helper — BE
 *  has no single `addToCart` endpoint today, so the hook loops through
 *  `POST /cart/addLine` per line and collects which failed. */
export interface AddListToCartResult {
	added: ListLineDetail[];
	failed: {
		line: ListLineDetail;
		reason?: string;
	}[];
}
