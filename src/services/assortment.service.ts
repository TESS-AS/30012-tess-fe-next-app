/**
 * Assortment (KSU) service layer.
 *
 * Thin wrappers around every /assortment endpoint on the BE
 * `assortment-creation` branch. Hooks in `src/hooks/useAssortment*.ts`
 * wrap these for React Query — components should never call this file
 * directly, so the fetch/caching strategy stays in one place.
 */

import axiosClient from "@/services/axiosClient";
import type {
	AssortmentNode,
	CatalogStructureResponse,
	CreateAssortmentBody,
	CreateAssortmentResponse,
	CustomGroup,
	ExcelCommitResult,
	ExcelValidationResult,
	NameAvailabilityResponse,
	UserSearchResult,
} from "@/types/assortment.types";

/** Returns the TESS Katalog 2026 tree (BE resolves root = DEFAULT_SALES_NEW). */
export async function getCatalogStructure(): Promise<CatalogStructureResponse> {
	const { data } = await axiosClient.get<CatalogStructureResponse>(
		"/assortment/catalog",
	);
	return data;
}

/** Row shape returned by `GET /assortment/ksu`.
 *  `categoryCount`, `productCount`, `userCount` are only populated when the
 *  endpoint is called with `?administrable=true` — otherwise the BE returns
 *  nulls (the copy-dropdown use case doesn't need them). */
export interface KsuListRow {
	assortmentId: number;
	assortmentNumber: string;
	assortmentName: string;
	assortmentDescription?: string | null;
	type?: string | null;
	canAdminister: boolean;
	updatedAt?: string | null;
	autoIncludeNewProducts?: boolean | null;
	customerName?: string | null;
	categoryCount?: number | null;
	productCount?: number | null;
	userCount?: number | null;
}

/** New KSU-scoped list endpoint. Replaces `/assortment` for KSU surfaces:
 *  - `getKsuList()` → copy dropdown: user-joined KSUs + the catalog, no counts
 *  - `getKsuList({ administrable: true })` → admin page: only admin-able roots
 *    with populated categoryCount / productCount / userCount. */
export async function getKsuList(
	opts: { administrable?: boolean } = {},
): Promise<KsuListRow[]> {
	const { data } = await axiosClient.get<KsuListRow[]>("/assortment/ksu", {
		params: opts.administrable ? { administrable: true } : {},
	});
	return data ?? [];
}

export interface AssortmentDetail {
	assortmentNumber: string;
	assortmentName: string;
	assortmentDescription?: string | null;
	nameNo?: string | null;
	nameEn?: string | null;
	depth?: number | null;
	type?: string | null;
	parentNumber?: string | null;
	sourceAssortmentNumber?: string | null;
	sourceAssortmentName?: string | null;
	categoryCount?: number;
	productCount?: number;
	itemCount?: number;
	administrators?: Array<{ userId: number; name: string; email?: string }>;
	createdByName?: string;
	createdAt?: string;
	updatedAt?: string;
}

/** Metadata for a single existing KSU — used by the success page's summary
 *  card and the admin edit flow. BE endpoint is `GET /assortment/:number`. */
export async function getAssortmentByNumber(
	assortmentNumber: string,
): Promise<AssortmentDetail> {
	const { data } = await axiosClient.get<AssortmentDetail>(
		`/assortment/${encodeURIComponent(assortmentNumber)}`,
	);
	return data;
}

/** Full tree of an existing KSU — used by the "Kopier eksisterende" flow
 *  once the user picks a source assortment. */
export async function getAssortmentStructure(
	assortmentNumber: string,
): Promise<AssortmentNode[]> {
	const { data } = await axiosClient.get<AssortmentNode[]>(
		`/assortment/${encodeURIComponent(assortmentNumber)}/structure`,
	);
	return data;
}

export async function createAssortmentFromSource(
	body: CreateAssortmentBody,
): Promise<CreateAssortmentResponse> {
	const { data } = await axiosClient.post<CreateAssortmentResponse>(
		"/assortment/create",
		body,
	);
	return data;
}

export async function checkAssortmentNameAvailable(
	name: string,
): Promise<NameAvailabilityResponse> {
	const { data } = await axiosClient.get<NameAvailabilityResponse>(
		"/assortment/nameAvailable",
		{ params: { name } },
	);
	return data;
}

/** BE enforces min 2 chars (returns 400 below that). Caller debounces + gates. */
export async function searchUsers(
	q: string,
	limit = 10,
): Promise<UserSearchResult[]> {
	const { data } = await axiosClient.get<UserSearchResult[]>("/user/search", {
		params: { q, limit },
	});
	return data;
}

async function fetchAssortmentExcel(
	path: string,
	fallbackFilename: string,
): Promise<{ blob: Blob; filename: string }> {
	const response = await axiosClient.get<Blob>(path, { responseType: "blob" });
	const disposition = String(response.headers?.["content-disposition"] ?? "");
	const match =
		/filename\*=UTF-8''([^;]+)/i.exec(disposition) ??
		/filename="?([^";]+)"?/i.exec(disposition);
	const filename = match ? decodeURIComponent(match[1]) : fallbackFilename;
	return { blob: response.data, filename };
}

function triggerBlobDownload(blob: Blob, filename: string): void {
	const url = window.URL.createObjectURL(blob);
	const link = document.createElement("a");
	link.href = url;
	link.download = filename;
	document.body.appendChild(link);
	link.click();
	document.body.removeChild(link);
	window.URL.revokeObjectURL(url);
}

export async function downloadExcelTemplate(): Promise<void> {
	const { blob, filename } = await fetchAssortmentExcel(
		"/assortment/excel/template",
		"ksu-import-mal.xlsx",
	);
	triggerBlobDownload(blob, filename);
}

export async function downloadAssortmentExcel(
	assortmentNumber: string,
): Promise<void> {
	const { blob, filename } = await fetchAssortmentExcel(
		`/assortment/${encodeURIComponent(assortmentNumber)}/excel`,
		`${assortmentNumber}.xlsx`,
	);
	triggerBlobDownload(blob, filename);
}

export async function validateExcelImport(
	file: File,
): Promise<ExcelValidationResult> {
	const form = new FormData();
	form.append("file", file);
	const { data } = await axiosClient.post<ExcelValidationResult>(
		"/assortment/excel/validate",
		form,
		{ headers: { "Content-Type": "multipart/form-data" } },
	);
	return data;
}

export async function commitExcelImport(
	file: File,
	assortmentName?: string,
): Promise<ExcelCommitResult> {
	const form = new FormData();
	form.append("file", file);
	if (assortmentName) form.append("assortmentName", assortmentName);
	const { data } = await axiosClient.post<ExcelCommitResult>(
		"/assortment/excel/commit",
		form,
		{ headers: { "Content-Type": "multipart/form-data" } },
	);
	return data;
}

export interface AddProductsToAssortmentPayload {
	productNumbers?: string[];
	itemNumbers?: string[];
}

/** Attaches products/items to an existing KSU. Used by the "Legg til varer
 *  i sortilog" entry points from product detail and cart pages. */
export async function addProductsToAssortment(
	assortmentNumber: string,
	payload: AddProductsToAssortmentPayload,
): Promise<void> {
	await axiosClient.post(
		`/assortment/postProduct/${encodeURIComponent(assortmentNumber)}`,
		payload,
	);
}

export interface PatchAssortmentBody {
	assortmentName?: string;
	assortmentDescription?: string;
	/** Replace the category tree. BE requires sourceAssortmentNumber +
	 *  selectedCategoryNumbers to come together — enforced by caller. */
	sourceAssortmentNumber?: string;
	selectedCategoryNumbers?: string[];
}

/** PATCH /assortment/:number. BE rejects (400) when `sourceAssortmentNumber`
 *  and `selectedCategoryNumbers` aren't both set together, when nothing is
 *  being updated, or when `assortmentName` is an empty string. BE rejects
 *  (403) when the user doesn't have `can_administer` on the KSU, or the
 *  KSU is a Bluestone catalogue (`type === 'BS'`). (409) on duplicate name. */
export interface PatchAssortmentResponse {
	assortmentNumber: string;
	categoriesAdded: number;
	categoriesRemoved: number;
}

export async function patchAssortment(
	assortmentNumber: string,
	body: PatchAssortmentBody,
): Promise<PatchAssortmentResponse> {
	const { data } = await axiosClient.patch<PatchAssortmentResponse>(
		`/assortment/${encodeURIComponent(assortmentNumber)}`,
		body,
	);
	return data;
}

/** DELETE /assortment/:number. Irreversible. BE rejects (403) when the user
 *  doesn't have `can_administer`, when the KSU is a Bluestone catalogue, or
 *  (400) when the KSU is not a top-level root. BE rejects (409) with
 *  `{ users: number }` when any user has this KSU as their
 *  `default_assortment_id` — caller must surface that count to the user. */
export async function deleteAssortment(
	assortmentNumber: string,
): Promise<void> {
	await axiosClient.delete(
		`/assortment/${encodeURIComponent(assortmentNumber)}`,
	);
}

/** POST /assortment/postUser/:number. Grants one or more users access to
 *  the KSU, each with their own `canAdminister` flag. Used from the admin
 *  surface's "Legg til ansvarlig(e)" section. */
export async function addUserToAssortment(
	assortmentNumber: string,
	payload: { users: Array<{ userId: number; canAdminister: boolean }> },
): Promise<void> {
	await axiosClient.post(
		`/assortment/postUser/${encodeURIComponent(assortmentNumber)}`,
		payload,
	);
}

/** DELETE /assortment/removeUser/:number. */
export async function removeUserFromAssortment(
	assortmentNumber: string,
	userId: number,
): Promise<void> {
	await axiosClient.delete(
		`/assortment/removeUser/${encodeURIComponent(assortmentNumber)}`,
		{ data: { userId } },
	);
}

export interface AssortmentItemRow {
	itemNumber: string;
	categoryNumber: string;
	categoryName: string | null;
}

export interface AssortmentItemsResponse {
	items: AssortmentItemRow[];
	page: number;
	pageSize: number;
	total: number;
}

export async function getItemsForAssortment(
	assortmentNumber: string,
	page: number = 1,
	pageSize: number = 50,
	search?: string,
): Promise<AssortmentItemsResponse> {
	const { data } = await axiosClient.get<AssortmentItemsResponse>(
		`/assortment/${encodeURIComponent(assortmentNumber)}/items`,
		{ params: { page, pageSize, ...(search ? { search } : {}) } },
	);
	return data;
}

/** TODO BE: fetch the user-authored custom group structure for a KSU.
 *  Proposed `GET /assortment/:number/customGroups`. */
export async function getCustomGroups(
	assortmentNumber: string,
): Promise<CustomGroup[]> {
	const { data } = await axiosClient.get<CustomGroup[]>(
		`/assortment/${encodeURIComponent(assortmentNumber)}/customGroups`,
	);
	return data;
}

/** TODO BE: persist the user-authored custom group tree.
 *  Proposed `PUT /assortment/:number/customGroups` with the entire tree
 *  in the body (replace semantics — simpler than per-group diffs). */
export async function saveCustomGroups(
	assortmentNumber: string,
	groups: CustomGroup[],
): Promise<void> {
	await axiosClient.put(
		`/assortment/${encodeURIComponent(assortmentNumber)}/customGroups`,
		{ groups },
	);
}

/** 4838 — customer catalogue PDF. The file is built by a BE job. */
export interface CatalogPdfCategory {
	categoryNumber: string;
	name: string;
	itemCount: number;
}

export interface CatalogPdfOptions {
	categories: CatalogPdfCategory[];
	itemCount: number;
	/** Max items that may be generated without first narrowing categories. */
	itemLimit: number | null;
	customerName?: string | null;
}

export interface CatalogPdfRequest {
	categoryNumbers: string[];
	includeAgreementPrices: boolean;
	offerNumber?: string;
	validUntil?: string;
	contactPerson?: string;
}

export type CatalogPdfStatus = "queued" | "running" | "ready" | "failed";

export interface CatalogPdfJob {
	jobId: string;
	status: CatalogPdfStatus;
	downloadUrl?: string | null;
	fileName?: string | null;
	cached?: boolean;
	error?: string | null;
}

function asRecord(value: unknown): Record<string, unknown> {
	return value && typeof value === "object"
		? (value as Record<string, unknown>)
		: {};
}

function readNumber(value: unknown): number | null {
	const n = typeof value === "number" ? value : Number(value);
	return Number.isFinite(n) ? n : null;
}

function normalizeStatus(value: unknown): CatalogPdfStatus {
	const s = String(value ?? "").toLowerCase();
	if (["ready", "completed", "done", "success"].includes(s)) return "ready";
	if (["failed", "error"].includes(s)) return "failed";
	if (["running", "processing", "building"].includes(s)) return "running";
	return "queued";
}

function normalizeJob(payload: unknown): CatalogPdfJob {
	const row = asRecord(payload);
	const nested = asRecord(row.data);
	const src = row.jobId || row.id || row.status ? row : nested;
	return {
		jobId: String(src.jobId ?? src.id ?? ""),
		status: normalizeStatus(src.status),
		downloadUrl:
			(src.downloadUrl as string | undefined) ??
			(src.url as string | undefined) ??
			null,
		fileName: (src.fileName as string | undefined) ?? null,
		cached: Boolean(src.cached),
		error: (src.error as string | undefined) ?? null,
	};
}

function normalizeCategories(payload: unknown): CatalogPdfCategory[] {
	const row = asRecord(payload);
	const list = Array.isArray(payload)
		? payload
		: Array.isArray(row.categories)
			? row.categories
			: Array.isArray(row.data)
				? row.data
				: [];
	return list.map((item, index) => {
		const c = asRecord(item);
		return {
			categoryNumber: String(
				c.categoryNumber ?? c.assortmentNumber ?? c.id ?? index,
			),
			name: String(c.name ?? c.assortmentName ?? c.nameNo ?? ""),
			itemCount: readNumber(c.itemCount ?? c.productCount ?? c.count) ?? 0,
		};
	});
}

/** Proposed: GET /assortment/:number/catalogPdf/options.
 *  Categories are returned without waiting for item counts, so the dialog
 *  can render the list while counts load. */
export async function getCatalogPdfOptions(
	assortmentNumber: string,
): Promise<CatalogPdfOptions> {
	try {
		const { data } = await axiosClient.get(
			`/assortment/${encodeURIComponent(assortmentNumber)}/catalogPdf/options`,
			{ timeout: 4000 },
		);
		const row = asRecord(data);
		const categories = normalizeCategories(data);
		if (categories.length > 0) {
			return {
				categories,
				itemCount:
					readNumber(row.itemCount ?? row.productCount) ??
					categories.reduce((n, c) => n + c.itemCount, 0),
				itemLimit: readNumber(
					row.itemLimit ?? row.maxItems ?? row.catalogPdfItemLimit,
				),
				customerName: (row.customerName as string | undefined) ?? null,
			};
		}
	} catch {
		/* fall back to the catalogue structure */
	}
	const structure = await getAssortmentStructure(assortmentNumber);
	return {
		categories: structure.map((node) => ({
			categoryNumber: node.assortmentNumber,
			name: node.nameNo || node.assortmentName,
			itemCount: 0,
		})),
		itemCount: 0,
		itemLimit: null,
		customerName: null,
	};
}

export async function fillCatalogPdfCounts(
	assortmentNumber: string,
	options: CatalogPdfOptions,
): Promise<CatalogPdfOptions> {
	if (
		options.categories.length > 0 &&
		options.categories.some((category) => category.itemCount > 0)
	) {
		return options;
	}
	const structure = await getAssortmentStructure(assortmentNumber);
	const counts = await countItemsByRootCategory(assortmentNumber, structure);
	const matched = options.categories.some((category) =>
		counts.byRoot.has(category.categoryNumber),
	);
	const categories = matched
		? options.categories.map((category) => ({
				...category,
				itemCount: counts.byRoot.get(category.categoryNumber) ?? 0,
			}))
		: structure.map((node) => ({
				categoryNumber: node.assortmentNumber,
				name: node.nameNo || node.assortmentName,
				itemCount: counts.byRoot.get(node.assortmentNumber) ?? 0,
			}));
	return {
		...options,
		categories,
		itemCount:
			options.itemCount ||
			counts.total ||
			categories.reduce((n, c) => n + c.itemCount, 0),
	};
}

async function countItemsByRootCategory(
	assortmentNumber: string,
	structure: { assortmentNumber: string; children?: unknown[] }[],
): Promise<{ byRoot: Map<string, number>; total: number }> {
	const rootOf = new Map<string, string>();
	const walk = (
		nodes: { assortmentNumber: string; children?: unknown[] }[],
		root: string,
	) => {
		for (const node of nodes) {
			rootOf.set(node.assortmentNumber, root);
			if (Array.isArray(node.children))
				walk(
					node.children as { assortmentNumber: string; children?: unknown[] }[],
					root,
				);
		}
	};
	for (const node of structure) walk([node], node.assortmentNumber);

	const byRoot = new Map<string, number>();
	let total = 0;
	try {
		let page = 1;
		const pageSize = 100;
		while (page < 50) {
			const res = await getItemsForAssortment(assortmentNumber, page, pageSize);
			total = res.total ?? total;
			for (const item of res.items ?? []) {
				const root = rootOf.get(item.categoryNumber) ?? item.categoryNumber;
				byRoot.set(root, (byRoot.get(root) ?? 0) + 1);
			}
			if (!res.items?.length || page * pageSize >= (res.total ?? 0)) break;
			page += 1;
		}
	} catch {
		/* counts stay empty when the items endpoint is unavailable */
	}
	return { byRoot, total };
}

/** Proposed: POST /assortment/:number/catalogPdf/cache — same options as create.
 *  Returns a ready job when a PDF for these options still matches the catalogue. */
export async function findCachedCatalogPdf(
	assortmentNumber: string,
	body: CatalogPdfRequest,
): Promise<CatalogPdfJob | null> {
	try {
		const { data } = await axiosClient.post(
			`/assortment/${encodeURIComponent(assortmentNumber)}/catalogPdf/cache`,
			body,
		);
		const job = normalizeJob(data);
		if (job.status === "ready" && (job.downloadUrl || job.jobId)) return job;
		return null;
	} catch {
		return null;
	}
}

/** Proposed: POST /assortment/:number/catalogPdf */
export async function startCatalogPdfJob(
	assortmentNumber: string,
	body: CatalogPdfRequest,
): Promise<CatalogPdfJob> {
	const { data } = await axiosClient.post(
		`/assortment/${encodeURIComponent(assortmentNumber)}/catalogPdf`,
		body,
	);
	return normalizeJob(data);
}

/** Proposed: GET /assortment/:number/catalogPdf/:jobId */
export async function getCatalogPdfJob(
	assortmentNumber: string,
	jobId: string,
): Promise<CatalogPdfJob> {
	const { data } = await axiosClient.get(
		`/assortment/${encodeURIComponent(assortmentNumber)}/catalogPdf/${encodeURIComponent(jobId)}`,
	);
	return normalizeJob(data);
}

export async function downloadCatalogPdf(
	job: CatalogPdfJob,
	fallbackName: string,
): Promise<void> {
	const filename = job.fileName || fallbackName;
	if (job.downloadUrl && /^https?:\/\//i.test(job.downloadUrl)) {
		const link = document.createElement("a");
		link.href = job.downloadUrl;
		link.download = filename;
		link.rel = "noreferrer";
		document.body.appendChild(link);
		link.click();
		document.body.removeChild(link);
		return;
	}
	const path =
		job.downloadUrl ||
		`/assortment/catalogPdf/${encodeURIComponent(job.jobId)}/file`;
	const { blob } = await fetchAssortmentExcel(path, filename);
	triggerBlobDownload(blob, filename);
}
