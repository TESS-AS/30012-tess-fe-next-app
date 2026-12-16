/**
 * Which PIM attributes may be shown to customers, and how their values read.
 *
 * The prefix of an attribute identifier says what it is for: CARD and TESS
 * hold product data, FILT/SLIDE feed filters, META feeds search only, and
 * UNIT/MULT/ALGOLIA are technical. Only product data belongs on the product
 * page and the datasheet (DevOps 4837 / 4839).
 */

const HIDDEN_PREFIXES = [
	"META",
	"UNIT",
	"MULT",
	"ALGOLIA",
	"BASE",
	"FILT",
	"SLIDE",
	"DESC",
	"USPX",
];

/** Trade data: shown in the datasheet's Logistikk group, not among specs. */
export const LOGISTICS_ATTRIBUTE_IDS = {
	hsCode: "CARD000001",
	countryOfOrigin: "CARD000002",
	eqHubId: "EQHUBID",
} as const;

type AttributeLike = {
	attributeIdentifier?: string | null;
	attribute_identifier?: string | null;
};

export function getAttributeId(attr: AttributeLike): string {
	return (attr.attributeIdentifier ?? attr.attribute_identifier ?? "").trim();
}

/** True when the attribute is product data a customer should see. */
export function isDisplayAttribute(attr: AttributeLike): boolean {
	const id = getAttributeId(attr).toUpperCase();
	if (!id) return true;
	return !HIDDEN_PREFIXES.some((prefix) => id.startsWith(prefix));
}

export function isLogisticsAttribute(attr: AttributeLike): boolean {
	const id = getAttributeId(attr).toUpperCase();
	return Object.values(LOGISTICS_ATTRIBUTE_IDS).includes(id as never);
}

const NUMBER = /^\s*-?\d+(?:[.,]\d+)?\s*$/;
/** Semicolon ranges from PIM: "-40;121" → "−40 / +121". */
const NUMERIC_RANGE_SEMI =
	/^\s*(-?\d+(?:[.,]\d+)?)\s*;\s*(-?\d+(?:[.,]\d+)?)\s*$/;
/** Hyphen ranges: "5.2-5.5" → "5,2–5,5". */
const NUMERIC_RANGE_DASH =
	/^\s*(-?\d+(?:[.,]\d+)?)\s*-\s*(-?\d+(?:[.,]\d+)?)\s*$/;
/** Inch fractions/mixed numbers without a trailing quote: "1/4", "1 1/4". */
const INCH_VALUE =
	/^\s*(\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:[.,]\d+)?)\s*"?\s*$/;

/** "0.74" → "0,74" in Norwegian; integers and text are left as they are. */
export function formatNumber(value: string, locale: string): string {
	const text = value.trim();
	const signed = text.replace(/^-/, "−");
	return locale === "no" ? signed.replace(".", ",") : signed.replace(",", ".");
}

/** Datasheet / table display: "gr" is shown as "g". */
export function normalizeUnit(unit: string | null | undefined): string | null {
	if (!unit) return null;
	const trimmed = unit.trim();
	if (/^gr$/i.test(trimmed)) return "g";
	return trimmed;
}

/**
 * PIM stores ranges and lists with ";" ("-40;121", "2-lag;4-lag").
 * A range reads "−40 / +121" (with the unit when given), a hyphen range
 * "5,2–5,5", a list "2-lag, 4-lag", and a decimal number "0,74" in Norwegian.
 * Inch-like fractions get a trailing " when missing.
 */
export function formatAttributeValue(
	value: string | null | undefined,
	locale: string,
	unit?: string | null,
): string {
	if (value == null) return "";
	const text = String(value).trim();
	const displayUnit = normalizeUnit(unit);
	const suffix = displayUnit ? ` ${displayUnit}` : "";

	const semi = text.match(NUMERIC_RANGE_SEMI);
	if (semi) {
		const [low, high] = [semi[1], semi[2]];
		const plus = low.trim().startsWith("-") && !high.trim().startsWith("-");
		return `${formatNumber(low, locale)} / ${plus ? "+" : ""}${formatNumber(high, locale)}${suffix}`;
	}

	const dash = text.match(NUMERIC_RANGE_DASH);
	if (dash) {
		return `${formatNumber(dash[1], locale)}–${formatNumber(dash[2], locale)}${suffix}`;
	}

	if (NUMBER.test(text)) return `${formatNumber(text, locale)}${suffix}`;

	if (text.includes(";")) {
		return text
			.split(";")
			.map((part) => part.trim())
			.filter(Boolean)
			.join(", ");
	}

	const inch = text.match(INCH_VALUE);
	if (inch && text.includes("/")) {
		const core = inch[1].replace(/\s+$/, "");
		const quoted = /"$/.test(text.trimEnd()) ? core : `${core}"`;
		return `${quoted}${suffix}`;
	}

	return text;
}

const UNIT_AT_END =
	/\s*(?:\[([^\]]+)\]|(?:^|\s)((?:mm|cm|m|meter|kg|g|gr|bar|BAR|psi|PSI|kW|W|V|A|l|liter|tomme|inch|°C|%)(?:\s+(?:pr\.?|per)\s+\w+\.?)?))\s*$/;

/**
 * Splits "Innvendig diameter mm" into a label and a unit, so table headers
 * can show the unit on a second line instead of abbreviating the name.
 */
export function splitAttributeName(name: string): {
	label: string;
	unit: string | null;
} {
	const match = name.match(UNIT_AT_END);
	if (!match || match.index === 0) return { label: name, unit: null };
	const unit = normalizeUnit((match[1] ?? match[2] ?? match[0]).trim());
	return { label: name.slice(0, match.index).trim(), unit };
}

/** "PL" → "Polen". Falls back to the code where the browser has no name. */
export function countryName(code: string, locale: string): string {
	const trimmed = code?.trim();
	if (!trimmed || !/^[A-Za-z]{2}$/.test(trimmed)) return code;
	try {
		const names = new Intl.DisplayNames([locale === "no" ? "nb" : "en"], {
			type: "region",
		});
		return names.of(trimmed.toUpperCase()) ?? code;
	} catch {
		return code;
	}
}
