/**
 * Equinor (184200) S1 / Lokasjon helpers.
 *
 * Punchout login should remember which plant the user came from (PBI 2584)
 * and use it as the default location selector + order-history scope.
 */

export const SELECTED_S1_STORAGE_KEY = "selectedS1Code";
export const PUNCHOUT_S1_STORAGE_KEY = "punchoutS1Code";

/** Canonical Equinor S1 codes used in hose management. */
export const EQUINOR_S1_CODES = {
	TROLL_A: "1391731",
	GUDRUN: "1291619",
	DRAUPNER: "2090222",
	VALEMON: "1291617",
	SNORRE_A: "1291622",
	GULLFAKS_A: "1291607",
	SNORRE_B: "1370349",
	GULLFAKS_B: "1291608",
	GULLFAKS_C: "1291609",
	NORNE_SHIP: "1292731",
	OSEBERG_C: "1291630",
	OSEBERG_FELTSENTER: "1291633",
	AASTA_HANSTEEN: "1419515",
	NJORD_B: "1722691",
	OSEBERG_SOR: "1291631",
	OSEBERG_OST: "1291632",
	NJORD_A: "1292735",
	TROLL_C: "1291629",
	TROLL_B: "1294144",
	JOHAN_CASTBERG: "1958795",
	GRANE: "2070299",
	HEIDRUN_A: "1292728",
	HEIDRUN_B: "1328371",
	SLEIPNER: "1291571",
	JOHAN_SVERDRUP: "1405630",
	STATFJORD_A: "1953155",
	STATFJORD_B: "2077757",
	STATFJORD_C: "1937611",
	ASGARD_A: "1291618",
} as const;

/**
 * Equinor punchout PlantID (`plantNumber` on /user) → Tess S1 code.
 * Plant IDs match the leading number in S1 names (e.g. "1130 Troll A").
 */
export const EQUINOR_PLANT_ID_TO_S1: Record<string, string> = {
	"1130": EQUINOR_S1_CODES.TROLL_A,
	"1775": EQUINOR_S1_CODES.TROLL_B,
	"1776": EQUINOR_S1_CODES.TROLL_C,
	"1765": EQUINOR_S1_CODES.OSEBERG_C,
	"1772": EQUINOR_S1_CODES.OSEBERG_FELTSENTER,
	"1766": EQUINOR_S1_CODES.OSEBERG_SOR,
	"1767": EQUINOR_S1_CODES.OSEBERG_OST,
	"1219": EQUINOR_S1_CODES.AASTA_HANSTEEN,
	"1820": EQUINOR_S1_CODES.NJORD_A,
	"1821": EQUINOR_S1_CODES.NJORD_B,
	"1930": EQUINOR_S1_CODES.JOHAN_CASTBERG,
	"1755": EQUINOR_S1_CODES.GRANE,
	"1170": EQUINOR_S1_CODES.HEIDRUN_A,
	"1149": EQUINOR_S1_CODES.HEIDRUN_B,
	"1140": EQUINOR_S1_CODES.SLEIPNER,
	"1901": EQUINOR_S1_CODES.JOHAN_SVERDRUP,
	"1100": EQUINOR_S1_CODES.STATFJORD_A,
	"1101": EQUINOR_S1_CODES.STATFJORD_B,
	"1102": EQUINOR_S1_CODES.STATFJORD_C,
	"1190": EQUINOR_S1_CODES.ASGARD_A,
};

const S1_NAME_TO_CODE: Record<string, string> = {
	"troll a": EQUINOR_S1_CODES.TROLL_A,
	"1130 troll a": EQUINOR_S1_CODES.TROLL_A,
	"troll b": EQUINOR_S1_CODES.TROLL_B,
	"1775 troll b": EQUINOR_S1_CODES.TROLL_B,
	"troll c": EQUINOR_S1_CODES.TROLL_C,
	"1776 troll c": EQUINOR_S1_CODES.TROLL_C,
	gudrun: EQUINOR_S1_CODES.GUDRUN,
	draupner: EQUINOR_S1_CODES.DRAUPNER,
	valemon: EQUINOR_S1_CODES.VALEMON,
	"snorre a": EQUINOR_S1_CODES.SNORRE_A,
	"gullfaks a": EQUINOR_S1_CODES.GULLFAKS_A,
	"snorre b": EQUINOR_S1_CODES.SNORRE_B,
	"gullfaks b": EQUINOR_S1_CODES.GULLFAKS_B,
	"gullfaks c": EQUINOR_S1_CODES.GULLFAKS_C,
	norne: EQUINOR_S1_CODES.NORNE_SHIP,
	"oseberg c": EQUINOR_S1_CODES.OSEBERG_C,
	"1765 oseberg c": EQUINOR_S1_CODES.OSEBERG_C,
	"oseberg sør": EQUINOR_S1_CODES.OSEBERG_SOR,
	"oseberg sor": EQUINOR_S1_CODES.OSEBERG_SOR,
	"oseberg øst": EQUINOR_S1_CODES.OSEBERG_OST,
	"oseberg ost": EQUINOR_S1_CODES.OSEBERG_OST,
	"njord a": EQUINOR_S1_CODES.NJORD_A,
	"njord b": EQUINOR_S1_CODES.NJORD_B,
	"aasta hansteen": EQUINOR_S1_CODES.AASTA_HANSTEEN,
	"johan castberg": EQUINOR_S1_CODES.JOHAN_CASTBERG,
	grane: EQUINOR_S1_CODES.GRANE,
	"1755 grane": EQUINOR_S1_CODES.GRANE,
	"heidrun a": EQUINOR_S1_CODES.HEIDRUN_A,
	"1170 heidrun a": EQUINOR_S1_CODES.HEIDRUN_A,
	"heidrun b": EQUINOR_S1_CODES.HEIDRUN_B,
	"1149 heidrun b": EQUINOR_S1_CODES.HEIDRUN_B,
	"johan sverdrup": EQUINOR_S1_CODES.JOHAN_SVERDRUP,
	"1901 johan sverdrup": EQUINOR_S1_CODES.JOHAN_SVERDRUP,
	sleipner: EQUINOR_S1_CODES.SLEIPNER,
	"1140 sleipner": EQUINOR_S1_CODES.SLEIPNER,
	"statfjord a": EQUINOR_S1_CODES.STATFJORD_A,
	"1100 statfjord a": EQUINOR_S1_CODES.STATFJORD_A,
	"statfjord b": EQUINOR_S1_CODES.STATFJORD_B,
	"1101 statfjord b": EQUINOR_S1_CODES.STATFJORD_B,
	"statfjord c": EQUINOR_S1_CODES.STATFJORD_C,
	"1102 statfjord c": EQUINOR_S1_CODES.STATFJORD_C,
	"åsgard a": EQUINOR_S1_CODES.ASGARD_A,
	"asgard a": EQUINOR_S1_CODES.ASGARD_A,
	"1190 åsgard a": EQUINOR_S1_CODES.ASGARD_A,
	"1190 asgard a": EQUINOR_S1_CODES.ASGARD_A,
};

const KNOWN_CODES = new Set<string>(Object.values(EQUINOR_S1_CODES));

function normalizeS1Key(value: string): string {
	return value.trim().toLowerCase().replace(/\s+/g, " ");
}

/** Empty / placeholder PlantIDs from punchout (e.g. test value "0000"). */
export function isBlankPlantNumber(raw?: string | null): boolean {
	if (raw == null) return true;
	const trimmed = String(raw).trim();
	if (!trimmed) return true;
	return /^0+$/.test(trimmed);
}

/** Resolve a PlantID, plant name, or raw S1 code to a canonical S1 code. */
export function resolveEquinorS1Code(raw?: string | null): string | null {
	if (!raw) return null;
	const trimmed = String(raw).trim();
	if (!trimmed || isBlankPlantNumber(trimmed)) return null;
	if (KNOWN_CODES.has(trimmed)) return trimmed;

	const plantId = trimmed.replace(/^0+(?=\d)/, "");
	if (EQUINOR_PLANT_ID_TO_S1[trimmed]) return EQUINOR_PLANT_ID_TO_S1[trimmed];
	if (plantId && EQUINOR_PLANT_ID_TO_S1[plantId]) {
		return EQUINOR_PLANT_ID_TO_S1[plantId];
	}

	const key = normalizeS1Key(trimmed);
	if (S1_NAME_TO_CODE[key]) return S1_NAME_TO_CODE[key];

	// Partial match: "TROLL A - something" / "1130 Troll A"
	for (const [alias, code] of Object.entries(S1_NAME_TO_CODE)) {
		if (key.includes(alias) || alias.includes(key)) return code;
	}

	return null;
}

function readStorage(key: string): string | null {
	if (typeof window === "undefined") return null;
	try {
		return window.localStorage.getItem(key);
	} catch {
		return null;
	}
}

function writeStorage(key: string, value: string) {
	if (typeof window === "undefined") return;
	try {
		window.localStorage.setItem(key, value);
	} catch {
		/* ignore */
	}
}

/**
 * Forget the plant from any previous PunchOut session (4697). Called at the
 * start of every new session so the plant always comes from the current
 * PunchOut request; if the new request has no usable plant, the selector
 * falls back to the default instead of the previous session's plant.
 */
export function clearPunchoutS1() {
	if (typeof window === "undefined") return;
	try {
		window.localStorage.removeItem(PUNCHOUT_S1_STORAGE_KEY);
		window.localStorage.removeItem(SELECTED_S1_STORAGE_KEY);
	} catch {
		/* ignore */
	}
	window.dispatchEvent(new Event("equinor-s1-changed"));
}

/** Persist S1 from punchout login and sync the location selector key. */
export function rememberPunchoutS1(raw?: string | null): string | null {
	if (!raw || isBlankPlantNumber(raw)) return null;
	const trimmed = String(raw).trim();
	const code = resolveEquinorS1Code(trimmed);
	if (!code) return null;
	writeStorage(PUNCHOUT_S1_STORAGE_KEY, code);
	writeStorage(SELECTED_S1_STORAGE_KEY, code);
	if (typeof window !== "undefined") {
		window.dispatchEvent(new Event("equinor-s1-changed"));
	}
	return code;
}

/**
 * Current S1 for Equinor: last selected (incl. punchout seed) first,
 * then punchout memory, then Troll A as fallback.
 */
export function getEquinorDefaultS1Code(): string {
	const selected = readStorage(SELECTED_S1_STORAGE_KEY);
	const selectedResolved = resolveEquinorS1Code(selected) ?? selected;
	if (selectedResolved) return selectedResolved;
	const punchout = readStorage(PUNCHOUT_S1_STORAGE_KEY);
	const punchoutResolved = resolveEquinorS1Code(punchout) ?? punchout;
	if (punchoutResolved) return punchoutResolved;
	return EQUINOR_S1_CODES.TROLL_A;
}

export function setSelectedS1Code(code: string) {
	const resolved = resolveEquinorS1Code(code) ?? code;
	writeStorage(SELECTED_S1_STORAGE_KEY, resolved);
	if (typeof window !== "undefined") {
		window.dispatchEvent(new Event("equinor-s1-changed"));
	}
}

/**
 * Match a stored punchout/selected value against an S1 list (by code or name).
 * Used when the punchout payload sends a plant name like "TROLL A" / "TESS PRINCESS".
 */
export function matchS1FromList(
	stored: string | null | undefined,
	list: { S1Code: string; S1Name?: string }[],
): string | null {
	if (!stored || list.length === 0) return null;
	const resolved = resolveEquinorS1Code(stored) ?? stored.trim();
	const byCode = list.find((s1) => s1.S1Code === resolved);
	if (byCode) return byCode.S1Code;

	const key = normalizeS1Key(resolved);
	const byName = list.find((s1) => {
		const name = normalizeS1Key(s1.S1Name ?? "");
		return name === key || name.includes(key) || key.includes(name);
	});
	return byName?.S1Code ?? null;
}

/** Pull a possible S1 value from a punchout /user payload of unknown shape. */
export function extractS1FromUnknownPayload(payload: unknown): string | null {
	if (!payload || typeof payload !== "object") return null;
	const obj = payload as Record<string, unknown>;

	const directKeys = [
		"plantNumber",
		"PlantID",
		"plantId",
		"PlantId",
		"s1Code",
		"S1Code",
		"s1",
		"S1",
		"plant",
		"plantCode",
		"plantName",
		"location",
		"locationCode",
		"locationName",
		"site",
		"siteCode",
		"siteName",
		"defaultS1Code",
		"defaultS1",
		"companyName",
		"defaultCompanyName",
		"customerName",
	];

	for (const key of directKeys) {
		const value = obj[key];
		if (typeof value === "string" || typeof value === "number") {
			const resolved = resolveEquinorS1Code(String(value));
			if (resolved) return resolved;
		}
	}

	// Nested common shapes
	for (const nestedKey of ["user", "data", "profile", "shipTo", "address"]) {
		const nested = obj[nestedKey];
		const fromNested = extractS1FromUnknownPayload(nested);
		if (fromNested) return fromNested;
	}

	if (Array.isArray(payload)) {
		for (const item of payload) {
			const fromItem = extractS1FromUnknownPayload(item);
			if (fromItem) return fromItem;
		}
	}

	return null;
}
