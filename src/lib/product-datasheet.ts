/**
 * Turns /columnAttributes into the content of Produktdatablad v2 (DevOps 4839).
 *
 * - Only product data is printed (CARD/TESS, see attribute-display.ts).
 * - The variant table follows the product's variant columns
 *   (`defaultAttributes`, maintained in the display table) and falls back to
 *   every attribute the variants have when none are set.
 * - HS code and country of origin go in the Logistikk group, not the table.
 * - No prices.
 * - Key figures stay empty until attribute roles exist (4837).
 */
import {
	countryName,
	formatAttributeValue,
	getAttributeId,
	isDisplayAttribute,
	isLogisticsAttribute,
	LOGISTICS_ATTRIBUTE_IDS,
	splitAttributeName,
} from "@/lib/attribute-display";
import { buildProductBreadcrumbs } from "@/lib/product-breadcrumbs";
import type { PdfGroup, PdfRow, PdfVariantTable } from "@/utils/generateProductPdf";

/** Product-level attributes that describe how the product is built. */
const CONSTRUCTION_IDS = ["CARD000753", "CARD000752", "CARD000754"];
/** Shown as badges at the top rather than as rows. */
const BADGE_IDS = ["CARD000686", "CARD000760"];
const MARKING_IDS = ["CARD000767"];
const SALES_PACKAGING_ID = "META001317";

type Attr = {
	attributeIdentifier?: string;
	attribute_identifier?: string;
	name?: string;
	language?: string;
	valueDef?: string;
	value_def?: string;
};

const valueOf = (a: Attr) => a.valueDef ?? a.value_def ?? "";

/** The PDF's built-in Helvetica has no U+2212 minus sign: use a hyphen. */
const pdfSafe = (text: string) => text.replace(/\u2212/g, "-");

function inLocale(locale: string) {
	return (a: Attr) =>
		locale === "no" ? a.language === "Norwegian" : a.language === "English";
}

/** A row with the unit moved from the name to the value: "Temperatur" · "−40 / +121 °C". */
function toRow(a: Attr, locale: string): PdfRow {
	const { label, unit } = splitAttributeName(a.name ?? "");
	return { name: label, value: pdfSafe(formatAttributeValue(valueOf(a), locale, unit)) };
}

function splitList(value: string): string[] {
	return value
		.split(/[;,]/)
		.map((v) => v.trim())
		.filter(Boolean);
}

export function buildDatasheet({
	columnAttributes,
	selectedItemNumber,
	variants,
	locale,
	name,
	gtin,
	application,
	isSapCustomer,
}: {
	columnAttributes: Record<string, any>;
	selectedItemNumber: string;
	variants: Array<{ itemNumber?: string }>;
	locale: string;
	name: string;
	gtin: string | null;
	application?: string;
	isSapCustomer: boolean;
}) {
	const pd = columnAttributes?.productData ?? {};
	const local = inLocale(locale);
	const notSap = (a: Attr) =>
		isSapCustomer || !/^sap (nr|number)$/i.test((a.name ?? "").trim());

	// Product level
	const productAttrs: Attr[] = (pd.attributes ?? []).filter(
		(a: Attr) => local(a) && isDisplayAttribute(a),
	);
	const byIds = (ids: string[]) =>
		productAttrs.filter((a) => ids.includes(getAttributeId(a).toUpperCase()));

	const badges = byIds(BADGE_IDS).flatMap((a) => splitList(valueOf(a)));
	const construction = byIds(CONSTRUCTION_IDS).map((a) => toRow(a, locale));
	const marking = byIds(MARKING_IDS).map((a) => toRow(a, locale));

	// Selected variant
	const selected = columnAttributes?.[selectedItemNumber] ?? {};
	const selectedAll: Attr[] = (selected.attributes ?? []).filter(local);
	const selectedSpecs = selectedAll.filter(
		(a) => isDisplayAttribute(a) && !isLogisticsAttribute(a) && notSap(a),
	);
	// Drop product-level rows when the selected item already has the same
	// attribute (screws: Materiale / Overflatebehandling on both levels).
	const selectedIds = new Set(
		selectedSpecs.map((a) => getAttributeId(a).toUpperCase()).filter(Boolean),
	);
	const selectedNames = new Set(
		selectedSpecs
			.map((a) => (a.name ?? "").trim().toLowerCase())
			.filter(Boolean),
	);
	const otherSpecs = productAttrs
		.filter((a) => {
			const id = getAttributeId(a).toUpperCase();
			if ([...CONSTRUCTION_IDS, ...BADGE_IDS, ...MARKING_IDS].includes(id)) {
				return false;
			}
			if (id && selectedIds.has(id)) return false;
			const name = (a.name ?? "").trim().toLowerCase();
			if (name && selectedNames.has(name)) return false;
			return true;
		})
		.map((a) => toRow(a, locale));
	const find = (id: string) =>
		selectedAll.find((a) => getAttributeId(a).toUpperCase() === id);
	const hs = find(LOGISTICS_ATTRIBUTE_IDS.hsCode);
	const origin = find(LOGISTICS_ATTRIBUTE_IDS.countryOfOrigin);
	const eqHub = find(LOGISTICS_ATTRIBUTE_IDS.eqHubId);
	const salesUnit =
		selected.contentDescription || (find(SALES_PACKAGING_ID) && valueOf(find(SALES_PACKAGING_ID)!));

	const logistics: PdfRow[] = [
		{ name: locale === "no" ? "Varenummer" : "Item number", value: selectedItemNumber },
		...(gtin ? [{ name: "GTIN", value: gtin }] : []),
		...(hs ? [{ name: hs.name ?? "HS", value: valueOf(hs) }] : []),
		...(origin
			? [{ name: origin.name ?? "", value: countryName(valueOf(origin), locale) }]
			: []),
		...(eqHub ? [{ name: eqHub.name ?? "EqHub ID", value: valueOf(eqHub) }] : []),
		...(salesUnit
			? [{ name: locale === "no" ? "Salgsenhet" : "Sales unit", value: String(salesUnit) }]
			: []),
	];

	const groups: PdfGroup[] = [
		{ title: locale === "no" ? "Konstruksjon" : "Construction", rows: construction },
		{
			title: locale === "no" ? "Dimensjoner" : "Dimensions",
			rows: selectedSpecs.map((a) => toRow(a, locale)),
		},
		{ title: locale === "no" ? "Spesifikasjoner" : "Specifications", rows: otherSpecs },
		{ title: locale === "no" ? "Merking" : "Marking", rows: marking },
		{ title: locale === "no" ? "Logistikk" : "Logistics", rows: logistics },
	].filter((g) => g.rows.length > 0);

	// Variant table
	const itemNumbers = (variants.length > 0 ? variants : [{ itemNumber: selectedItemNumber }])
		.map((v) => v.itemNumber?.toString() ?? "")
		.filter(Boolean);
	const variantAttrs = (itemNumber: string): Attr[] =>
		(columnAttributes?.[itemNumber]?.attributes ?? []).filter(
			(a: Attr) => local(a) && isDisplayAttribute(a) && !isLogisticsAttribute(a) && notSap(a),
		);

	const nameById = new Map<string, string>();
	itemNumbers.forEach((n) =>
		variantAttrs(n).forEach((a) => {
			const id = getAttributeId(a);
			if (id && a.name && !nameById.has(id)) nameById.set(id, a.name);
		}),
	);
	const configured: string[] = (pd.defaultAttributes ?? [])
		.map((d: Attr) => getAttributeId(d))
		.filter((id: string) => nameById.has(id));
	const columnIds = configured.length > 0 ? configured : Array.from(nameById.keys());

	const variantTable: PdfVariantTable = {
		columns: columnIds.map((id) => {
			const { label, unit } = splitAttributeName(nameById.get(id) ?? id);
			return { id, label, unit };
		}),
		rows: itemNumbers.map((n) => {
			const values: Record<string, string> = {};
			variantAttrs(n).forEach((a) => {
				values[getAttributeId(a)] = pdfSafe(formatAttributeValue(valueOf(a), locale));
			});
			return { itemNumber: n, values };
		}),
	};

	// Category trail and product link
	const categoryTrail = buildProductBreadcrumbs(columnAttributes?.categories, {
		locale,
	}).map((c) => c.label);
	const productUrl =
		typeof window !== "undefined"
			? `${window.location.origin}${window.location.pathname}?itemNumber=${encodeURIComponent(selectedItemNumber)}`
			: undefined;

	const shortRaw =
		(locale === "no" ? pd.shortDescNo : pd.shortDescEn) || application || "";
	const shortDescription = shortRaw.trim();

	// Same fallback as getLongDescription in product-info.tsx.
	const longPrimary = locale === "no" ? pd.longDescNo : pd.longDescEn;
	const longFallback = locale === "no" ? pd.longDescEn : pd.longDescNo;
	const longRaw =
		longPrimary !== undefined && String(longPrimary).trim() !== ""
			? String(longPrimary)
			: longFallback !== undefined && String(longFallback).trim() !== ""
				? String(longFallback)
				: longPrimary !== undefined
					? String(longPrimary)
					: "";
	const longDescription = longRaw.trim();
	const longForPdf =
		longDescription &&
		longDescription.toLowerCase() !== shortDescription.toLowerCase()
			? longDescription
			: "";

	const remarksRaw = (
		(locale === "no" ? pd.remarksNo : pd.remarksEn) || ""
	).trim();
	const remarksNorm = remarksRaw.toLowerCase();
	const notes =
		remarksRaw &&
		remarksNorm !== shortDescription.toLowerCase() &&
		remarksNorm !== longDescription.toLowerCase()
			? remarksRaw
			: "";

	return {
		name,
		itemNumber: selectedItemNumber,
		itemName: selected.itemName as string | undefined,
		gtin,
		categoryTrail,
		shortDescription,
		longDescription: longForPdf,
		notes,
		badges: Array.from(new Set(badges)),
		keyFigures: [] as PdfRow[],
		groups,
		variantTable,
		productUrl,
	};
}
