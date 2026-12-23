import axiosClient from "@/services/axiosClient";
import type { CartLine } from "@/types/carts.types";
import type {
	AddListItemInput,
	AddListToCartResult,
	CreateListInput,
	ListDetail,
	ListLineDetail,
	ListSummary,
	UpdateListInput,
	UpdateListLineInput,
} from "@/types/lists.types";
import { AxiosError, type AxiosResponse } from "axios";

import { addToCart } from "./carts.service";

/** GET /lists — the user's lists for the active customer. Pass
 *  `itemNumber` to narrow to lists containing that item (replaces the
 *  PBI's `/lists/containing/{itemNumber}` idea in one endpoint). */
export async function getLists(itemNumber?: string): Promise<ListSummary[]> {
	try {
		const response: AxiosResponse<ListSummary[]> = await axiosClient.get(
			"/lists",
			{ params: itemNumber ? { itemNumber } : undefined },
		);
		return response.data ?? [];
	} catch (error) {
		console.error("Error fetching /lists:", error);
		return [];
	}
}

/** GET /lists/:listId — list metadata + lines with live pricing. */
export async function getList(listId: number): Promise<ListDetail | null> {
	try {
		const response: AxiosResponse<ListDetail> = await axiosClient.get(
			`/lists/${listId}`,
		);
		return response.data ?? null;
	} catch (error) {
		console.error(`Error fetching /lists/${listId}:`, error);
		return null;
	}
}

/** POST /lists — create a new list. BE requires customerNumber + listName +
 *  description + visibility; we default visibility to "private" to match
 *  the spec (customer-shared is reserved for a later PBI). */
export async function createList(
	input: CreateListInput,
): Promise<ListSummary | null> {
	try {
		const response = await axiosClient.post<ListSummary | ListSummary[]>(
			"/lists",
			{
				customerNumber: input.customerNumber,
				listName: input.listName,
				description: input.description ?? "",
				visibility: input.visibility ?? "private",
			},
		);
		const { data } = response;
		// BE swagger declares array-of-one; tolerate a bare object too.
		return Array.isArray(data) ? (data[0] ?? null) : (data ?? null);
	} catch (error) {
		console.error("Error creating list:", error);
		return null;
	}
}

/** PATCH /lists/:listId — rename / update description / visibility.
 *  BE requires at least one field. */
export async function updateList(
	listId: number,
	input: UpdateListInput,
): Promise<ListSummary | null> {
	try {
		const response = await axiosClient.patch<ListSummary | ListSummary[]>(
			`/lists/${listId}`,
			input,
		);
		const { data } = response;
		return Array.isArray(data) ? (data[0] ?? null) : (data ?? null);
	} catch (error) {
		console.error(`Error updating /lists/${listId}:`, error);
		return null;
	}
}

/** DELETE /lists/:listId. */
export async function deleteList(listId: number): Promise<boolean> {
	try {
		await axiosClient.delete(`/lists/${listId}`);
		return true;
	} catch (error) {
		console.error(`Error deleting /lists/${listId}:`, error);
		return false;
	}
}

/** POST /lists/:listId/items — bulk add items. If an itemNumber already
 *  exists in the list BE upserts quantity, so the FE never has to pre-check. */
export async function addItemsToList(
	listId: number,
	items: AddListItemInput[],
): Promise<ListLineDetail[]> {
	try {
		const response: AxiosResponse<ListLineDetail[]> = await axiosClient.post(
			`/lists/${listId}/items`,
			items,
		);
		return response.data ?? [];
	} catch (error) {
		console.error(`Error posting items to /lists/${listId}/items:`, error);
		return [];
	}
}

/** PATCH /lists/:listId/:listLineNumber — change quantity or unit. */
export async function updateListLine(
	listId: number,
	listLineNumber: number,
	input: UpdateListLineInput,
): Promise<boolean> {
	try {
		await axiosClient.patch(`/lists/${listId}/${listLineNumber}`, input);
		return true;
	} catch (error) {
		console.error(`Error patching /lists/${listId}/${listLineNumber}:`, error);
		return false;
	}
}

/** DELETE /lists/:listId/:listLineNumber — remove a single line. */
export async function deleteListLine(
	listId: number,
	listLineNumber: number,
): Promise<boolean> {
	try {
		await axiosClient.delete(`/lists/${listId}/${listLineNumber}`);
		return true;
	} catch (error) {
		console.error(`Error deleting /lists/${listId}/${listLineNumber}:`, error);
		return false;
	}
}

/** "Legg alle i kurv" — BE has no single `/lists/{id}/addToCart` endpoint,
 *  so the FE fetches the list and dispatches `POST /cart/addLine` per
 *  line, collecting successes + failures for the result dialog. Lines
 *  without a `productNumber` can't be added (the cart endpoint requires
 *  it) and are reported as failed. */
export async function addListToCart(
	listId: number,
	options: { companyNumber: string; warehouseNumber: string },
): Promise<AddListToCartResult> {
	const detail = await getList(listId);
	const result: AddListToCartResult = { added: [], failed: [] };
	if (!detail || detail.listLineDetails.length === 0) return result;

	for (const line of detail.listLineDetails) {
		if (!line.productNumber) {
			result.failed.push({ line, reason: "missing productNumber" });
			continue;
		}
		const cartLine: CartLine = {
			productNumber: line.productNumber,
			itemNumber: line.itemNumber,
			itemName: line.itemName,
			quantity: line.quantity,
			warehouseNumber: options.warehouseNumber,
			companyNumber: options.companyNumber,
		};
		try {
			const response = await addToCart(cartLine);
			// `addToCart` swallows Axios errors and returns a sentinel; detect
			// that shape so a BE failure counts as `failed`, not `added`.
			const failedSentinel =
				response?.message === "Error adding to cart" &&
				(response.data?.length ?? 0) === 0;
			if (failedSentinel) {
				result.failed.push({ line });
			} else {
				result.added.push(line);
			}
		} catch (error) {
			const reason =
				error instanceof AxiosError
					? (error.response?.data?.message ?? error.message)
					: undefined;
			result.failed.push({ line, reason });
		}
	}

	return result;
}
