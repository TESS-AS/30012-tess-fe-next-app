"use client";

import { useEffect, useLayoutEffect, useRef } from "react";

import { usePathname } from "@/i18n/navigation";
import {
	attachHistoryPatch,
	attachPopstateRestore,
	attachScrollTracking,
	consumePendingScrollRestore,
	scrollToTop,
	type RestoreFlag,
} from "@/lib/scrollRestore";
import { useSearchParams } from "next/navigation";

export {
	setPendingScrollRestore,
	type PendingScrollPayload,
} from "@/lib/scrollRestore";

export function ScrollRestoreOnRoute() {
	const pathname = usePathname();
	const searchParams = useSearchParams();
	const qs = searchParams?.toString() ?? "";
	const restoreFlagRef = useRef<RestoreFlag>({ value: false });

	useEffect(
		() => attachScrollTracking(restoreFlagRef.current),
		[pathname, qs],
	);

	useEffect(() => attachHistoryPatch(restoreFlagRef.current), []);

	useEffect(() => attachPopstateRestore(restoreFlagRef.current), []);

	// Reset the app scroll container to the top on every pathname change
	// (before paint, so there's no visible jump) — unless a Tilbake restore
	// is about to run or a popstate restore is already polling. Query-only
	// changes (filters, paging) deliberately don't re-run this effect.
	useLayoutEffect(() => {
		const restored = consumePendingScrollRestore(
			pathname,
			restoreFlagRef.current,
		);
		if (restored) return;
		if (restoreFlagRef.current.value) return;
		scrollToTop();
	}, [pathname]);

	return null;
}
