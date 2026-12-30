import type { GetAssetsResponse } from "@/types/assets.types";

/** Hose details record view (3.1) and edit mode (3.2). */

export type Lang = "no" | "en";
export type Label = Record<Lang, string>;

export type SectionKey =
	| "identification"
	| "mainOrder"
	| "pressureTesting"
	| "hoseModule"
	| "partsOnHose"
	| "maintenance"
	| "customerData"
	| "additionalInfo"
	| "emergencyHose"
	| "certificates"
	| "documents"
	| "history";

export type FieldValue = string | number | boolean | null | undefined;

export interface FieldDef {
	key: string;
	label: Label;
	get: (d: GetAssetsResponse) => FieldValue;
	required?: boolean;
	locked?: boolean;
	calc?: (values: Record<string, FieldValue>) => FieldValue;
	type?: "text" | "number" | "date" | "boolean" | "textarea";
	hoseTypeDetails?: boolean;
	column: "left" | "right";
}

export interface SectionDef {
	key: SectionKey;
	label: Label;
	fields: FieldDef[];
}

const BAR_TO_PSI = 14.5038;

const num = (v: FieldValue) =>
	v === null || v === undefined || v === "" ? NaN : Number(v);

const addMonths = (date: FieldValue, months: FieldValue) => {
	const d = new Date(String(date ?? ""));
	const m = num(months);
	if (Number.isNaN(d.getTime()) || Number.isNaN(m)) return null;
	d.setMonth(d.getMonth() + m);
	return d.toISOString().slice(0, 10);
};

const monthsBetween = (from?: string | null, to?: string | null) => {
	if (!from || !to) return null;
	const a = new Date(from);
	const b = new Date(to);
	if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return null;
	const months =
		(b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
	return months > 0 ? months : null;
};

const extra = (d: GetAssetsResponse, key: string) => {
	const bag = d as GetAssetsResponse & Record<string, unknown>;
	const line = d.hoseLine as GetAssetsResponse["hoseLine"] &
		Record<string, unknown>;
	const maint = d.maintenanceDetails as GetAssetsResponse["maintenanceDetails"] &
		Record<string, unknown>;
	const value = line?.[key] ?? maint?.[key] ?? bag[key];
	return (value as FieldValue) ?? null;
};

const statusLabel = (status?: string) => {
	if (status === "Processed") return "Delivered, active";
	return status ?? null;
};

export const RECORD_SECTIONS: SectionDef[] = [
	{
		key: "identification",
		label: { no: "Identifikasjon", en: "Identification" },
		fields: [
			{ key: "posId", label: { no: "POS ID", en: "POS ID" }, get: (d) => d.hoseLine?.hexagonId, required: true, locked: true, column: "left" },
			{ key: "globalId", label: { no: "Global ID", en: "Global ID" }, get: (d) => d.hoseLine?.assetId, locked: true, column: "left" },
			{ key: "externalId", label: { no: "Ekstern ID", en: "External ID" }, get: (d) => d.hoseLine?.gs1, required: true, column: "right" },
			{ key: "rfid", label: { no: "RFID", en: "RFID" }, get: (d) => d.hoseLine?.rfid, required: true, column: "right" },
		],
	},
	{
		key: "mainOrder",
		label: { no: "Hovedordreinformasjon", en: "Main order information" },
		fields: [
			{ key: "customerNo", label: { no: "Kundenr.", en: "Customer no." }, get: (d) => d.hoseHeader?.customerNumber, required: true, column: "left" },
			{ key: "customer", label: { no: "Kunde", en: "Customer" }, get: (d) => d.hoseHeader?.organization || null, required: true, column: "left" },
			{ key: "s1Code", label: { no: "S1-kode", en: "S1 code" }, get: (d) => d.hoseLine?.s1?.s1Code, required: true, column: "left" },
			{ key: "s1", label: { no: "S1 anlegg, fartøy, enhet", en: "S1 plant/vessel/unit" }, get: (d) => d.hoseLine?.s1?.s1Name, required: true, column: "left" },
			{ key: "s2Code", label: { no: "S2-kode", en: "S2 code" }, get: (d) => d.hoseLine?.s2?.s2Code, required: true, column: "left" },
			{ key: "s2", label: { no: "S2-utstyr", en: "S2 equipment" }, get: (d) => d.hoseLine?.s2?.s2Name, required: true, column: "left" },
			{ key: "equipmentSubunit", label: { no: "Utstyrsdel", en: "Equipment subunit" }, get: (d) => d.hoseLine?.equipmentSubunit, column: "left" },
			{ key: "otherInfo", label: { no: "Annen info", en: "Other info" }, get: (d) => d.hoseHeader?.otherInfo || d.hoseData?.hoseOtherInfo, column: "left" },
			{ key: "customerId", label: { no: "Kunde-ID", en: "Customer ID" }, get: (d) => d.hoseLine?.customerId, column: "left" },
			{ key: "customerEq", label: { no: "Kundens utstyrsnr.", en: "Customer equipment no." }, get: (d) => d.hoseLine?.customerEq, column: "left" },
			{ key: "system", label: { no: "System", en: "System" }, get: (d) => d.hoseLine?.system, column: "left" },
			{ key: "productionDate", label: { no: "Produksjonsdato", en: "Production date" }, get: (d) => d.hoseLine?.productionDate, required: true, type: "date", column: "right" },
			{ key: "installedDate", label: { no: "Installasjonsdato", en: "Installation date" }, get: (d) => d.hoseLine?.installedDate, required: true, type: "date", column: "right" },
			{ key: "customerOrderNumber", label: { no: "Kundens ordrenr.", en: "Cust Order No" }, get: (d) => d.hoseHeader?.customerOrderNumber, column: "right" },
			{ key: "tessOrderNumber", label: { no: "TESS-ordrenr.", en: "TESS Order No" }, get: (d) => d.hoseHeader?.tessOrderNumber, locked: true, column: "right" },
			{ key: "tessAsOrderNumber", label: { no: "TESS logg-ordrenr.", en: "TESS Log Order No" }, get: (d) => d.hoseHeader?.tessAsOrderNumber, locked: true, column: "right" },
			{ key: "department", label: { no: "Avdeling", en: "Department" }, get: (d) => d.hoseHeader?.department, column: "right" },
			{ key: "equipmentType", label: { no: "Utstyrstype", en: "Equipment type" }, get: (d) => d.hoseLine?.primarySystem || d.hoseLine?.genericHoseTypeId?.genericHoseTypeName, required: true, column: "right" },
			{ key: "status", label: { no: "Status", en: "Status" }, get: (d) => statusLabel(d.hoseLine?.currentStatus), required: true, locked: true, column: "right" },
		],
	},
	{
		key: "pressureTesting",
		label: { no: "Trykktesting", en: "Pressure testing" },
		fields: [
			{ key: "pressureTestInterval", label: { no: "Trykktestintervall (måneder)", en: "Pressure test interval (months)" }, get: (d) => extra(d, "pressureTestInterval") ?? monthsBetween(d.maintenanceDetails?.pressureTestDate, d.maintenanceDetails?.nextPressureTest), type: "number", column: "left" },
			{ key: "wpBar", label: { no: "Arbeidstrykk (bar)", en: "Working pressure (bar)" }, get: (d) => d.hoseData?.wpBar, required: true, type: "number", column: "left" },
			{ key: "wpPsi", label: { no: "Arbeidstrykk (psi)", en: "Working pressure (psi)" }, get: (d) => d.hoseData?.wpPsi, locked: true, type: "number", calc: (v) => (Number.isNaN(num(v.wpBar)) ? null : Math.round(num(v.wpBar) * BAR_TO_PSI)), column: "left" },
			{ key: "pressureFactor", label: { no: "Trykkfaktor", en: "Pressure factor" }, get: (d) => extra(d, "pressureFactor") ?? extra(d, "testFactor"), required: true, type: "number", column: "left" },
			{ key: "holdingTime", label: { no: "Holdetid", en: "Holding time" }, get: (d) => d.testing?.testTime, required: true, column: "left" },
			{ key: "testMedium", label: { no: "Testmedium", en: "Test media" }, get: (d) => d.testing?.testMediumStats, required: true, column: "left" },
			{ key: "testedToBar", label: { no: "Testet til (bar)", en: "Tested to (bar)" }, get: (d) => extra(d, "testedToBar"), locked: true, calc: (v) => (Number.isNaN(num(v.wpBar) * num(v.pressureFactor)) ? null : Math.round(num(v.wpBar) * num(v.pressureFactor))), column: "right" },
			{ key: "testedToPsi", label: { no: "Testet til (psi)", en: "Tested to (psi)" }, get: (d) => extra(d, "testedToPsi"), locked: true, calc: (v) => (Number.isNaN(num(v.wpBar) * num(v.pressureFactor)) ? null : Math.round(num(v.wpBar) * num(v.pressureFactor) * BAR_TO_PSI)), column: "right" },
			{ key: "workOrderNo", label: { no: "Arbeidsordrenr.", en: "Work order no" }, get: (d) => extra(d, "workOrderNo") ?? extra(d, "pressureTestWorkOrder"), column: "right" },
			{ key: "pressureTestDate", label: { no: "Trykktestdato", en: "Pressure test date" }, get: (d) => d.maintenanceDetails?.pressureTestDate, type: "date", column: "right" },
			{ key: "nextPressureTest", label: { no: "Neste trykktestdato", en: "Next pressure test date" }, get: (d) => d.maintenanceDetails?.nextPressureTest, locked: true, type: "date", calc: (v) => addMonths(v.pressureTestDate, v.pressureTestInterval), column: "right" },
			{ key: "pressureApproved", label: { no: "Godkjent", en: "Approved" }, get: (d) => d.testing?.pressureTestStatus, required: true, column: "right" },
			{ key: "pressureComments", label: { no: "Kommentarer", en: "Comments" }, get: (d) => extra(d, "pressureComments") ?? extra(d, "testComments"), type: "textarea", column: "right" },
		],
	},
	{
		key: "hoseModule",
		label: { no: "Slangemodul", en: "Hose module" },
		fields: [
			{ key: "description", label: { no: "Beskrivelse", en: "Description" }, get: (d) => d.hoseLine?.itemDescription, required: true, column: "left" },
			{ key: "lengthMm", label: { no: "Lengde (mm)", en: "Length (mm)" }, get: (d) => d.hoseData?.hoselengthMm, required: true, type: "number", column: "left" },
			{ key: "wpBarHose", label: { no: "Arbeidstrykk (bar)", en: "Working pressure (bar)" }, get: (d) => d.hoseData?.wpBar, required: true, type: "number", column: "left" },
			{ key: "wpPsiHose", label: { no: "Arbeidstrykk (psi)", en: "Working pressure (psi)" }, get: (d) => d.hoseData?.wpPsi, locked: true, calc: (v) => (Number.isNaN(num(v.wpBarHose ?? v.wpBar)) ? null : Math.round(num(v.wpBarHose ?? v.wpBar) * BAR_TO_PSI)), column: "left" },
			{ key: "hoseType", label: { no: "Slangetype", en: "Hose type" }, get: (d) => d.hoseData?.hoseType?.hoseTypeName, required: true, hoseTypeDetails: true, column: "left" },
			{ key: "class", label: { no: "Klasse", en: "Class" }, get: (d) => d.hoseData?.class?.className, column: "left" },
			{ key: "ferrule1", label: { no: "Hylse 1", en: "Ferrule 1" }, get: (d) => d.hoseData?.ferrule1, column: "left" },
			{ key: "ferrule2", label: { no: "Hylse 2", en: "Ferrule 2" }, get: (d) => d.hoseData?.ferrule2, column: "left" },
			{ key: "insert1", label: { no: "Innsats 1", en: "Insert 1" }, get: (d) => d.hoseData?.insert1, column: "left" },
			{ key: "insert2", label: { no: "Innsats 2", en: "Insert 2" }, get: (d) => d.hoseData?.insert2, column: "left" },
			{ key: "couplingOrientation", label: { no: "Koblingsretning", en: "Coupling orientation" }, get: (d) => d.hoseData?.couplingOrientation?.orientationCode, column: "left" },
			{ key: "pinPricked", label: { no: "Prikket", en: "Pin-pricked" }, get: (d) => d.hoseData?.pinPricked, type: "boolean", column: "left" },
			{ key: "hoseMedium", label: { no: "Slangemedium", en: "Hose medium" }, get: (d) => d.hoseData?.hoseMediumTemperature, required: true, column: "left" },
			{ key: "hoseFunction", label: { no: "Slangefunksjon", en: "Hose function" }, get: (d) => d.hoseData?.hoseFunction, required: true, column: "left" },
			{ key: "constructionType", label: { no: "Konstruksjonstype", en: "Construction type" }, get: (d) => d.hoseLine?.constructionType?.constructionType, column: "left" },
			{ key: "conductivity", label: { no: "Elektrisk ledningsevne (Ohm)", en: "Electrical conductivity (Ohm)" }, get: (d) => extra(d, "electricalConductivity") ?? extra(d, "conductivity"), column: "left" },
			{ key: "ecomReady", label: { no: "Klar for e-handel", en: "Ecom ready" }, get: (d) => d.hoseLine?.ecomEligible ?? (Number(d.hoseLine?.ecom) === 1), type: "boolean", locked: true, column: "left" },
			{ key: "warranty", label: { no: "Slangegaranti", en: "Hose warranty" }, get: (d) => d.hoseData?.hoseWarranty, column: "left" },
			{ key: "warrantyComment", label: { no: "Garantikommentar", en: "Hose warranty comment" }, get: (d) => d.hoseData?.hoseWarrantyComment, column: "left" },
			{ key: "genericHoseType", label: { no: "Generisk slangetype", en: "Generic hose type" }, get: (d) => d.hoseLine?.genericHoseTypeId?.genericHoseTypeName, required: true, column: "right" },
			{ key: "dimension", label: { no: "Slangedimensjon", en: "Hose dimension" }, get: (d) => d.hoseData?.hoseDimension?.hoseDimension, required: true, column: "right" },
			{ key: "outerCover", label: { no: "Ytterkappe", en: "Outer cover" }, get: (d) => d.hoseLine?.outerCover, column: "right" },
			{ key: "typeFittingEnd1", label: { no: "Koblingstype – ende 1", en: "Type fitting – End 1" }, get: (d) => d.hoseFitting1?.typeFittingEnd?.fittingEnd, column: "right" },
			{ key: "typeSubEnd1", label: { no: "Undertype – ende 1", en: "Type sub category – End 1" }, get: (d) => d.hoseFitting1?.typeSubCategoryEnd, column: "right" },
			{ key: "genericDimEnd1", label: { no: "Generisk dim – ende 1", en: "Generic dim – End 1" }, get: (d) => d.hoseFitting1?.genericDimensionEnd?.genericDimensionName, column: "right" },
			{ key: "genderEnd1", label: { no: "Kjønn – ende 1", en: "Gender – End 1" }, get: (d) => d.hoseFitting1?.genderEnd, column: "right" },
			{ key: "angleEnd1", label: { no: "Vinkel – ende 1", en: "Angle – End 1" }, get: (d) => d.hoseFitting1?.angleEnd, column: "right" },
			{ key: "materialEnd1", label: { no: "Materialkvalitet – ende 1", en: "Material quality – End 1" }, get: (d) => d.hoseFitting1?.materialQualityEnd, column: "right" },
			{ key: "typeFittingEnd2", label: { no: "Koblingstype – ende 2", en: "Type fitting – End 2" }, get: (d) => d.hoseFitting2?.typeFittingEnd?.fittingEnd, column: "right" },
			{ key: "typeSubEnd2", label: { no: "Undertype – ende 2", en: "Type sub category – End 2" }, get: (d) => d.hoseFitting2?.typeSubCategoryEnd, column: "right" },
			{ key: "genericDimEnd2", label: { no: "Generisk dim – ende 2", en: "Generic dim – End 2" }, get: (d) => d.hoseFitting2?.genericDimensionEnd?.genericDimensionName, column: "right" },
			{ key: "genderEnd2", label: { no: "Kjønn – ende 2", en: "Gender – End 2" }, get: (d) => d.hoseFitting2?.genderEnd, column: "right" },
			{ key: "angleEnd2", label: { no: "Vinkel – ende 2", en: "Angle – End 2" }, get: (d) => d.hoseFitting2?.angleEnd, column: "right" },
			{ key: "materialEnd2", label: { no: "Materialkvalitet – ende 2", en: "Material quality – End 2" }, get: (d) => d.hoseFitting2?.materialQualityEnd, column: "right" },
			{ key: "generalComment", label: { no: "Generell kommentar (PTC)", en: "General comment (PTC)" }, get: (d) => d.hoseLine?.generalCommentPtc, type: "textarea", column: "right" },
			{ key: "commentEnd1", label: { no: "Kommentar ende 1 (PTC)", en: "Comment end 1 (PTC)" }, get: (d) => d.hoseFitting1?.commentEndPtc, type: "textarea", column: "right" },
			{ key: "commentEnd2", label: { no: "Kommentar ende 2 (PTC)", en: "Comment end 2 (PTC)" }, get: (d) => d.hoseFitting2?.commentEndPtc, type: "textarea", column: "right" },
			{ key: "originalHoseComment", label: { no: "Kommentar original slange", en: "Original hose comment" }, get: (d) => d.hoseLine?.originalHoseComment, type: "textarea", column: "right" },
			{ key: "additionalComment", label: { no: "Tilleggskommentar", en: "Additional comment" }, get: (d) => d.hoseLine?.additionalComment, type: "textarea", column: "right" },
		],
	},
	{
		key: "partsOnHose",
		label: { no: "Tilleggsdeler montert på slangen", en: "Additional parts mounted on hose" },
		fields: [
			{ key: "aEnd1", label: { no: "Tillegg A ende 1", en: "Add A end 1" }, get: (d) => d.additionals?.aEnd1, column: "left" },
			{ key: "bEnd1", label: { no: "Tillegg B ende 1", en: "Add B end 1" }, get: (d) => d.additionals?.bEnd1, column: "left" },
			{ key: "cEnd1", label: { no: "Tillegg C ende 1", en: "Add C end 1" }, get: (d) => d.additionals?.cEnd1, column: "left" },
			{ key: "dEnd1", label: { no: "Tillegg D ende 1", en: "Add D end 1" }, get: (d) => d.additionals?.dEnd1, column: "left" },
			{ key: "eEnd1", label: { no: "Tillegg E ende 1", en: "Add E end 1" }, get: (d) => d.additionals?.eEnd1, column: "left" },
			{ key: "hoseReel", label: { no: "Slangetrommel", en: "Hose reel" }, get: (d) => d.hoseLine?.hoseReel, column: "left" },
			{ key: "spiralGuard", label: { no: "Spiralbeskyttelse", en: "Spiral guard" }, get: (d) => d.hoseLine?.spiralGuard, column: "left" },
			{ key: "hoseProtection", label: { no: "Slangebeskyttelse", en: "Hose protection" }, get: (d) => d.hoseLine?.hoseProtection, column: "left" },
			{ key: "aEnd2", label: { no: "Tillegg A ende 2", en: "Add A end 2" }, get: (d) => d.additionals?.aEnd2, column: "right" },
			{ key: "bEnd2", label: { no: "Tillegg B ende 2", en: "Add B end 2" }, get: (d) => d.additionals?.bEnd2, column: "right" },
			{ key: "cEnd2", label: { no: "Tillegg C ende 2", en: "Add C end 2" }, get: (d) => d.additionals?.cEnd2, column: "right" },
			{ key: "dEnd2", label: { no: "Tillegg D ende 2", en: "Add D end 2" }, get: (d) => d.additionals?.dEnd2, column: "right" },
			{ key: "eEnd2", label: { no: "Tillegg E ende 2", en: "Add E end 2" }, get: (d) => d.additionals?.eEnd2, column: "right" },
			{ key: "hookie", label: { no: "Hookie", en: "Hookie" }, get: (d) => d.hoseLine?.hookie, column: "right" },
			{ key: "whipcheck", label: { no: "Whipcheck", en: "Whipcheck" }, get: (d) => d.hoseLine?.whipcheck, column: "right" },
			{ key: "breakaway", label: { no: "Break away / weak link", en: "Break away / weak link" }, get: (d) => d.hoseLine?.breakaway, column: "right" },
		],
	},
	{
		key: "maintenance",
		label: { no: "Vedlikehold og intervaller", en: "Maintenance details and intervals" },
		fields: [
			{ key: "inspectedDate", label: { no: "Inspisert dato", en: "Inspected date" }, get: (d) => d.maintenanceDetails?.inspectedDate, required: true, locked: true, type: "date", column: "left" },
			{ key: "inspector", label: { no: "Inspektør", en: "Inspector" }, get: (d) => d.maintenanceDetails?.inspector, required: true, locked: true, column: "left" },
			{ key: "condition", label: { no: "Tilstand", en: "Condition" }, get: (d) => d.maintenanceDetails?.hoseCondition, required: true, locked: true, column: "left" },
			{ key: "approved", label: { no: "Godkjent", en: "Approved" }, get: (d) => d.maintenanceDetails?.approved, required: true, locked: true, type: "boolean", column: "left" },
			{ key: "inspectionComment", label: { no: "Inspeksjonskommentar", en: "Inspection comment" }, get: (d) => d.maintenanceDetails?.inspectionComment, locked: true, type: "textarea", column: "left" },
			{ key: "inspectionInterval", label: { no: "Inspeksjonsintervall", en: "Inspection interval" }, get: (d) => extra(d, "inspectionInterval") ?? monthsBetween(d.maintenanceDetails?.inspectedDate, d.maintenanceDetails?.nextInspectionDate), required: true, type: "number", column: "right" },
			{ key: "nextInspection", label: { no: "Neste inspeksjon", en: "Next inspection" }, get: (d) => d.maintenanceDetails?.nextInspectionDate, required: true, locked: true, type: "date", column: "right" },
			{ key: "replacementInterval", label: { no: "Utskiftingsintervall", en: "Replacement interval" }, get: (d) => extra(d, "replacementInterval"), required: true, type: "number", column: "right" },
			{ key: "replacementDate", label: { no: "Utskiftingsdato", en: "Replacement date" }, get: (d) => d.maintenanceDetails?.nextHoseReplacement, required: true, locked: true, type: "date", column: "right" },
		],
	},
	{
		key: "customerData",
		label: { no: "Kundedata", en: "Customer data" },
		fields: [
			{ key: "drawingNumber", label: { no: "Tegningsnr.", en: "Drawing no." }, get: (d) => d.customerData?.drawingNumber, required: true, column: "left" },
			{ key: "posNumber", label: { no: "(Tgn) pos.nr.", en: "(Drw) pos no." }, get: (d) => d.customerData?.posNumber, required: true, column: "left" },
			{ key: "artNumber", label: { no: "(Tgn) art.nr.", en: "(Drw) art no." }, get: (d) => d.customerData?.artNumber, required: true, column: "left" },
			{ key: "customerArtNumber", label: { no: "Kundens art.nr.", en: "Customer art no." }, get: (d) => d.customerData?.customerArtNumber, column: "left" },
			{ key: "criticality", label: { no: "Kritikalitet", en: "Criticality" }, get: (d) => d.customerData?.criticality?.criticalityName, required: true, column: "right" },
			{ key: "pollutionExposure", label: { no: "Forurensning", en: "Pollution exposure" }, get: (d) => d.customerData?.pollutionExposure, column: "right" },
			{ key: "uvExposure", label: { no: "UV-eksponering", en: "UV exposure" }, get: (d) => d.customerData?.uxExposure, column: "right" },
			{ key: "replacementComplexity", label: { no: "Utskiftingskompleksitet", en: "Replacement complexity" }, get: (d) => extra(d, "replacementComplexity"), column: "right" },
			{ key: "replacementComment", label: { no: "Utskiftingskommentar", en: "Replacement comment" }, get: (d) => extra(d, "replacementComment"), column: "right" },
		],
	},
	{
		key: "additionalInfo",
		label: { no: "Tilleggsinformasjon", en: "Additional information" },
		fields: [
			{ key: "cleaning", label: { no: "Rengjøring", en: "Cleaning" }, get: (d) => d.customerData?.cleaning, column: "left" },
			{ key: "flushingStandard", label: { no: "Spylestandard", en: "Flushing standard" }, get: (d) => d.customerData?.flushingStandard, column: "left" },
			{ key: "flushingMedia", label: { no: "Spylemedium", en: "Flushing media" }, get: (d) => d.customerData?.flushingMedia?.flushingMediaName, column: "left" },
			{ key: "minTemp", label: { no: "Min. temp", en: "Min temp" }, get: (d) => d.customerData?.minimumTemperature, column: "right" },
			{ key: "maxTemp", label: { no: "Maks. temp", en: "Max temp" }, get: (d) => d.customerData?.maximumTemperature, column: "right" },
			{ key: "colorCode", label: { no: "Fargekode", en: "Color code" }, get: (d) => d.customerData?.color, column: "right" },
		],
	},
	{
		key: "emergencyHose",
		label: { no: "Nødslangemodul", en: "Emergency hose module" },
		fields: [
			{ key: "emergencyHose", label: { no: "Nødslange", en: "Emergency hose" }, get: (d) => (d.customerData?.emergencyHoseLink ? true : false), type: "boolean", column: "left" },
			{ key: "emergencyHoseLink", label: { no: "Nødslangelenke", en: "Emergency hose link" }, get: (d) => d.customerData?.emergencyHoseLink, column: "left" },
			{ key: "emergencyHoseComment", label: { no: "Nødslangekommentar", en: "Emergency hose comment" }, get: (d) => d.customerData?.emergencyHoseComment, type: "textarea", column: "right" },
		],
	},
];

export const TABLE_SECTIONS: { key: SectionKey; label: Label }[] = [
	{ key: "certificates", label: { no: "Sertifikater", en: "Certificates" } },
	{ key: "documents", label: { no: "Dokumenter", en: "Documents" } },
	{ key: "history", label: { no: "Historikk", en: "History" } },
];

export const isEmpty = (v: FieldValue) =>
	v === null || v === undefined || (typeof v === "string" && v.trim() === "");

export function readValues(
	d: GetAssetsResponse | undefined,
	customerName?: string,
) {
	const values: Record<string, FieldValue> = {};
	if (!d) return values;
	for (const s of RECORD_SECTIONS)
		for (const f of s.fields) values[f.key] = f.get(d);
	if (isEmpty(values.customer) && customerName) values.customer = customerName;
	return withCalculated(values);
}

export function withCalculated(values: Record<string, FieldValue>) {
	const next = { ...values };
	for (const s of RECORD_SECTIONS)
		for (const f of s.fields)
			if (f.calc) {
				const c = f.calc(next);
				if (c !== null && c !== undefined) next[f.key] = c;
			}
	return next;
}

export function missingBySection(values: Record<string, FieldValue>) {
	const out: Partial<Record<SectionKey, FieldDef[]>> = {};
	for (const s of RECORD_SECTIONS) {
		const m = s.fields.filter((f) => f.required && isEmpty(values[f.key]));
		if (m.length) out[s.key] = m;
	}
	return out;
}
