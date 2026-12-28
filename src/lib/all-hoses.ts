import type { GetAssetsResponse } from "@/types/assets.types";

/** Hose Management – All hoses (PBI 2.0–2.9). */

export type HoseStatus = "action" | "follow" | "ok";

export type ShowKey =
	| "failed"
	| "remarks"
	| "inspOverdue"
	| "replOverdue"
	| "ptOverdue"
	| "pt3"
	| "pt6"
	| "inspUpcoming"
	| "replUpcoming";

export type ExtraColumnId =
	| "images"
	| "ptc"
	| "doc"
	| "failed"
	| "comments"
	| "inspOverdue"
	| "lastInspection"
	| "replOverdue"
	| "ptOverdue"
	| "ptNextDue"
	| "criticality"
	| "inspectionComment"
	| "otherInfo"
	| "equipmentSubunit"
	| "customerId";

export type DefaultColumnId =
	| "posId"
	| "description"
	| "s1"
	| "s2"
	| "order"
	| "status";

export type ColumnId = DefaultColumnId | ExtraColumnId;

export type ColumnGroup =
	| "hoseInfo"
	| "inspections"
	| "replacement"
	| "pressureTest"
	| "details";

export type FilterOp =
	| "equals"
	| "notEquals"
	| "contains"
	| "notContains"
	| "empty"
	| "notEmpty"
	| "starts"
	| "ends"
	| "gt"
	| "lt"
	| "before"
	| "after"
	| "between";

export interface ColumnFilter {
	op: FilterOp;
	value: string;
	valueTo?: string;
}

export interface AllHoseRow {
	hexagonId: string;
	customerId: string;
	description: string;
	s1Code: string;
	s1Name: string;
	s2Code: string;
	s2Name: string;
	orderNo: string;
	criticality: string;
	criticalityId: number;
	inspectionComment: string;
	otherInfo: string;
	equipmentSubunit: string;
	hoseCondition: string;
	inspectedDate: string;
	nextInspectionDate: string;
	nextReplacement: string;
	nextPressureTest: string;
	ecom?: number | boolean;
	ecomEligible?: boolean;
	failed: boolean;
	remarks: boolean;
	notFound: boolean;
	inspOverdue: boolean;
	inspUpcoming: boolean;
	replOverdue: boolean;
	replUpcoming: boolean;
	ptOverdue: boolean;
	pt3: boolean;
	pt6: boolean;
}

export function statusOf(row: AllHoseRow, ptShown: boolean): HoseStatus {
	if (
		row.failed ||
		row.notFound ||
		row.inspOverdue ||
		row.replOverdue ||
		(ptShown && row.ptOverdue)
	)
		return "action";
	if (row.remarks) return "follow";
	return "ok";
}

export const SHOW_KEYS: ShowKey[] = [
	"failed",
	"remarks",
	"inspOverdue",
	"replOverdue",
	"ptOverdue",
	"pt3",
	"pt6",
];

export const EXTRA_COLUMNS: {
	id: ExtraColumnId;
	group: ColumnGroup;
	width: number;
	kind: "text" | "number" | "date";
}[] = [
	{ id: "images", group: "hoseInfo", width: 88, kind: "number" },
	{ id: "ptc", group: "hoseInfo", width: 120, kind: "text" },
	{ id: "doc", group: "hoseInfo", width: 120, kind: "text" },
	{ id: "failed", group: "inspections", width: 140, kind: "date" },
	{ id: "comments", group: "inspections", width: 200, kind: "text" },
	{ id: "inspOverdue", group: "inspections", width: 140, kind: "date" },
	{ id: "lastInspection", group: "inspections", width: 140, kind: "date" },
	{ id: "replOverdue", group: "replacement", width: 140, kind: "date" },
	{ id: "ptOverdue", group: "pressureTest", width: 140, kind: "date" },
	{ id: "ptNextDue", group: "pressureTest", width: 140, kind: "date" },
	{ id: "criticality", group: "details", width: 140, kind: "text" },
	{ id: "inspectionComment", group: "details", width: 200, kind: "text" },
	{ id: "otherInfo", group: "details", width: 180, kind: "text" },
	{ id: "equipmentSubunit", group: "details", width: 160, kind: "text" },
	{ id: "customerId", group: "details", width: 128, kind: "text" },
];

export const DEFAULT_WIDTHS: Record<DefaultColumnId | "check" | "actions", number> =
	{
		check: 40,
		posId: 128,
		description: 240,
		s1: 144,
		s2: 200,
		order: 136,
		status: 80,
		actions: 88,
	};

export const TEXT_OPS: FilterOp[] = [
	"equals",
	"notEquals",
	"contains",
	"notContains",
	"empty",
	"notEmpty",
	"starts",
	"ends",
];

export const NUMBER_OPS: FilterOp[] = [...TEXT_OPS, "gt", "lt"];
export const DATE_OPS: FilterOp[] = [...TEXT_OPS, "before", "after", "between"];

export const OP_SHORT: Record<FilterOp, string> = {
	equals: "=",
	notEquals: "≠",
	contains: "[R]",
	notContains: "[/]",
	empty: "∅",
	notEmpty: "●",
	starts: "[R",
	ends: "R]",
	gt: ">",
	lt: "<",
	before: "<",
	after: ">",
	between: "↔",
};

const MONTHS = [
	"JAN",
	"FEB",
	"MAR",
	"APR",
	"MAI",
	"JUN",
	"JUL",
	"AUG",
	"SEP",
	"OKT",
	"NOV",
	"DES",
];

export function parseDate(value?: string | null): Date | null {
	if (!value) return null;
	const formatted = /^(\d{2})\.([A-Z]{3})\.(\d{4})$/.exec(
		value.trim().toUpperCase(),
	);
	if (formatted) {
		const month = MONTHS.indexOf(formatted[2]);
		if (month < 0) return null;
		return new Date(Number(formatted[3]), month, Number(formatted[1]));
	}
	const d = new Date(value);
	return Number.isNaN(d.getTime()) ? null : d;
}

export function formatHoseDate(value?: string | null): string {
	const d = parseDate(value);
	if (!d) return "";
	const day = String(d.getDate()).padStart(2, "0");
	return `${day}.${MONTHS[d.getMonth()]}.${d.getFullYear()}`;
}

function startOfToday() {
	const d = new Date();
	d.setHours(0, 0, 0, 0);
	return d;
}

function addMonths(base: Date, months: number) {
	const d = new Date(base);
	d.setMonth(d.getMonth() + months);
	return d;
}

function isBeforeToday(value?: string | null) {
	const d = parseDate(value);
	if (!d) return false;
	return d < startOfToday();
}

function isWithinMonths(value: string | null | undefined, months: number) {
	const d = parseDate(value);
	if (!d) return false;
	const today = startOfToday();
	return d >= today && d <= addMonths(today, months);
}

export function idsOf(list: GetAssetsResponse[]) {
	return new Set(
		list.map((a) => String(a.hoseLine?.hexagonId ?? "")).filter(Boolean),
	);
}

export function toAllHoseRow(
	asset: GetAssetsResponse,
	flags: {
		failed: Set<string>;
		remarks: Set<string>;
		inspOverdue: Set<string>;
		replOverdue: Set<string>;
		inspUpcoming: Set<string>;
		replUpcoming: Set<string>;
	},
): AllHoseRow | null {
	const id = String(asset.hoseLine?.hexagonId ?? "");
	if (!id) return null;
	const m = asset.maintenanceDetails;
	const condition = m?.hoseCondition ?? "";
	const failed =
		flags.failed.has(id) ||
		asset.hoseLine?.currentStatus === "Failed" ||
		/fail|ikke godkjent|rejected/i.test(condition);
	const notFound = /not found|ikke funnet/i.test(condition);
	const remarks =
		flags.remarks.has(id) ||
		(!!m?.approved && !!(m.inspectionComment ?? "").trim() && !failed);
	const inspOverdue = flags.inspOverdue.has(id) || isBeforeToday(m?.nextInspectionDate);
	const replOverdue =
		flags.replOverdue.has(id) || isBeforeToday(m?.nextHoseReplacement);
	const ptDate = m?.nextPressureTest;
	const ptOverdue = isBeforeToday(ptDate);
	const pt3 = !ptOverdue && isWithinMonths(ptDate, 3);
	const pt6 = !ptOverdue && isWithinMonths(ptDate, 6);

	return {
		hexagonId: id,
		customerId: String(
			asset.hoseLine?.customerEq || asset.customerData?.customerArtNumber || "",
		),
		description: asset.hoseLine?.itemDescription ?? "",
		s1Code: asset.hoseLine?.s1?.s1Code ?? "",
		s1Name: asset.hoseLine?.s1?.s1Name || asset.hoseLine?.s1?.s1Code || "",
		s2Code: asset.hoseLine?.s2?.s2Code ?? "",
		s2Name: asset.hoseLine?.s2?.s2Name || asset.hoseLine?.s2?.s2Code || "",
		orderNo: asset.hoseHeader?.tessOrderNumber ?? "",
		criticality: asset.customerData?.criticality?.criticalityName ?? "",
		criticalityId: asset.customerData?.criticality?.criticalityId ?? 99,
		inspectionComment: m?.inspectionComment ?? "",
		otherInfo:
			asset.hoseData?.hoseOtherInfo || asset.hoseHeader?.otherInfo || "",
		equipmentSubunit: asset.hoseLine?.equipmentSubunit ?? "",
		hoseCondition: condition,
		inspectedDate: m?.inspectedDate ?? "",
		nextInspectionDate: m?.nextInspectionDate ?? "",
		nextReplacement: m?.nextHoseReplacement ?? "",
		nextPressureTest: m?.nextPressureTest ?? "",
		ecom: asset.hoseLine?.ecom,
		ecomEligible: asset.hoseLine?.ecomEligible,
		failed,
		remarks,
		notFound,
		inspOverdue,
		inspUpcoming: flags.inspUpcoming.has(id),
		replOverdue,
		replUpcoming: flags.replUpcoming.has(id),
		ptOverdue,
		pt3,
		pt6,
	};
}

const STATUS_RANK: Record<HoseStatus, number> = { action: 0, follow: 1, ok: 2 };

function urgency(row: AllHoseRow) {
	const dates = [
		row.nextInspectionDate,
		row.nextReplacement,
		row.nextPressureTest,
	]
		.map(parseDate)
		.filter((d): d is Date => !!d)
		.map((d) => d.getTime());
	return dates.length ? Math.min(...dates) : Number.MAX_SAFE_INTEGER;
}

export function compareDefault(a: AllHoseRow, b: AllHoseRow, ptShown: boolean) {
	const status = STATUS_RANK[statusOf(a, ptShown)] - STATUS_RANK[statusOf(b, ptShown)];
	if (status) return status;
	const crit = a.criticalityId - b.criticalityId;
	if (crit) return crit;
	return urgency(a) - urgency(b);
}

export function cellText(
	row: AllHoseRow,
	column: ColumnId,
	imageCount?: number,
): string {
	switch (column) {
		case "posId":
			return row.hexagonId;
		case "description":
			return row.description;
		case "s1":
			return row.s1Name;
		case "s2":
			return row.s2Name;
		case "order":
			return row.orderNo;
		case "status":
			return statusOf(row, false);
		case "images":
			return imageCount == null ? "" : String(imageCount);
		case "ptc":
		case "doc":
			return "";
		case "failed":
			return row.failed ? formatHoseDate(row.inspectedDate) : "";
		case "comments":
		case "inspectionComment":
			return row.inspectionComment;
		case "inspOverdue":
			return row.inspOverdue ? formatHoseDate(row.nextInspectionDate) : "";
		case "lastInspection":
			return formatHoseDate(row.inspectedDate);
		case "replOverdue":
			return row.replOverdue ? formatHoseDate(row.nextReplacement) : "";
		case "ptOverdue":
			return row.ptOverdue ? formatHoseDate(row.nextPressureTest) : "";
		case "ptNextDue":
			return formatHoseDate(row.nextPressureTest);
		case "criticality":
			return row.criticality;
		case "otherInfo":
			return row.otherInfo;
		case "equipmentSubunit":
			return row.equipmentSubunit;
		case "customerId":
			return row.customerId;
	}
}

function norm(value: string) {
	return value.trim().toLowerCase();
}

export function matchesColumnFilter(
	raw: string,
	filter: ColumnFilter,
	kind: "text" | "number" | "date",
): boolean {
	const value = raw ?? "";
	const empty = value.trim() === "";
	if (filter.op === "empty") return empty;
	if (filter.op === "notEmpty") return !empty;
	if (filter.op === "between") {
		if (!filter.value && !filter.valueTo) return true;
		const current = parseDate(value)?.getTime();
		const from = parseDate(filter.value)?.getTime();
		const to = parseDate(filter.valueTo)?.getTime();
		if (current == null) return false;
		if (from != null && current < from) return false;
		if (to != null && current > to) return false;
		return true;
	}
	if (!filter.value.trim()) return true;
	const left = norm(value);
	const right = norm(filter.value);
	if (filter.op === "equals") return left === right;
	if (filter.op === "notEquals") return left !== right;
	if (filter.op === "contains") return left.includes(right);
	if (filter.op === "notContains") return !left.includes(right);
	if (filter.op === "starts") return left.startsWith(right);
	if (filter.op === "ends") return left.endsWith(right);
	if (kind === "date" || filter.op === "before" || filter.op === "after") {
		const current = parseDate(value)?.getTime();
		const target = parseDate(filter.value)?.getTime();
		if (current == null || target == null) return false;
		if (filter.op === "before" || filter.op === "lt") return current < target;
		if (filter.op === "after" || filter.op === "gt") return current > target;
	}
	const ln = Number(value);
	const rn = Number(filter.value);
	if (filter.op === "gt") return !Number.isNaN(ln) && !Number.isNaN(rn) && ln > rn;
	if (filter.op === "lt") return !Number.isNaN(ln) && !Number.isNaN(rn) && ln < rn;
	return true;
}

export function matchesSearch(row: AllHoseRow, query: string) {
	const q = query.trim().toLowerCase();
	if (!q) return true;
	return [
		row.hexagonId,
		row.customerId,
		row.orderNo,
		row.description,
		row.s1Name,
		row.s1Code,
		row.s2Name,
		row.s2Code,
	].some((v) => v.toLowerCase().includes(q));
}

export function matchesShow(row: AllHoseRow, keys: ShowKey[]) {
	if (keys.length === 0) return true;
	return keys.some((key) => {
		if (key === "failed") return row.failed;
		if (key === "remarks") return row.remarks;
		if (key === "inspOverdue") return row.inspOverdue;
		if (key === "replOverdue") return row.replOverdue;
		if (key === "ptOverdue") return row.ptOverdue;
		if (key === "pt3") return row.pt3;
		if (key === "pt6") return row.pt6;
		if (key === "inspUpcoming") return row.inspUpcoming;
		if (key === "replUpcoming") return row.replUpcoming;
		return false;
	});
}

export function autoColumnsFor(keys: ShowKey[]): ExtraColumnId[] {
	const next = new Set<ExtraColumnId>();
	if (keys.includes("failed") || keys.includes("remarks")) {
		next.add("failed");
		next.add("comments");
	}
	if (keys.includes("inspOverdue") || keys.includes("inspUpcoming")) {
		next.add("inspOverdue");
		next.add("lastInspection");
	}
	if (keys.includes("replOverdue") || keys.includes("replUpcoming")) {
		next.add("replOverdue");
	}
	if (keys.includes("ptOverdue") || keys.includes("pt3") || keys.includes("pt6")) {
		next.add("ptOverdue");
		next.add("ptNextDue");
	}
	return [...next];
}

export function compareColumn(
	a: AllHoseRow,
	b: AllHoseRow,
	column: ColumnId,
	imageCounts: Record<string, number>,
	ptShown: boolean,
) {
	if (column === "status") return compareDefault(a, b, ptShown);
	const left = cellText(a, column, imageCounts[a.hexagonId]);
	const right = cellText(b, column, imageCounts[b.hexagonId]);
	const ln = Number(left);
	const rn = Number(right);
	if (left && right && !Number.isNaN(ln) && !Number.isNaN(rn)) return ln - rn;
	const ld = parseDate(left)?.getTime();
	const rd = parseDate(right)?.getTime();
	if (ld && rd) return ld - rd;
	return left.localeCompare(right, undefined, { numeric: true, sensitivity: "base" });
}

export function columnsStorageKey(customerNumber?: string, userId?: string | number) {
	return `allHoses_columns_${customerNumber ?? "anon"}_${userId ?? "user"}`;
}
