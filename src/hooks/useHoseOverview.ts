import { usePunchoutProfile } from "@/hooks/usePunchoutProfile";
import {
	getAssets,
	getHoseInspection,
	getHoseOverview,
	type HoseOverviewRow,
} from "@/services/assets.service";
import type { GetAssetsResponse } from "@/types/assets.types";
import { useQuery } from "@tanstack/react-query";

/**
 * AB#4279 HM (CW) Overview – one row per S1 with its S2 and counts.
 *
 * Uses GET /asset/hoseOverview when the API has it. Until then it builds
 * the same rows in the browser from the hose list and the existing
 * inspection lists for the whole customer, grouped by S1/S2.
 * Pressure test counts need BE data and stay 0 in the fallback.
 */
export type CountKey =
	| "hoses"
	| "failed"
	| "remarks"
	| "inspOverdue"
	| "inspUpcoming"
	| "replOverdue"
	| "replUpcoming"
	| "ptOverdue"
	| "pt3"
	| "pt6";

const EMPTY = (): Record<CountKey, number> & { notFound: number } => ({
	hoses: 0,
	failed: 0,
	remarks: 0,
	inspOverdue: 0,
	inspUpcoming: 0,
	replOverdue: 0,
	replUpcoming: 0,
	ptOverdue: 0,
	pt3: 0,
	pt6: 0,
	notFound: 0,
});

const PAGE = 1000;

async function fetchAllHoses(customerNumber: string) {
	const first = await getAssets(customerNumber, undefined, 1, PAGE);
	const rows = [...(first.data ?? [])];
	let page = 1;
	let batch = first.data ?? [];
	while (batch.length === PAGE && page < 50) {
		const totalPages = first.meta?.totalPages;
		if (totalPages && page >= totalPages) break;
		page += 1;
		const next = await getAssets(customerNumber, undefined, page, PAGE);
		batch = next.data ?? [];
		rows.push(...batch);
	}
	return rows;
}

async function fetchAllInspections(
	customerNumber: string,
	flag:
		| "rejected"
		| "approved"
		| "overdue"
		| "replacementDue"
		| "upcomingInspection"
		| "upcomingReplacement",
) {
	const first = await getHoseInspection({
		customerNumber,
		page: 1,
		pageSize: PAGE,
		[flag]: "true",
	});
	const rows = [...(first.data ?? [])];
	let page = 1;
	let batch = first.data ?? [];
	while (batch.length === PAGE && page < 50) {
		const totalPages = first.meta?.totalPages;
		if (totalPages && page >= totalPages) break;
		page += 1;
		const next = await getHoseInspection({
			customerNumber,
			page,
			pageSize: PAGE,
			[flag]: "true",
		});
		batch = next.data ?? [];
		rows.push(...batch);
	}
	return rows;
}

async function buildFromLists(
	customerNumber: string,
): Promise<HoseOverviewRow[]> {
	const [all, rejected, approved, overdue, replacementDue, upInsp, upRepl] =
		await Promise.all([
			fetchAllHoses(customerNumber),
			fetchAllInspections(customerNumber, "rejected"),
			fetchAllInspections(customerNumber, "approved"),
			fetchAllInspections(customerNumber, "overdue"),
			fetchAllInspections(customerNumber, "replacementDue"),
			fetchAllInspections(customerNumber, "upcomingInspection"),
			fetchAllInspections(customerNumber, "upcomingReplacement"),
		]);

	const s1Map = new Map<string, HoseOverviewRow>();
	const rowFor = (a: GetAssetsResponse) => {
		const s1 = a.hoseLine?.s1;
		const s2 = a.hoseLine?.s2;
		if (!s1?.s1Code) return [];
		let r1 = s1Map.get(s1.s1Code);
		if (!r1) {
			r1 = {
				code: s1.s1Code,
				name: s1.s1Name || s1.s1Code,
				counts: EMPTY(),
				children: [],
			};
			s1Map.set(s1.s1Code, r1);
		}
		if (!s2?.s2Code) return [r1];
		let r2 = r1.children!.find((c) => c.code === s2.s2Code);
		if (!r2) {
			r2 = { code: s2.s2Code, name: s2.s2Name || s2.s2Code, counts: EMPTY() };
			r1.children!.push(r2);
		}
		return [r1, r2];
	};
	const add = (
		list: GetAssetsResponse[] | undefined,
		key: CountKey | "notFound",
		pick?: (a: GetAssetsResponse) => boolean,
	) =>
		(list ?? []).forEach((a) => {
			if (pick && !pick(a)) return;
			rowFor(a).forEach((r) => (r.counts[key] += 1));
		});

	add(all, "hoses");
	add(rejected, "failed");
	add(approved, "remarks");
	add(all, "notFound", (a) =>
		/not found|ikke funnet/i.test(a.maintenanceDetails?.hoseCondition ?? ""),
	);
	add(overdue, "inspOverdue");
	add(upInsp, "inspUpcoming");
	add(replacementDue, "replOverdue");
	add(upRepl, "replUpcoming");
	return [...s1Map.values()];
}

export function useHoseOverview() {
	const { data: profile } = usePunchoutProfile();
	const customerNumber = profile?.defaultCustomerNumber;
	const { data, isLoading, error, refetch } = useQuery({
		queryKey: ["hose-overview", customerNumber],
		queryFn: async () => {
			try {
				return await getHoseOverview(customerNumber!);
			} catch {
				return buildFromLists(customerNumber!);
			}
		},
		enabled: !!customerNumber,
		staleTime: 2 * 60 * 1000,
		refetchOnWindowFocus: false,
	});
	return { rows: data ?? [], isLoading, error: error as Error | null, refetch };
}
