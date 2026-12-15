"use client";

import { useEffect, useMemo, useState } from "react";

import { useGetProfileData } from "@/hooks/useGetProfileData";
import {
	useLastUsedDimensions,
	type LastUsedDimensionEntry,
	type LastUsedDimensions,
} from "@/hooks/useLastUsedDimensions";
import { getUserDimensions } from "@/services/dimensions.service";
import type { UserDimensionItem } from "@/types/dimensions.types";
import type { Order } from "@/types/orders.types";
import { useTranslations } from "next-intl";

import { ReferenceSearchField } from "./reference-search-field";

/** Public API intentionally keeps `dimensionInputMode` / `setDimensionInputMode`
 *  so the three existing callers (InvoiceInfoCard, EditPaymentModal,
 *  StepConfirmation, checkout/page.tsx) compile untouched. They're unused
 *  internally now that the Manuell / Velg / Søk radios are gone — remove
 *  from the call sites in a follow-up PR when the compile-safe bridge
 *  isn't needed any more. */
interface Props {
	orderData: Order;
	setOrderData: (data: (prev: Order) => Order) => void;
	/** @deprecated Kept for caller compile-compat; ignored internally. */
	dimensionInputMode?: "select" | "search" | "manual";
	/** @deprecated Kept for caller compile-compat; ignored internally. */
	setDimensionInputMode?: (mode: "select" | "search" | "manual") => void;
}

/** Field order ↔ Order payload mapping:
 *    Referanse 1 → salesOrderHeader.customersOrderReference
 *    Referanse 2 → salesOrderHeader.customerReference
 *    Referanse 3 → salesOrderLines[*].accountPart3
 *  Same mapping the legacy component used. */
export const UserDimensionsInput: React.FC<Props> = ({
	orderData,
	setOrderData,
}) => {
	const t = useTranslations("Checkout.dimensions");
	const { data: profile } = useGetProfileData();

	// Labels — BE's getUserDimension returns customer-defined labels under
	// hierarchy.dimension{1|2|3}.label. If BE hasn't been populated for
	// this customer yet, fall back to "Referanse 1/2/3".
	const [userDimensions, setUserDimensions] = useState<UserDimensionItem[]>([]);
	useEffect(() => {
		let cancelled = false;
		(async () => {
			try {
				const dims = await getUserDimensions();
				if (!cancelled) setUserDimensions(dims ?? []);
			} catch {
				if (!cancelled) setUserDimensions([]);
			}
		})();
		return () => {
			cancelled = true;
		};
	}, []);

	const labels = useMemo(() => {
		const first = userDimensions[0];
		return {
			dim1: first?.hierarchy?.dimension1?.label || t("dimension1"),
			dim2: first?.hierarchy?.dimension2?.label || t("dimension2"),
			dim3: first?.hierarchy?.dimension3?.label || t("dimension3"),
		};
	}, [userDimensions, t]);

	// Field values + the dimensionId they came from (for parentId filtering
	// on the next level). Entries reconstructed from Order payload on mount
	// so a navigation back-and-forth doesn't lose typed values.
	const [entry1, setEntry1] = useState<LastUsedDimensionEntry | null>(null);
	const [entry2, setEntry2] = useState<LastUsedDimensionEntry | null>(null);
	const [entry3, setEntry3] = useState<LastUsedDimensionEntry | null>(null);

	const ref1 = orderData.salesOrderHeader.customersOrderReference ?? "";
	const ref2 = orderData.salesOrderHeader.customerReference ?? "";
	const ref3 = orderData.salesOrderLines?.[0]?.accountPart3 ?? "";

	// Pre-fill — "Sist brukt" + pre-fill empty fields with last used values.
	// Shape of useLastUsedDimensions matches what AB#4687 is expected to
	// return from BE; today the hook reads from localStorage per customer.
	const { lastUsed } = useLastUsedDimensions(profile?.defaultCustomerNumber);
	const [didPreFill, setDidPreFill] = useState(false);
	useEffect(() => {
		// Run once per mount, after `lastUsed` resolves, and only for fields
		// that are empty (respects user-cleared values on a return visit).
		if (didPreFill) return;
		if (!lastUsed) return;

		const patch: Partial<{
			ref1: string;
			ref2: string;
			ref3: string;
		}> = {};
		if (!ref1 && lastUsed.dimension1?.code) {
			patch.ref1 = lastUsed.dimension1.code;
			setEntry1(lastUsed.dimension1);
		}
		if (!ref2 && lastUsed.dimension2?.code) {
			patch.ref2 = lastUsed.dimension2.code;
			setEntry2(lastUsed.dimension2);
		}
		if (!ref3 && lastUsed.dimension3?.code) {
			patch.ref3 = lastUsed.dimension3.code;
			setEntry3(lastUsed.dimension3);
		}
		if (Object.keys(patch).length > 0) {
			setOrderData((prev) => ({
				...prev,
				salesOrderHeader: {
					...prev.salesOrderHeader,
					...(patch.ref1 !== undefined && {
						customersOrderReference: patch.ref1,
					}),
					...(patch.ref2 !== undefined && {
						customerReference: patch.ref2,
					}),
				},
				salesOrderLines:
					patch.ref3 !== undefined
						? prev.salesOrderLines.map((line) => ({
								...line,
								accountPart3: patch.ref3!,
							}))
						: prev.salesOrderLines,
			}));
		}
		setDidPreFill(true);
	}, [lastUsed, ref1, ref2, ref3, didPreFill, setOrderData]);

	const writeRef1 = (code: string) => {
		setOrderData((prev) => ({
			...prev,
			salesOrderHeader: {
				...prev.salesOrderHeader,
				customersOrderReference: code,
			},
		}));
	};

	const writeRef2 = (code: string) => {
		setOrderData((prev) => ({
			...prev,
			salesOrderHeader: { ...prev.salesOrderHeader, customerReference: code },
		}));
	};

	const writeRef3 = (code: string) => {
		setOrderData((prev) => ({
			...prev,
			salesOrderLines: prev.salesOrderLines.map((line) => ({
				...line,
				accountPart3: code,
			})),
		}));
	};

	const handleRef1 = (code: string, entry: LastUsedDimensionEntry | null) => {
		writeRef1(code);
		setEntry1(entry);
		// Clearing field 1 clears 2 + 3; changing to a value with a new
		// dimensionId also clears 2 + 3 because the parentId filter changes.
		if (!code || entry?.dimensionId !== entry1?.dimensionId) {
			writeRef2("");
			setEntry2(null);
			writeRef3("");
			setEntry3(null);
		}
	};

	const handleRef2 = (code: string, entry: LastUsedDimensionEntry | null) => {
		writeRef2(code);
		setEntry2(entry);
		if (!code || entry?.dimensionId !== entry2?.dimensionId) {
			writeRef3("");
			setEntry3(null);
		}
	};

	const handleRef3 = (code: string, entry: LastUsedDimensionEntry | null) => {
		writeRef3(code);
		setEntry3(entry);
	};

	// Recent slot per level — pulled from the saved "Sist brukt" on mount.
	// Captured once so it doesn't change out from under the user mid-session
	// if they successfully submit an order (which rewrites the recent).
	const [recent, setRecent] = useState<LastUsedDimensions>({});
	useEffect(() => {
		if (!didPreFill && lastUsed) setRecent(lastUsed);
	}, [didPreFill, lastUsed]);

	return (
		<div className="grid grid-cols-1 gap-4 md:grid-cols-3">
			<ReferenceSearchField
				value={ref1}
				onChange={handleRef1}
				label={labels.dim1}
				dimType={1}
				recent={recent.dimension1}
				placeholder={t("searchPlaceholder")}
			/>

			<ReferenceSearchField
				value={ref2}
				onChange={handleRef2}
				label={labels.dim2}
				dimType={2}
				parentDimensionId={entry1?.dimensionId ?? null}
				recent={recent.dimension2}
				placeholder={t("searchOrSelect")}
				helperText={
					ref1
						? t("filteredBy", { reference: labels.dim1.toLowerCase() })
						: undefined
				}
			/>

			<ReferenceSearchField
				value={ref3}
				onChange={handleRef3}
				label={labels.dim3}
				dimType={3}
				parentDimensionId={entry2?.dimensionId ?? null}
				recent={recent.dimension3}
				placeholder={t("optional")}
			/>
		</div>
	);
};
