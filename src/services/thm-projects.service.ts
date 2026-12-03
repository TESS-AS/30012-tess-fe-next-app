/**
 * THM Projects (MSL) — service layer.
 *
 * Active projects come from /asset/getWorkOrder?workOrderType=MR (BE will
 * extend this response with customerName, dateCreated, numberOfIds, createdBy,
 * assignedTo). /survey/getTag is reserved for the per-WO dashboard view
 * (registered tags + daily registrations chart) — not used in the list.
 *
 * Recently-visited is a client-only concern — see
 * lib/thm-recently-visited-storage.ts. BE has no equivalent endpoint.
 */

import axiosClient from "@/services/axiosClient";
import type { GetAssetsResponse } from "@/types/assets.types";
import type {
	ThmDashboardParams,
	ThmDashboardTag,
	ThmGetViewsResponse,
	ThmHoseListItem,
	ThmView,
	ThmViewPayload,
	ThmWorkOrder,
	ThmWorkOrderListParams,
	ThmWorkOrderListResponse,
	ThmWorkOrderListViewParams,
	ThmWorkOrderListViewResponse,
} from "@/types/thm-projects.types";

// ---------- BE response shape (loose, partial) -----------------------------

interface BeListMeta {
	page: number;
	pageSize: number;
	totalItems: number;
	totalPages: number;
}

interface BeWorkOrder {
	workOrderNumber: number | string;
	workOrderType?: string;
	customerNumber?: string;
	status?: string;
	description?: string;
	s1Code?: string;
	s1Name?: string;
	hexagonId?: string;
	// Fields BE is adding — present as soon as they ship.
	customerName?: string;
	dateCreated?: string;
	numberOfIds?: number;
	/** Alternate aggregate name — the sort key `numberOfHoses` is already in
	 *  use for the list sort, and some BE responses attach the count under
	 *  this name instead of `numberOfIds`. Checked as a fallback. */
	numberOfHoses?: number;
	createdBy?: string;
	assignedTo?: string;
}

interface BeGetWorkOrderResponse {
	data: BeWorkOrder[];
	meta: BeListMeta;
}

// BE returns status codes like "M1" → description "Aktiv". Real code → label
// mapping is TBD; pass through for now so unmapped codes land on the
// StatusBadge default and are visually obvious.
function mapStatus(beStatus: string | undefined): ThmWorkOrder["status"] {
	return (beStatus ?? "") as ThmWorkOrder["status"];
}

function isoFromBeDate(raw: string | undefined): string {
	if (!raw) return "";
	if (raw.includes("T")) return raw.slice(0, 10);
	return raw;
}

const MONTHS_UPPER = [
	"JAN",
	"FEB",
	"MAR",
	"APR",
	"MAY",
	"JUN",
	"JUL",
	"AUG",
	"SEP",
	"OCT",
	"NOV",
	"DEC",
];

// Matches the Figma display like "13-APR-2026". Input may be ISO with a
// zone (e.g. "2026-06-20T00:00:00.000Z") or already-formatted; treat as
// UTC so timezones don't shift the day.
function formatDdMmmYyyy(raw: string | undefined): string {
	if (!raw) return "";
	const d = new Date(raw);
	if (Number.isNaN(d.getTime())) return "";
	const day = String(d.getUTCDate()).padStart(2, "0");
	const month = MONTHS_UPPER[d.getUTCMonth()];
	const year = d.getUTCFullYear();
	return `${day}-${month}-${year}`;
}

// ---------- Public service API --------------------------------------------

// BE /asset/getWorkOrder currently returns one row PER hexagonId (so the
// same workOrderNumber appears ~N times where N = number of hoses in that
// WO). The THM Projects table needs one row PER workOrderNumber, so we
// group client-side. Drop the grouping (and switch back to passing
// page/pageSize/searchTerm through to BE) once BE returns grouped data
// with `numberOfIds = COUNT(hexagonId)` aggregated.
const FETCH_ALL_PAGE_SIZE = 1000;
// Safety cap when looping through pages: 20 × 1000 = 20k hose rows. For a
// WO with 201 hoses to show "201" in the "No of IDs" column we need every
// row for that WO on the client — a single page of 1000 under-counts WOs
// whose rows get truncated at the page boundary (e.g. 2 of 201 landed on
// page 1 → column rendered "2"). Looping guarantees a correct count until
// BE returns a server-aggregated `numberOfIds`.
const MAX_PAGES_TO_FETCH = 20;

function groupByWorkOrder(beRows: BeWorkOrder[]): ThmWorkOrder[] {
	const groups = new Map<string, { rep: BeWorkOrder; count: number }>();
	for (const row of beRows) {
		const key = String(row.workOrderNumber);
		const existing = groups.get(key);
		if (existing) {
			existing.count += 1;
		} else {
			groups.set(key, { rep: row, count: 1 });
		}
	}

	return Array.from(groups.values()).map(({ rep, count }) => {
		// Prefer BE's own aggregate when it ships a usable one (>0). Accepts
		// either name — `numberOfIds` or `numberOfHoses` — since BE has been
		// inconsistent on this. Falls back to the client-side grouped `count`
		// so a WO with 201 hoses renders "201" today instead of "0" (or just
		// the per-page fragment that happens to be on the first BE page).
		const beCount = rep.numberOfIds ?? rep.numberOfHoses ?? 0;
		return {
			workOrderNumber: String(rep.workOrderNumber),
			description: rep.description ?? "",
			customerNumber: rep.customerNumber ?? "",
			customerName: rep.customerName ?? "",
			s1PlantVesselUnit: rep.s1Name ?? "",
			dateCreated: isoFromBeDate(rep.dateCreated),
			numberOfIds: beCount > 0 ? beCount : count,
			createdBy: rep.createdBy ?? "",
			assignedTo: rep.assignedTo ?? "",
			status: mapStatus(rep.status),
		};
	});
}

// Numeric columns are parsed as floats and sorted numerically; everything
// else uses a Norwegian collator with numeric-aware ordering so e.g.
// "WO-10" sorts after "WO-2". Empty strings / NaN are pushed to the end
// in BOTH directions (ascending and descending) — a design choice so an
// unpopulated BE field never drowns the first page when the user asc-sorts
// by it. Sort keys are BE's column names (what SORT_KEY_MAP in the page
// already emits) so call-site code doesn't change.
const NUMERIC_SORT_KEYS = new Set([
	"workordernumber",
	"customernumber",
	"numberofhoses",
]);

const SORT_KEY_TO_FIELD: Record<string, keyof ThmWorkOrder> = {
	workordernumber: "workOrderNumber",
	description: "description",
	customernumber: "customerNumber",
	customername: "customerName",
	s1name: "s1PlantVesselUnit",
	createddate: "dateCreated",
	numberofhoses: "numberOfIds",
	assignedto: "assignedTo",
	status: "status",
};

const nbCollator = new Intl.Collator("nb", {
	numeric: true,
	sensitivity: "base",
});

function sortWorkOrders(
	rows: ThmWorkOrder[],
	sort: string | undefined,
	sortDir: "ASC" | "DESC" | undefined,
): ThmWorkOrder[] {
	if (!sort) return rows;
	const field = SORT_KEY_TO_FIELD[sort.toLowerCase()];
	if (!field) return rows;
	const dir = sortDir === "DESC" ? -1 : 1;
	const isNumeric = NUMERIC_SORT_KEYS.has(sort.toLowerCase());

	// Returns true when the value should be treated as "missing" for sort
	// purposes — empty string, nullish, or (for numeric fields) non-parseable.
	const isMissing = (v: unknown): boolean => {
		if (v == null) return true;
		if (typeof v === "string" && v.trim() === "") return true;
		if (isNumeric && Number.isNaN(Number(v))) return true;
		return false;
	};

	return [...rows].sort((a, b) => {
		const av = a[field];
		const bv = b[field];
		const aMissing = isMissing(av);
		const bMissing = isMissing(bv);
		// Empty values go last regardless of direction.
		if (aMissing && bMissing) return 0;
		if (aMissing) return 1;
		if (bMissing) return -1;
		if (isNumeric) {
			return (Number(av) - Number(bv)) * dir;
		}
		return nbCollator.compare(String(av), String(bv)) * dir;
	});
}

function matchesSearch(row: ThmWorkOrder, search: string | undefined): boolean {
	if (!search) return true;
	const q = search.trim().toLowerCase();
	if (!q) return true;
	return (
		row.workOrderNumber.toLowerCase().includes(q) ||
		row.customerNumber.toLowerCase().includes(q) ||
		row.customerName.toLowerCase().includes(q) ||
		row.description.toLowerCase().includes(q) ||
		row.dateCreated.toLowerCase().includes(q)
	);
}

export async function getThmActiveProjects(
	params: ThmWorkOrderListParams = {},
): Promise<ThmWorkOrderListResponse> {
	const page = params.page ?? 1;
	const pageSize = params.pageSize ?? 25;

	// Fetch all BE pages (up to MAX_PAGES_TO_FETCH) so the client-side
	// group-by sees every hexagonId per WO and reports the correct count.
	// Sort is NOT forwarded to BE anymore — BE sorts the ungrouped hose rows
	// which doesn't order WOs sensibly (sorting by numberofhoses on hose
	// rows doesn't produce WOs ordered by hose-count; customernumber from
	// BE returns empty). Since we already have every row on the client for
	// the group-by, sorting the grouped list client-side is both correct
	// and lets every column be sortable without BE changes.
	const allRows: BeWorkOrder[] = [];
	for (let fetchPage = 1; fetchPage <= MAX_PAGES_TO_FETCH; fetchPage++) {
		const { data: beList } = await axiosClient.get<BeGetWorkOrderResponse>(
			"/asset/getWorkOrder",
			{
				params: {
					workOrderType: "MR",
					page: fetchPage,
					pageSize: FETCH_ALL_PAGE_SIZE,
				},
			},
		);
		const rows = beList.data ?? [];
		allRows.push(...rows);
		if (rows.length < FETCH_ALL_PAGE_SIZE) break; // last page
	}

	const grouped = groupByWorkOrder(allRows);
	const filtered = grouped.filter((row) => matchesSearch(row, params.search));
	const sorted = sortWorkOrders(filtered, params.sort, params.sortDir);

	const totalItems = sorted.length;
	const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
	const start = (page - 1) * pageSize;
	const slice = sorted.slice(start, start + pageSize);

	return {
		data: slice,
		meta: { page, pageSize, totalItems, totalPages },
	};
}

// ---------- Dashboard view (/survey/getTag) -------------------------------

interface BeSurveyTagResponse {
	data: ThmDashboardTag[];
	meta?: unknown;
}

export async function getThmDashboard({
	workOrderNumber,
	startDate,
	endDate,
}: ThmDashboardParams): Promise<ThmDashboardTag | null> {
	const { data } = await axiosClient.get<BeSurveyTagResponse>(
		"/survey/getTag",
		{
			params: {
				workOrderNumber,
				startDate,
				endDate,
				page: 1,
				pageSize: 100,
			},
		},
	);
	return data.data?.[0] ?? null;
}

// ---------- List view (hoses in survey WO) --------------------------------

// `/asset/getHose` supports `workOrderNumber`, `searchTerm`, `page`,
// `pageSize` upstream (see assetSwagger.ts line 1226-1345 in the BE repo).
// We pass all of them through and trust BE's meta — no client-side
// pagination or filtering here, otherwise a big WO forces a full
// page-1000 fetch on every keystroke.
interface BeGetHoseResponse {
	data: GetAssetsResponse[];
	meta: BeListMeta;
}

export async function getThmWorkOrderHoses({
	workOrderNumber,
	page = 1,
	pageSize = 25,
	search,
}: ThmWorkOrderListViewParams): Promise<ThmWorkOrderListViewResponse> {
	const { data: beList } = await axiosClient.get<BeGetHoseResponse>(
		"/asset/getHose",
		{
			params: {
				workOrderNumber,
				...(search ? { searchTerm: search } : {}),
				page,
				pageSize,
				// MSL list view — BE returns only the columns from the user's saved
				// view when this flag is set (see Mathias's `view` param on getHose).
				view: true,
			},
		},
	);

	const rows: ThmHoseListItem[] = (beList.data ?? []).map((hose) => {
		const hoseLine = hose.hoseLine;
		const hoseData = hose.hoseData;
		const hoseFitting1 = hose.hoseFitting1;
		const hoseFitting2 = hose.hoseFitting2;
		const customerData = hose.customerData;
		const maintenanceDetails = hose.maintenanceDetails;

		const rawMediaCount = (
			hose.hoseHeader as { mediaCount?: unknown } | undefined
		)?.mediaCount;
		const mediaCount =
			typeof rawMediaCount === "number"
				? rawMediaCount
				: rawMediaCount != null
					? Number(rawMediaCount)
					: null;
		const uploadedAt = hoseData?.uploadedAt;
		const syncedAt = hoseData?.syncedAt;

		return {
			hexagonId: String(hoseLine?.hexagonId ?? ""),
			posId: String(hoseLine?.hexagonId ?? ""),
			s2: hoseLine?.s2?.s2Name ?? "",
			// BE gap: no mobile-sync status field yet. Placeholder until BE ships it.
			status: "NotTouched",
			uploaded: formatDdMmmYyyy(uploadedAt),
			synced: formatDdMmmYyyy(syncedAt),
			imageCount:
				mediaCount !== null && Number.isFinite(mediaCount) ? mediaCount : null,
			hasImages:
				mediaCount !== null && Number.isFinite(mediaCount)
					? mediaCount > 0
					: false,
			hoseStd: hoseData?.hoseType?.hoseTypeName ?? "",
			hoseDim: hoseFitting1?.genericDimensionEnd?.genericDimensionName ?? "",

			// Extended columns — surface everything /asset/getHose can return
			// when the user adds the matching column to their saved view.
			itemDescription: hoseLine?.itemDescription,
			s1Code: hoseLine?.s1?.s1Code,
			s1Name: hoseLine?.s1?.s1Name,
			s2Code: hoseLine?.s2?.s2Code,
			s2Name: hoseLine?.s2?.s2Name,
			equipmentSubunit: hoseLine?.equipmentSubunit,
			customerEq: hoseLine?.customerEq,
			customerNumber: hose.hoseHeader?.customerNumber,
			numberOfHoses: hoseLine?.numberOfHoses,
			genericHoseTypeName: hoseLine?.genericHoseTypeId?.genericHoseTypeName,
			generalCommentPtc: hoseLine?.generalCommentPtc,
			originalHoseComment: hoseLine?.originalHoseComment,
			outerCover: hoseLine?.outerCover,
			gs1: hoseLine?.gs1,
			hoselengthMm: hoseData?.hoselengthMm,
			wpBar: hoseData?.wpBar,
			hoseDimensionName: hoseData?.hoseDimension?.hoseDimension,
			hoseOtherInfo: hoseData?.hoseOtherInfo,
			pinPricked: hoseData?.pinPricked,
			hoseMediumTemperature: hoseData?.hoseMediumTemperature,
			hoseFunction: hoseData?.hoseFunction,
			registrationComment: hoseData?.registrationComment,
			statusId: hoseData?.status?.statusId,
			drawingNumber: customerData?.drawingNumber,
			posNumber: customerData?.posNumber,
			artNumber: customerData?.artNumber,
			customerArtNumber: customerData?.customerArtNumber,
			criticalityName: customerData?.criticality?.criticalityName,
			pollutionExposure: customerData?.pollutionExposure,
			uxExposure: customerData?.uxExposure,
			inspectedDate: maintenanceDetails?.inspectedDate,
			inspector: maintenanceDetails?.inspector,
			hoseCondition: maintenanceDetails?.hoseCondition,
			approved: maintenanceDetails?.approved,
			typeFittingEnd1: hoseFitting1?.typeFittingEnd?.fittingEnd,
			genericDimensionEnd1: hoseFitting1?.genericDimensionEnd?.genericDimensionName,
			genderEnd1: hoseFitting1?.genderEnd,
			angleEnd1: hoseFitting1?.angleEnd,
			materialQualityEnd1: hoseFitting1?.materialQualityEnd,
			typeSubCategoryEnd1: hoseFitting1?.typeSubCategoryEnd,
			typeFittingEnd2: hoseFitting2?.typeFittingEnd?.fittingEnd,
			genericDimensionEnd2: hoseFitting2?.genericDimensionEnd?.genericDimensionName,
			genderEnd2: hoseFitting2?.genderEnd,
			angleEnd2: hoseFitting2?.angleEnd,
			materialQualityEnd2: hoseFitting2?.materialQualityEnd,
			typeSubCategoryEnd2: hoseFitting2?.typeSubCategoryEnd,
			// BE gap: replacementComplexity + ptcWorkOrderNumber are only accepted
			// as write inputs today, not returned on getHose. Columns render "—"
			// until BE adds them to the response.
		};
	});

	const firstHose = beList.data?.[0];
	const title = firstHose?.hoseLine?.s1?.s1Name ?? undefined;

	return {
		data: rows,
		meta: beList.meta ?? {
			page,
			pageSize,
			totalItems: rows.length,
			totalPages: 1,
		},
		title,
	};
}

// ---------- User column views (customize columns) -------------------------

export async function getThmViews(): Promise<ThmView[]> {
	const { data } = await axiosClient.get<ThmGetViewsResponse>("/user/getView");
	return data.data ?? [];
}

export async function createThmView(payload: ThmViewPayload): Promise<ThmView> {
	const { data } = await axiosClient.post<ThmView>("/user/createView", payload);
	return data;
}

export async function saveThmView(
	viewId: number,
	payload: ThmViewPayload,
): Promise<ThmView> {
	const { data } = await axiosClient.patch<ThmView>(
		`/user/saveView/${viewId}`,
		payload,
	);
	return data;
}

export async function deleteThmView(viewId: number): Promise<void> {
	await axiosClient.delete(`/user/deleteView/${viewId}`);
}
