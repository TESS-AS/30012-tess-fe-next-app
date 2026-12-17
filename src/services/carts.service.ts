import {
	ArchiveCartResponse,
	CartLine,
	CartResponse,
	CartKitResponse,
	WarehouseBatch,
} from "@/types/carts.types";
import { AxiosResponse } from "axios";

import axiosClient from "./axiosClient";

export async function getCart(): Promise<CartKitResponse> {
	try {
		const url = `/cart`;
		const response: AxiosResponse<CartKitResponse> = await axiosClient.get(url);
		return response.data;
	} catch (error) {
		console.error("Error loading cart", error);
		return {
			cartKit: [],
			cart: [],
		};
	}
}

export async function addToCart(cartLine: CartLine): Promise<CartResponse> {
	try {
		const url = `/cart/addLine`;
		const response: AxiosResponse<CartResponse> = await axiosClient.post(
			url,
			cartLine,
		);
		return response.data;
	} catch (error) {
		console.error("Error adding to cart", error);
		return {
			message: "Error adding to cart",
			data: [],
		};
	}
}

export async function removeFromCart(
	id: number | string,
): Promise<CartResponse> {
	try {
		const url = `/cart/deleteLine/${id}`;
		const response: AxiosResponse<CartResponse> = await axiosClient.delete(url);
		return response.data;
	} catch (error) {
		console.error("Error removing from cart", error);
		return {
			message: "Error removing from cart",
			data: [],
		};
	}
}

export type UpdateCartLineBody = {
	itemNumber: string;
	quantity?: number;
	warehouseNumber?: string;
	companyNumber?: string;
	s1Id?: number;
	s2Id?: number;
	hoseLengthMm?: number;
	hoseItemNumber?: string;
	/** Free-text extra info about the equipment this hose belongs to.
	 *  Edited in the "Posisjon og detaljer" panel, persisted on the cart
	 *  line via PATCH /cart/updateLine. */
	equipmentDetail?: string;
	/** Physical placement of the hose on the equipment. Same persistence
	 *  path as `equipmentDetail`. Optional per spec. */
	placement?: string;
	/** Whether the hose is loose vs fixed-mounted. Set from the position
	 *  panel; semantics + default pending the 24 Mar Lier workshop. */
	isLoose?: boolean;
	/** 4705: protection on an assembled hose. Needs BE support on /cart/updateLine. */
	spiralGuard?: boolean;
	protectionSleeve?: boolean;
	heatFireProtection?: boolean;
};

export async function updateCart(
	cartLineId: number,
	payload: UpdateCartLineBody,
): Promise<CartLine[]> {
	try {
		return await patchCartLine(cartLineId, payload);
	} catch (error) {
		console.error("Error updating cart", error);
		return [];
	}
}

export async function updateCartLine(
	cartLineId: number,
	payload: UpdateCartLineBody,
): Promise<CartLine[]> {
	return patchCartLine(cartLineId, payload);
}

async function patchCartLine(
	cartLineId: number,
	payload: UpdateCartLineBody,
): Promise<CartLine[]> {
	const url = `/cart/updateLine/${cartLineId}`;
	const response: AxiosResponse<CartLine[]> = await axiosClient.patch(
		url,
		payload,
	);
	return response.data;
}

export async function archiveCart(): Promise<{ message: string }> {
	try {
		const url = `/cart/archiveCart/`;
		const response: AxiosResponse<{ message: string }> =
			await axiosClient.post(url);
		return response.data;
	} catch (error) {
		console.error("Error archiving cart", error);
		return { message: "Error archiving cart" };
	}
}

export async function getArchiveCart(
	page: number = 1,
	pageSize: number = 9,
	order: string = "desc",
): Promise<ArchiveCartResponse> {
	try {
		const params = new URLSearchParams();
		params.append("page", page.toString());
		params.append("pageSize", pageSize.toString());
		params.append("order", order);

		const url = `/cart/archiveCart/${params.toString() ? `?${params.toString()}` : ""}`;

		const response: AxiosResponse<ArchiveCartResponse> =
			await axiosClient.get(url);
		return response.data;
	} catch (error) {
		console.error("Error getting archive cart", error);
		return {
			currentPage: 0,
			totalPages: 0,
			data: [],
		};
	}
}

export async function updateWarehouseForCart({
	warehouseNumber,
	companyNumber,
	cartLines,
}: {
	warehouseNumber: string;
	companyNumber: string;
	cartLines: number[];
}): Promise<{ message: string }> {
	try {
		const url = `/cart/updateWarehouse`;
		const response: AxiosResponse<{ message: string }> = await axiosClient.put(
			url,
			{
				warehouseNumber,
				companyNumber,
				cartLines,
			},
		);
		return response.data;
	} catch (error) {
		console.error("Error updating warehouse", error);
		return { message: "Error updating warehouse" };
	}
}

export async function getItemBalanceArray(
	itemNumber: string[],
): Promise<WarehouseBatch[]> {
	try {
		const url = `/item/balance/array`;
		const response = await axiosClient.post(url, {
			itemNumber,
		});
		return response.data;
	} catch (error) {
		console.error("Error getting item balance array", error);
		return [];
	}
}

interface CartKitItem {
	hexagonId: number;
	quantity: number;
	warehouseNumber: string;
	companyNumber: string;
}

export async function postCartKit(items: CartKitItem[]): Promise<CartLine[]> {
	try {
		const url = `/cart/cartKit`;
		const response: AxiosResponse<CartLine[]> = await axiosClient.post(
			url,
			items,
		);
		return response.data;
	} catch (error) {
		console.error("Error loading cart kit", error);
		return [];
	}
}

export async function clearCart(): Promise<{ message: string }> {
	try {
		const url = `/cart/clear`;
		const response: AxiosResponse<{ message: string }> =
			await axiosClient.post(url);
		return response.data;
	} catch (error) {
		console.error("Error clearing cart", error);
		return { message: "Error clearing cart" };
	}
}
