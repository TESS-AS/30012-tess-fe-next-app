import type { GetAssetsResponse } from "@/types/assets.types";

/**
 * AB#4310 3.0 AC5 – the Status area lists the hose state plus every reason
 * that needs attention. Derived from the asset response; "Not found at last
 * inspection" is read from the inspection condition text until BE gives it
 * its own flag.
 */
export type ReasonKey =
	| "failedInspection"
	| "notFound"
	| "inspectionOverdue"
	| "replacementOverdue"
	| "inspectionRemarks"
	| "missingInfo";

export type ReasonTone = "red" | "orange" | "yellow";

export interface StatusReason {
	key: ReasonKey;
	tone: ReasonTone;
	/** Where the link goes (3.0 AC6). */
	target: "maintenance" | "missing";
}

const isPast = (date?: string | null) => {
	if (!date) return false;
	const d = new Date(date);
	return !Number.isNaN(d.getTime()) && d.getTime() < Date.now();
};

export function getStatusReasons(
	d: GetAssetsResponse | undefined,
	missingCount: number,
): StatusReason[] {
	if (!d) return [];
	const m = d.maintenanceDetails;
	const reasons: StatusReason[] = [];
	const condition = (m?.hoseCondition ?? "").toLowerCase();

	if (m?.inspectedDate && m.approved === false)
		reasons.push({
			key: "failedInspection",
			tone: "red",
			target: "maintenance",
		});
	if (condition.includes("not found") || condition.includes("ikke funnet"))
		reasons.push({ key: "notFound", tone: "red", target: "maintenance" });
	if (isPast(m?.nextInspectionDate))
		reasons.push({
			key: "inspectionOverdue",
			tone: "yellow",
			target: "maintenance",
		});
	if (isPast(m?.nextHoseReplacement))
		reasons.push({
			key: "replacementOverdue",
			tone: "yellow",
			target: "maintenance",
		});
	if (m?.approved && (m.inspectionComment ?? "").trim())
		reasons.push({
			key: "inspectionRemarks",
			tone: "yellow",
			target: "maintenance",
		});
	if (missingCount > 0)
		reasons.push({ key: "missingInfo", tone: "red", target: "missing" });

	return reasons;
}

export const TONE_CLASS: Record<ReasonTone, string> = {
	red: "text-[#C62828]",
	orange: "text-[#B45309]",
	yellow: "text-[#8A6D00]",
};

export const TONE_DOT: Record<ReasonTone, string> = {
	red: "bg-[#C62828]",
	orange: "bg-[#F59E0B]",
	yellow: "bg-[#FACC15]",
};
