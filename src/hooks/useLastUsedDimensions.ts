"use client";

import { useCallback, useEffect, useState } from "react";

/** One ref-field value as stored for "Sist brukt" / pre-fill.
 *  - `code`       — exact string that went on the order (free-text or
 *                   a stored suggestion's code).
 *  - `dimensionId` — set when the user picked a stored suggestion; null
 *                    for free-text. BE can use this to join back to the
 *                    dimension table later without the FE caring.
 *  - `name`       — display label from a stored suggestion ("Ny pumpestasjon").
 *                   null for free-text. Lets the "Sist brukt" row render as
 *                   "P-2231 · Ny pumpestasjon" rather than just "P-2231". */
export interface LastUsedDimensionEntry {
	dimensionId: number | null;
	code: string;
	name: string | null;
}

/** Shape matches what AB#4687 is expected to return/accept. See the
 *  contract spec posted on that ticket for the full BE proposal. */
export interface LastUsedDimensions {
	dimension1?: LastUsedDimensionEntry;
	dimension2?: LastUsedDimensionEntry;
	dimension3?: LastUsedDimensionEntry;
}

interface UseLastUsedDimensionsResult {
	lastUsed: LastUsedDimensions;
	saveLastUsed: (values: LastUsedDimensions) => Promise<void>;
	isLoading: boolean;
}

/** Shape identical to what AB#4687 will ship on the BE side:
 *     GET  /dimension/getLastUsedDimension?customerNumber=<n>
 *     POST /dimension/saveLastUsedDimension   body = LastUsedDimensions + customerNumber
 *
 *  Today it's localStorage-backed so the feature ships without waiting
 *  for BE. Swap this hook's body to `axiosClient.get/post` when the
 *  endpoints land — every caller stays untouched. */
export function useLastUsedDimensions(
	customerNumber: string | undefined,
): UseLastUsedDimensionsResult {
	const [lastUsed, setLastUsed] = useState<LastUsedDimensions>({});
	const [isLoading, setIsLoading] = useState(true);

	const storageKey = customerNumber
		? `checkout-last-used-dimensions-${customerNumber}`
		: null;

	useEffect(() => {
		if (!storageKey || typeof window === "undefined") {
			setIsLoading(false);
			return;
		}

		try {
			const raw = window.localStorage.getItem(storageKey);
			setLastUsed(raw ? (JSON.parse(raw) as LastUsedDimensions) : {});
		} catch {
			setLastUsed({});
		}
		setIsLoading(false);
	}, [storageKey]);

	const saveLastUsed = useCallback(
		async (values: LastUsedDimensions) => {
			setLastUsed(values);
			if (!storageKey || typeof window === "undefined") return;
			try {
				window.localStorage.setItem(storageKey, JSON.stringify(values));
			} catch {
				// Storage full / privacy mode — fine, just drop the write.
			}
		},
		[storageKey],
	);

	return { lastUsed, saveLastUsed, isLoading };
}
