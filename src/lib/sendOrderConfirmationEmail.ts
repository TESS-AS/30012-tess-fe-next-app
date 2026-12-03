import {
	buildOrderConfirmationEmailHtml,
	buildOrderConfirmationEmailSubject,
} from "@/lib/email-templates";
import axiosClient from "@/services/axiosClient";
import { AddressFormState } from "@/types/address";
import { CartKitResponse } from "@/types/carts.types";
import { OrderResponse } from "@/types/orders.types";
import { DefaultAddress } from "@/types/user.types";

interface PlacerAddressShape {
	street: string;
	houseNumber: string;
	extraInfo: string;
	postalCode: string;
	city: string;
}

interface ContactInfo {
	firstName: string;
	lastName: string;
	email: string;
	phone: string;
}

interface OrderTotals {
	totalPrice: number;
	rabatterTotalPrice: number;
	surChargeTotalPrice: number;
	orderSummaryTotalPriceFinal: number;
}

interface SendOrderConfirmationEmailParams {
	orderResponse: OrderResponse;
	contactPerson: ContactInfo;
	paymentMethod: string;
	showVat: boolean;
	cartItems: CartKitResponse | undefined;
	calculatedPrices: Record<string, number>;
	cartKitTotals: Record<string, number>;
	totals: OrderTotals;
	placerAddress: PlacerAddressShape | null;
	updatedAddress?: AddressFormState | null;
	selectedAddress?: DefaultAddress;
	/** Used to look up the fulfilling warehouse's email so it can be CC'd. */
	warehouseNumber?: string;
	companyNumber?: string | number;
	/** When present, BE overrides `toEmail` with the placer's address instead
	 *  of the approver's. Only set for requisition checkouts — direct orders
	 *  leave this undefined so the approver (buyer) receives the confirmation
	 *  as usual. */
	requisitionId?: number;
	/** Placer reference to render as "Referanse" on the email. Sourced from
	 *  the submitted order's `salesOrderLines[0].accountPart4` (set to the
	 *  placer's userId in useCheckoutOrderData). Empty string is treated as
	 *  "no reference" and the row is omitted. */
	reference?: string;
}

/**
 * Look up the fulfilling warehouse's email so we can CC it on the order
 * confirmation. BE narrows to the exact (warehouseNumber, companyNumber) row
 * server-side and returns it inside `data`.
 */
async function fetchWarehouseEmail(
	warehouseNumber: string,
	companyNumber: string | number,
): Promise<string | null> {
	try {
		const response = await axiosClient.get<
			Array<{ email?: string | null }>
		>("/warehouse/getAllCustomerWarehouse", {
			params: { warehouseNumber, companyNumber },
		});

		const email = response.data?.[0]?.email?.trim();
		return email ? email : null;
	} catch (err) {
		console.warn("Failed to look up warehouse email for CC", err);
		return null;
	}
}

function buildFallbackAddressLines(
	placerAddress: PlacerAddressShape | null,
	updatedAddress: AddressFormState | null | undefined,
	selectedAddress: DefaultAddress | undefined,
): string[] {
	if (placerAddress) {
		return [
			`${placerAddress.street} ${placerAddress.houseNumber}`.trim(),
			placerAddress.extraInfo,
			[placerAddress.postalCode, placerAddress.city].filter(Boolean).join(" "),
		];
	}
	if (updatedAddress) {
		return [
			`${updatedAddress.street ?? ""} ${updatedAddress.houseNumber ?? ""}`.trim(),
			updatedAddress.extraInfo ?? "",
			[updatedAddress.postalCode, updatedAddress.city].filter(Boolean).join(" "),
		];
	}
	if (selectedAddress) {
		return [
			[selectedAddress.addressLine1, selectedAddress.addressLine2]
				.filter(Boolean)
				.join(" "),
			selectedAddress.addressLine3,
			[selectedAddress.postalCode, selectedAddress.city]
				.filter(Boolean)
				.join(" "),
		];
	}
	return [];
}

export async function sendOrderConfirmationEmail({
	orderResponse,
	contactPerson,
	paymentMethod,
	showVat,
	cartItems,
	calculatedPrices,
	cartKitTotals,
	totals,
	placerAddress,
	updatedAddress,
	selectedAddress,
	warehouseNumber,
	companyNumber,
	requisitionId,
	reference,
}: SendOrderConfirmationEmailParams): Promise<void> {
	const recipient = contactPerson.email?.trim();
	if (!recipient) return;

	const warehouseEmail =
		warehouseNumber && companyNumber != null
			? await fetchWarehouseEmail(warehouseNumber, companyNumber)
			: null;

	const confirmation = orderResponse.order?.Ordrebekreftelse;
	const orderNumber = confirmation?.Ordrenummer || "";
	const date = confirmation?.Dato || "";
	const company = confirmation?.Firma || "";
	const confirmationAddress = confirmation?.Addresse?.[0];

	const fallbackAddressLines = buildFallbackAddressLines(
		placerAddress,
		updatedAddress,
		selectedAddress,
	);

	const addressLines = (
		confirmationAddress
			? [
					confirmationAddress.addressLine1,
					confirmationAddress.addressLine2,
					[confirmationAddress.postalCode, confirmationAddress.addressLine4]
						.filter(Boolean)
						.join(" "),
				]
			: fallbackAddressLines
	).filter((l) => !!l && l.trim().length > 0);

	const cartLineRows = (cartItems?.cart ?? []).map((item) => {
		const totalPrice = calculatedPrices[item.itemNumber] ?? 0;
		const qty = item.quantity || 1;
		return {
			itemNumber: item.itemNumber,
			// Prefer the parent product name (what the customer recognises in the
			// store), then the variant name, then fall back to the product number
			// so the row is never empty.
			itemName:
				item.productName || item.itemName || item.productNumber || item.itemNumber,
			quantity: item.quantity,
			// Per-unit price derived from the line total / quantity. `calculatedPrices`
			// already holds the line total (unit × qty). Dividing here keeps the
			// template dumb and avoids us plumbing a second price map through.
			unitPrice: qty > 0 ? totalPrice / qty : totalPrice,
			totalPrice,
			// First media URL from the cart line. May be undefined for items
			// without a PIM image; the template hides the thumbnail column then.
			imageUrl: item.mediaId?.[0]?.url ?? item.mediaId?.[0]?.thumbnail_url,
		};
	});

	const cartKitRows = (cartItems?.cartKit ?? []).map((kit) => {
		const totalPrice = cartKitTotals?.[kit.hexagonId] ?? 0;
		const qty = kit.hose.quantity || 1;
		return {
			itemNumber: kit.hose.itemNumber,
			itemName: `${kit.hose.itemDescription || kit.hose.itemName || ""} (ID ${kit.hexagonId})`.trim(),
			quantity: qty,
			unitPrice: qty > 0 ? totalPrice / qty : totalPrice,
			totalPrice,
			// Kit (hose) lines don't carry a mediaId — leave imageUrl undefined.
		};
	});

	const lines = [...cartLineRows, ...cartKitRows];

	const sumAfterDiscount =
		totals.orderSummaryTotalPriceFinal - totals.rabatterTotalPrice;
	const vat = sumAfterDiscount * 0.25;
	const totalIncVat =
		sumAfterDiscount + totals.surChargeTotalPrice + (showVat ? vat : 0);

	const htmlBody = buildOrderConfirmationEmailHtml({
		orderNumber,
		date,
		paymentMethod: paymentMethod === "faktura" ? "Faktura" : paymentMethod,
		name: `${contactPerson.firstName} ${contactPerson.lastName}`.trim(),
		company,
		addressLines,
		phone: contactPerson.phone,
		email: contactPerson.email,
		reference,
		lines,
		totals: {
			originalPrice: totals.totalPrice,
			discounts: totals.rabatterTotalPrice,
			sumAfterDiscount,
			vat,
			totalIncVat,
			showVat,
		},
	});

	try {
		const formData = new FormData();
		formData.append("toEmail", recipient);
		formData.append("subject", buildOrderConfirmationEmailSubject(orderNumber));
		formData.append("htmlBody", htmlBody);
		if (warehouseEmail) {
			formData.append("cc[]", warehouseEmail);
		}
		formData.append("category", "OrderConfirmation");

		// Attach `?requisitionId=` only when this is a requisition checkout —
		// BE reads it from `req.query` to reroute `toEmail` from the approver
		// to the placer (`sendGrid/controller/postToSendGridController.ts`).
		const endpoint =
			requisitionId != null
				? `/sendgrid/sendEmail?requisitionId=${encodeURIComponent(requisitionId)}`
				: "/sendgrid/sendEmail";
		await axiosClient.post(endpoint, formData);
	} catch (err) {
		console.error("Failed to send order confirmation email", err);
	}
}
