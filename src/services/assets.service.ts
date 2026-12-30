import {
	GetAssetsResponse,
	GetHoseHistory,
	HoseMediaDrawerResponse,
	S1Codes,
} from "@/types/assets.types";

import axiosClient from "./axiosClient";

interface S1CodesResponse {
	data: S1Codes[];
	meta: {
		page: number;
		pageSize: number;
		total: number;
		totalPages: number;
	};
}

export type InspectionSummaryType = "completed" | "upcoming";

export interface InspectionSummaryItem {
	month: string;
	year: string;
	inspectionCount: number;
}

export interface InspectionSummaryResponse {
	data: InspectionSummaryItem[];
}

export const getInspectionSummary = async (
	type: InspectionSummaryType,
	opts?: {
		s1Code?: string;
		customerNumber?: string;
		yearOffset?: number; // -2..+2
	},
): Promise<InspectionSummaryResponse> => {
	try {
		const params = new URLSearchParams();
		if (opts?.s1Code) params.append("s1Code", opts.s1Code);
		if (opts?.customerNumber)
			params.append("customerNumber", opts.customerNumber);
		if (typeof opts?.yearOffset === "number") {
			params.append("yearOffset", String(opts.yearOffset));
		}

		const res = await axiosClient.get(
			`/asset/inspectionSummary/${type}?${params.toString()}`,
		);
		return res.data ?? { data: [] };
	} catch (error) {
		return { data: [] };
	}
};

export interface PaginatedResponse<T> {
	data: T[];
	meta: {
		page: number;
		pageSize: number;
		totalItems: number;
		totalPages: number;
	};
}

export const getAssets = async (
	customerNumber?: string,
	s1Code?: string,
	page: number = 1,
	pageSize: number = 10,
	ageRange?: string,
	approved?: string,
	overdue?: string,
	replacementDue?: string,
	spareSet?: string,
	rejected?: string,
	searchTerm?: string,
	hexagonId?: string,
	upcomingInspection?: string,
	upcomingReplacement?: string,
): Promise<PaginatedResponse<GetAssetsResponse>> => {
	try {
		const params = new URLSearchParams();
		if (customerNumber) params.append("customerNumber", customerNumber);
		if (s1Code) params.append("s1Code", s1Code);
		// params.append("s1Code", "1391731"); // TODO: Remove this
		if (searchTerm) params.append("searchTerm", searchTerm);
		if (hexagonId) params.append("hexagonId", hexagonId);
		params.append("page", page.toString());
		params.append("pageSize", pageSize.toString());
		params.append("ageRange", ageRange || "");
		params.append("approved", approved || "");
		params.append("overdue", overdue || "");
		params.append("replacementDue", replacementDue || "");
		params.append("spareSet", spareSet || "");
		params.append("rejected", rejected || "");
		if (upcomingInspection)
			params.append("upcomingInspection", upcomingInspection);
		if (upcomingReplacement)
			params.append("upcomingReplacement", upcomingReplacement);

		const response = await axiosClient.get(
			`/asset/getHose?${params.toString()}`,
		);
		return response.data;
	} catch (error) {
		return {
			data: [],
			meta: { page: 1, pageSize: 10, totalItems: 0, totalPages: 0 },
		};
	}
};

export const getS1Codes = async (
	page: number = 1,
	pageSize: number = 100,
	s2?: boolean,
	defaultCustomerNumber?: string,
): Promise<S1CodesResponse> => {
	const url = `/asset/getS1?page=${page}&pageSize=${pageSize}&s2=${s2}&customerNumber=${defaultCustomerNumber}`;
	try {
		const response = await axiosClient.get(url);
		return (
			response.data || {
				data: [],
				meta: { page: 1, pageSize, total: 0, totalPages: 0 },
			}
		);
	} catch (error) {
		return { data: [], meta: { page: 1, pageSize, total: 0, totalPages: 0 } };
	}
};

export const getHoseInspection = async ({
	customerNumber,
	s1Code,
	approved,
	rejected,
	overdue,
	replacementDue,
	upcomingInspection,
	upcomingReplacement,
	page = 1,
	pageSize = 1000,
}: {
	customerNumber?: string;
	s1Code?: string;
	approved?: string;
	rejected?: string;
	overdue?: string;
	replacementDue?: string;
	upcomingInspection?: string;
	upcomingReplacement?: string;
	page?: number;
	pageSize?: number;
} = {}): Promise<PaginatedResponse<GetAssetsResponse>> => {
	try {
		const params = new URLSearchParams();
		if (customerNumber) params.append("customerNumber", customerNumber);
		if (s1Code) params.append("s1Code", s1Code);
		params.append("page", page.toString());
		params.append("pageSize", pageSize.toString());
		params.append("approved", approved || "");
		params.append("rejected", rejected || "");
		params.append("overdue", overdue || "");
		params.append("replacementDue", replacementDue || "");
		params.append("upcomingInspection", upcomingInspection || "");
		params.append("upcomingReplacement", upcomingReplacement || "");

		const response = await axiosClient.get(
			`/asset/getHoseInspection?${params.toString()}`,
		);

		return response.data;
	} catch (error) {
		return {
			data: [],
			meta: { page, pageSize, totalItems: 0, totalPages: 0 },
		};
	}
};

export const getHoseHistory = async (
	hexagonId: string,
): Promise<GetHoseHistory> => {
	const response = await axiosClient.get(`/asset/getHoseHistory`, {
		params: { hexagonId },
	});
	return response.data;
};

export const getHoseMediaDrawer = async (
	hexagonId: string,
): Promise<HoseMediaDrawerResponse> => {
	const response = await axiosClient.get<HoseMediaDrawerResponse>(
		`/asset/getHoseMediaDrawer`,
		{ params: { hexagonId } },
	);
	return response.data;
};

/** Shape of the inserted row returned under `data[0].insertedData[0]` from
 *  POST /asset/createS2Code. The upstream BE wraps the HxGN asset response
 *  in a {status, statusText, data: [{insertedData, createSystemRes,
 *  createSystemStructureRes}]} envelope — we surface just the row FE needs. */
export interface CreateS2CodeResponse {
	s2_id: number;
	s2_code: string;
	s2_name: string;
	s1_id: number;
}

/** POST /asset/createS2Code — creates a new S2 under the given S1 and
 *  returns the inserted row. Fired from the position panel's S2 search
 *  dropdown when the user confirms a "Opprett ny posisjon «…»" option. */
export async function createS2Code(
	s1Id: number,
	s2Name: string,
): Promise<CreateS2CodeResponse | null> {
	try {
		const response = await axiosClient.post("/asset/createS2Code", {
			s1Id,
			s2Name,
		});
		const inserted = response.data?.data?.[0]?.insertedData?.[0];
		if (
			inserted &&
			typeof inserted.s2_id === "number" &&
			typeof inserted.s2_code === "string" &&
			typeof inserted.s2_name === "string" &&
			typeof inserted.s1_id === "number"
		) {
			return inserted as CreateS2CodeResponse;
		}
		return null;
	} catch (error) {
		console.error("Error creating S2 code:", error);
		return null;
	}
}

/* AB#4279 HM (CW) Overview – proposed endpoint. The page falls back to
 * building the rows from the hose and inspection lists until it exists.
 * Counts per S1 and per S2 (children). */
export interface HoseOverviewRow {
	code: string;
	name: string;
	counts: {
		hoses: number;
		failed: number;
		remarks: number;
		notFound: number;
		inspOverdue: number;
		inspUpcoming: number;
		replOverdue: number;
		replUpcoming: number;
		ptOverdue: number;
		pt3: number;
		pt6: number;
	};
	children?: HoseOverviewRow[];
}

/** Proposed: GET /asset/hoseOverview?customerNumber= */
export const getHoseOverview = async (
	customerNumber: string,
): Promise<HoseOverviewRow[]> => {
	const response = await axiosClient.get<
		HoseOverviewRow[] | { data?: HoseOverviewRow[] }
	>(`/asset/hoseOverview`, { params: { customerNumber } });
	const payload = response.data;
	if (Array.isArray(payload)) return payload;
	if (Array.isArray(payload?.data)) return payload.data;
	throw new Error("Unexpected hoseOverview response");
};

export interface HoseDocument {
	documentId: string;
	kind: "document" | "certificate";
	name: string;
	type: string;
	certificateNumber?: string;
	issuer?: "Customer" | "TESS";
	date: string;
	addedBy?: string;
	url: string;
}

export interface HoseGeneration {
	globalId: string;
	hexagonId: string;
	fromDate: string;
	current: boolean;
}

export const getHoseDocuments = async (
	hexagonId: string,
): Promise<HoseDocument[]> => {
	try {
		const response = await axiosClient.get<HoseDocument[] | { data?: HoseDocument[] }>(
			`/asset/getHoseDocuments`,
			{ params: { hexagonId } },
		);
		const payload = response.data;
		const rows = Array.isArray(payload) ? payload : (payload?.data ?? []);
		return rows.map((row) => ({
			...row,
			kind: row.kind ?? (row.certificateNumber ? "certificate" : "document"),
		}));
	} catch {
		return [];
	}
};

export const uploadHoseDocument = async (
	hexagonId: string,
	kind: HoseDocument["kind"],
	files: File[],
	meta: { type: string; certificateNumber?: string },
): Promise<void> => {
	const form = new FormData();
	form.append("hexagonId", hexagonId);
	form.append("kind", kind);
	form.append("type", meta.type);
	if (meta.certificateNumber)
		form.append("certificateNumber", meta.certificateNumber);
	files.forEach((f) => form.append("files", f));
	await axiosClient.post(`/asset/uploadHoseDocument`, form, {
		headers: { "Content-Type": "multipart/form-data" },
	});
};

export const updateHoseRecord = async (
	hexagonId: string,
	changes: Record<string, string | number | boolean | null>,
): Promise<void> => {
	await axiosClient.put(`/asset/updateHoseRecord`, { hexagonId, changes });
};

export const getHoseGenerations = async (
	hexagonId: string,
): Promise<HoseGeneration[]> => {
	try {
		const response = await axiosClient.get<
			HoseGeneration[] | { data?: HoseGeneration[] }
		>(`/asset/getHoseGenerations`, { params: { hexagonId } });
		const payload = response.data;
		if (Array.isArray(payload)) return payload;
		return payload?.data ?? [];
	} catch {
		return [];
	}
};
