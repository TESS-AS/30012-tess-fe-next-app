import { SHOW_ONLY_HOSE_MANAGEMENT_CUSTOMER_NUMBER } from "@/constants/checkout";
import {
	type AllHoseRow,
	idsOf,
	toAllHoseRow,
} from "@/lib/all-hoses";
import { EQUINOR_S1_CODES } from "@/lib/equinor-s1-storage";
import {
	getAssets,
	getHoseInspection,
	getS1Codes,
} from "@/services/assets.service";
import type { GetAssetsResponse, S1Codes } from "@/types/assets.types";
import { useQuery } from "@tanstack/react-query";

const PAGE = 1000;
const EQUINOR_ALLOWED = new Set<string>(Object.values(EQUINOR_S1_CODES));

export interface SystemS2 {
	code: string;
	name: string;
	hoses: number;
}

export interface SystemS1 {
	code: string;
	name: string;
	hoses: number;
	children: SystemS2[];
}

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

async function fetchFlag(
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

async function fetchS1Tree(customerNumber: string) {
	const first = await getS1Codes(1, 100, true, customerNumber);
	const rows = [...(first.data ?? [])];
	const totalPages = first.meta?.totalPages ?? 1;
	for (let page = 2; page <= totalPages && page <= 50; page += 1) {
		const next = await getS1Codes(page, 100, true, customerNumber);
		rows.push(...(next.data ?? []));
	}
	return rows;
}

function allowedHose(asset: GetAssetsResponse, customerNumber: string) {
	if (customerNumber !== SHOW_ONLY_HOSE_MANAGEMENT_CUSTOMER_NUMBER) return true;
	const code = asset.hoseLine?.s1?.s1Code;
	return !!code && EQUINOR_ALLOWED.has(code);
}

function buildTree(
	hoses: AllHoseRow[],
	s1Rows: S1Codes[],
	customerNumber: string,
): SystemS1[] {
	const map = new Map<string, SystemS1>();
	const ensure = (code: string, name: string) => {
		let s1 = map.get(code);
		if (!s1) {
			s1 = { code, name: name || code, hoses: 0, children: [] };
			map.set(code, s1);
		}
		return s1;
	};

	s1Rows.forEach((row) => {
		if (!row.S1Code) return;
		if (
			customerNumber === SHOW_ONLY_HOSE_MANAGEMENT_CUSTOMER_NUMBER &&
			!EQUINOR_ALLOWED.has(row.S1Code)
		)
			return;
		const s1 = ensure(row.S1Code, row.S1Name);
		if (row.S2Code && !s1.children.some((c) => c.code === row.S2Code)) {
			s1.children.push({
				code: row.S2Code,
				name: row.S2Name || row.S2Code,
				hoses: 0,
			});
		}
	});

	hoses.forEach((hose) => {
		if (!hose.s1Code) return;
		const s1 = ensure(hose.s1Code, hose.s1Name);
		s1.hoses += 1;
		if (!hose.s2Code) return;
		let s2 = s1.children.find((c) => c.code === hose.s2Code);
		if (!s2) {
			s2 = { code: hose.s2Code, name: hose.s2Name || hose.s2Code, hoses: 0 };
			s1.children.push(s2);
		}
		s2.hoses += 1;
	});

	return [...map.values()]
		.map((s1) => ({
			...s1,
			children: [...s1.children].sort((a, b) => a.name.localeCompare(b.name, "no")),
		}))
		.sort((a, b) => a.name.localeCompare(b.name, "no"));
}

export function useAllHoses(customerNumber?: string) {
	const query = useQuery({
		queryKey: ["all-hoses", customerNumber],
		enabled: !!customerNumber,
		staleTime: 2 * 60 * 1000,
		refetchOnWindowFocus: false,
		queryFn: async () => {
			const cn = customerNumber!;
			const [hoses, rejected, approved, overdue, replacementDue, upInsp, upRepl, s1] =
				await Promise.all([
					fetchAllHoses(cn),
					fetchFlag(cn, "rejected"),
					fetchFlag(cn, "approved"),
					fetchFlag(cn, "overdue"),
					fetchFlag(cn, "replacementDue"),
					fetchFlag(cn, "upcomingInspection"),
					fetchFlag(cn, "upcomingReplacement"),
					fetchS1Tree(cn),
				]);
			const flags = {
				failed: idsOf(rejected),
				remarks: idsOf(approved),
				inspOverdue: idsOf(overdue),
				replOverdue: idsOf(replacementDue),
				inspUpcoming: idsOf(upInsp),
				replUpcoming: idsOf(upRepl),
			};
			const rows = hoses
				.filter((asset) => allowedHose(asset, cn))
				.map((asset) => toAllHoseRow(asset, flags))
				.filter((row): row is AllHoseRow => !!row);
			return { rows, systems: buildTree(rows, s1, cn) };
		},
	});

	return {
		rows: query.data?.rows ?? [],
		systems: query.data?.systems ?? [],
		isLoading: query.isLoading,
		error: query.error as Error | null,
		refetch: query.refetch,
	};
}
