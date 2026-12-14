import React from "react";

import {
	Document,
	Page,
	Text,
	View,
	Image,
	StyleSheet,
	Font,
} from "@react-pdf/renderer";

// No automatic hyphenation: "Innvendig diam-eter" in a column title is
// harder to read than a word on its own line.
Font.registerHyphenationCallback((word) => [word]);

/**
 * Produktdatablad v2 (DevOps 4839): one A4 page per product family with all
 * variants in one table, the selected variant highlighted, Norwegian
 * formatting and no prices. Values arrive formatted from the caller
 * (see lib/attribute-display.ts).
 */

export interface PdfRow {
	name: string;
	value: string;
}

export interface PdfGroup {
	title: string;
	rows: PdfRow[];
}

export interface PdfVariantTable {
	columns: Array<{ id: string; label: string; unit: string | null }>;
	rows: Array<{ itemNumber: string; values: Record<string, string> }>;
}

interface ProductPdfData {
	name: string;
	itemNumber: string;
	itemName?: string;
	gtin: string | null;
	imageUrl?: string;
	categoryTrail?: string[];
	shortDescription?: string;
	application?: string;
	notes?: string;
	/** Standard and approvals, shown as badges under the description. */
	badges?: string[];
	/** Up to 4 large figures. Stays empty until attribute roles exist (4837). */
	keyFigures?: PdfRow[];
	/** Konstruksjon, Dimensjoner, Spesifikasjoner, Merking, Logistikk … */
	groups?: PdfGroup[];
	variantTable?: PdfVariantTable;
	/** Data URL of a QR code that opens the product page (optional). */
	qrDataUrl?: string;
	productUrl?: string;
	/** Kept for older callers: shown as one "Spesifikasjoner" group. */
	specifications?: PdfRow[];
	/** Kept for older callers. Prices are never printed (4839). */
	variants?: Array<{
		itemNumber: string;
		attributes?: Record<string, string>;
		price?: number;
	}>;
	visibleAttributeNames?: string[];
	logoUrl?: string;
	locale: string;
}

const GREEN = "#174B34";
const MUTED = "#5A615D";
const LINE = "#DEE2DF";
const TINT = "#EEF3EF";

const styles = StyleSheet.create({
	page: {
		paddingTop: 70,
		paddingBottom: 80,
		paddingHorizontal: 36,
		fontSize: 9,
		fontFamily: "Helvetica",
		color: "#1B211D",
	},
	header: {
		position: "absolute",
		top: 24,
		left: 36,
		right: 36,
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "center",
		paddingBottom: 8,
		borderBottomWidth: 1,
		borderBottomColor: LINE,
	},
	headerLeft: { flexDirection: "row", alignItems: "center", gap: 10 },
	logo: { width: 56 },
	headerTitle: { fontSize: 11, fontFamily: "Helvetica-Bold", color: GREEN },
	headerDate: { fontSize: 8, color: MUTED },
	top: { flexDirection: "row", gap: 18, marginBottom: 14 },
	topText: { flex: 1 },
	trail: { fontSize: 8, color: MUTED, marginBottom: 4 },
	name: {
		fontSize: 18,
		fontFamily: "Helvetica-Bold",
		marginBottom: 4,
		lineHeight: 1.15,
	},
	variantLine: { fontSize: 9.5, marginBottom: 8 },
	variantLineStrong: { fontFamily: "Helvetica-Bold" },
	description: { fontSize: 9.5, lineHeight: 1.45, marginBottom: 8 },
	badges: { flexDirection: "row", flexWrap: "wrap", gap: 4 },
	badge: {
		fontSize: 7.5,
		paddingVertical: 2.5,
		paddingHorizontal: 6,
		borderRadius: 3,
		backgroundColor: TINT,
		color: GREEN,
		fontFamily: "Helvetica-Bold",
	},
	image: { width: 150, height: 150, objectFit: "contain" },
	figures: {
		flexDirection: "row",
		gap: 8,
		marginBottom: 14,
	},
	figure: {
		flex: 1,
		paddingVertical: 8,
		paddingHorizontal: 10,
		backgroundColor: TINT,
		borderRadius: 4,
	},
	figureValue: { fontSize: 15, fontFamily: "Helvetica-Bold", color: GREEN },
	figureLabel: { fontSize: 7.5, color: MUTED, marginTop: 2 },
	groups: {
		flexDirection: "row",
		flexWrap: "wrap",
		justifyContent: "space-between",
		marginBottom: 6,
	},
	group: { width: "48.5%", marginBottom: 10 },
	groupTitle: {
		fontSize: 9.5,
		fontFamily: "Helvetica-Bold",
		color: GREEN,
		marginBottom: 3,
	},
	row: {
		flexDirection: "row",
		paddingVertical: 3,
		borderBottomWidth: 0.5,
		borderBottomColor: LINE,
	},
	rowName: { flex: 1, color: MUTED },
	rowValue: { flex: 1.3, textAlign: "right" },
	notes: { fontSize: 8.5, color: MUTED, marginBottom: 10, lineHeight: 1.4 },
	tableTitle: {
		fontSize: 9.5,
		fontFamily: "Helvetica-Bold",
		color: GREEN,
		marginBottom: 4,
	},
	tableHead: {
		flexDirection: "row",
		borderBottomWidth: 1,
		borderBottomColor: GREEN,
		paddingBottom: 3,
	},
	th: { flex: 1, paddingHorizontal: 3 },
	thLabel: { fontSize: 7.5, fontFamily: "Helvetica-Bold" },
	thUnit: { fontSize: 7, color: MUTED },
	tr: {
		flexDirection: "row",
		paddingVertical: 3.5,
		borderBottomWidth: 0.5,
		borderBottomColor: LINE,
	},
	trSelected: { backgroundColor: TINT },
	td: { flex: 1, paddingHorizontal: 3, fontSize: 8 },
	tdNumber: { textAlign: "right" },
	tdSelected: { fontFamily: "Helvetica-Bold" },
	footer: {
		position: "absolute",
		bottom: 22,
		left: 36,
		right: 36,
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		paddingTop: 8,
		borderTopWidth: 1,
		borderTopColor: LINE,
	},
	qr: { width: 44, height: 44 },
	footerText: { flex: 1, fontSize: 7.5, color: MUTED, lineHeight: 1.4 },
	pageNumber: { fontSize: 7.5, color: MUTED },
});

/** Numbers, fractions and ranges are right-aligned, per column. */
const isNumeric = (value: string) => /^[\d\s,./+-]+$/.test(value.trim());

/** Builds a table from the older `variants` + `visibleAttributeNames` shape. */
function legacyTable(data: ProductPdfData): PdfVariantTable | undefined {
	const variants = data.variants ?? [];
	const names = data.visibleAttributeNames ?? [];
	if (variants.length === 0 || names.length === 0) return undefined;
	return {
		columns: names.map((n) => ({ id: n, label: n, unit: null })),
		rows: variants.map((v) => ({
			itemNumber: v.itemNumber,
			values: v.attributes ?? {},
		})),
	};
}

export const ProductPdfDocument = ({ data }: { data: ProductPdfData }) => {
	const {
		name,
		itemNumber,
		itemName,
		imageUrl,
		categoryTrail = [],
		shortDescription,
		application,
		notes,
		badges = [],
		keyFigures = [],
		qrDataUrl,
		logoUrl,
	} = data;

	const groups: PdfGroup[] =
		data.groups ??
		(data.specifications?.length
			? [{ title: "Spesifikasjoner", rows: data.specifications }]
			: []);
	const table = data.variantTable ?? legacyTable(data);

	// Columns where no variant has a value are left out (4839).
	const columns = (table?.columns ?? []).filter((c) =>
		table?.rows.some((r) => (r.values[c.id] ?? "").trim() !== ""),
	);
	const numericColumns = new Set(
		columns
			.filter((c) =>
				table?.rows.every((r) => {
					const v = r.values[c.id] ?? "";
					return v === "" || isNumeric(v);
				}),
			)
			.map((c) => c.id),
	);

	const date = new Date().toLocaleDateString("nb-NO", {
		day: "2-digit",
		month: "2-digit",
		year: "numeric",
	});
	const description = shortDescription || application;

	return (
		<Document title={`Produktdatablad ${name}`}>
			<Page
				size="A4"
				style={styles.page}>
				<View
					style={styles.header}
					fixed>
					<View style={styles.headerLeft}>
						{logoUrl && (
							<Image
								src={logoUrl}
								style={styles.logo}
							/>
						)}
						<Text style={styles.headerTitle}>Produktdatablad</Text>
					</View>
					<Text style={styles.headerDate}>{date}</Text>
				</View>

				<View style={styles.top}>
					<View style={styles.topText}>
						{categoryTrail.length > 0 && (
							<Text style={styles.trail}>{categoryTrail.join("  /  ")}</Text>
						)}
						<Text style={styles.name}>{name}</Text>
						<Text style={styles.variantLine}>
							<Text style={styles.variantLineStrong}>{itemNumber}</Text>
							{itemName ? `  ·  ${itemName}` : ""}
						</Text>
						{description && <Text style={styles.description}>{description}</Text>}
						{badges.length > 0 && (
							<View style={styles.badges}>
								{badges.map((b) => (
									<Text
										key={b}
										style={styles.badge}>
										{b}
									</Text>
								))}
							</View>
						)}
					</View>
					{imageUrl && (
						<Image
							src={imageUrl}
							style={styles.image}
						/>
					)}
				</View>

				{keyFigures.length > 0 && (
					<View style={styles.figures}>
						{keyFigures.slice(0, 4).map((f) => (
							<View
								key={f.name}
								style={styles.figure}>
								<Text style={styles.figureValue}>{f.value}</Text>
								<Text style={styles.figureLabel}>{f.name}</Text>
							</View>
						))}
					</View>
				)}

				{groups.length > 0 && (
					<View style={styles.groups}>
						{groups
							.filter((g) => g.rows.length > 0)
							.map((g) => (
								<View
									key={g.title}
									style={styles.group}
									wrap={false}>
									<Text style={styles.groupTitle}>{g.title}</Text>
									{g.rows.map((r, i) => (
										<View
											key={`${g.title}-${i}`}
											style={styles.row}>
											<Text style={styles.rowName}>{r.name}</Text>
											<Text style={styles.rowValue}>{r.value || "–"}</Text>
										</View>
									))}
								</View>
							))}
					</View>
				)}

				{notes ? <Text style={styles.notes}>{notes}</Text> : null}

				{table && table.rows.length > 0 && columns.length > 0 && (
					<View>
						<Text style={styles.tableTitle}>
							Alle dimensjoner ({table.rows.length})
						</Text>
						<View
							style={styles.tableHead}
							fixed>
							<View style={styles.th}>
								<Text style={styles.thLabel}>Varenr.</Text>
							</View>
							{columns.map((c) => (
								<View
									key={c.id}
									style={
										numericColumns.has(c.id)
											? [styles.th, { alignItems: "flex-end" }]
											: styles.th
									}>
									<Text style={styles.thLabel}>{c.label}</Text>
									{c.unit && <Text style={styles.thUnit}>{c.unit}</Text>}
								</View>
							))}
						</View>
						{table.rows.map((r) => {
							const selected = r.itemNumber === itemNumber;
							return (
								<View
									key={r.itemNumber}
									style={selected ? [styles.tr, styles.trSelected] : styles.tr}
									wrap={false}>
									<Text style={selected ? [styles.td, styles.tdSelected] : styles.td}>
										{r.itemNumber}
									</Text>
									{columns.map((c) => {
										const value = r.values[c.id] ?? "";
										const cellStyle = [
											styles.td,
											...(numericColumns.has(c.id) ? [styles.tdNumber] : []),
											...(selected ? [styles.tdSelected] : []),
										];
										return (
											<Text
												key={c.id}
												style={cellStyle}>
												{value || "–"}
											</Text>
										);
									})}
								</View>
							);
						})}
					</View>
				)}

				<View
					style={styles.footer}
					fixed>
					{qrDataUrl && (
						<Image
							src={qrDataUrl}
							style={styles.qr}
						/>
					)}
					<Text style={styles.footerText}>
						Data kan endres – siste versjon på tessix.no{"\n"}
						TESS AS · tess@tess.no · Hovedkontor 32 84 40 00
					</Text>
					<Text
						style={styles.pageNumber}
						render={({ pageNumber, totalPages }) =>
							totalPages > 1 ? `Side ${pageNumber} av ${totalPages}` : ""
						}
					/>
				</View>
			</Page>
		</Document>
	);
};

function resolveAbsoluteUrl(src: string): string {
	if (src.startsWith("//")) {
		return `https:${src}`;
	}
	if (src.startsWith("http://") || src.startsWith("https://")) {
		return src;
	}
	if (typeof window !== "undefined") {
		return new URL(src, window.location.origin).toString();
	}
	return src;
}

async function blobToDataUrl(blob: Blob): Promise<string> {
	return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onloadend = () => resolve(reader.result as string);
		reader.onerror = reject;
		reader.readAsDataURL(blob);
	});
}

async function imageToDataUrl(imagePath: string): Promise<string> {
	const response = await fetch(imagePath);
	if (!response.ok) {
		throw new Error(
			`Failed to fetch image: ${response.status} ${response.statusText}`,
		);
	}
	return blobToDataUrl(await response.blob());
}

/**
 * Embed product images as data URLs. Remote Bluestone URLs are fetched via
 * /api/pdf-image so CORS does not blank the image in @react-pdf/renderer.
 */
async function resolvePdfImageSrc(
	src: string | undefined,
): Promise<string | undefined> {
	if (!src) return undefined;
	if (src.startsWith("data:")) return src;
	const absolute = resolveAbsoluteUrl(src);

	try {
		return await imageToDataUrl(absolute);
	} catch (directError) {
		console.warn("Direct image fetch failed, trying pdf-image proxy", directError);
	}

	try {
		const proxyUrl = `/api/pdf-image?url=${encodeURIComponent(absolute)}`;
		return await imageToDataUrl(proxyUrl);
	} catch (proxyError) {
		console.warn("Kunne ikke konvertere produktbilde:", proxyError);
		return undefined;
	}
}

export async function generateProductPdf(data: ProductPdfData) {
	const { pdf } = await import("@react-pdf/renderer");

	const convertedImageUrl = await resolvePdfImageSrc(data.imageUrl);

	let logoDataUrl: string | undefined;
	try {
		logoDataUrl = await imageToDataUrl(
			resolveAbsoluteUrl("/images/tess-logo.png"),
		);
	} catch (error) {
		console.warn("Kunne ikke laste logo fra /images/tess-logo.png:", error);
	}

	const pdfInstance = pdf(
		<ProductPdfDocument
			data={{ ...data, imageUrl: convertedImageUrl, logoUrl: logoDataUrl }}
		/>,
	);
	const blob = await pdfInstance.toBlob();

	const url = URL.createObjectURL(blob);
	const link = document.createElement("a");
	link.href = url;
	link.download = `Produktdatablad_${data.name.replace(/[^a-z0-9æøå]/gi, "_")}_${data.itemNumber}.pdf`;
	document.body.appendChild(link);
	link.click();
	document.body.removeChild(link);
	URL.revokeObjectURL(url);
}
