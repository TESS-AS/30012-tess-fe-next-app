"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import type { CartKitItem } from "@/types/carts.types";
import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";

import { S2SearchCombobox, type S2Option } from "./s2-search-combobox";

/** Free-text field caps — nothing is enforced on the BE side yet; these
 *  are soft guardrails so users don't paste an essay into a cart line. */
const MAX_EQUIPMENT_DETAIL_LENGTH = 120;
const MAX_PLACEMENT_LENGTH = 120;

export interface PositionDetailsSave {
	s2Id?: number;
	equipmentDetail?: string;
	placement?: string;
}

interface PositionDetailsPanelProps {
	kit: CartKitItem;
	/** Available S2s under the kit's current S1 — passed in so the panel
	 *  doesn't own the hose-systems fetch. */
	s2Options: S2Option[];
	/** Initial values pulled from the kit (hose already in cart with saved
	 *  equipment detail / placement). */
	initialEquipmentDetail?: string;
	initialPlacement?: string;
	saving?: boolean;
	onSave: (changes: PositionDetailsSave) => void | Promise<void>;
}

/** Right-aside "Posisjon og detaljer" panel for the hose cart review step.
 *
 *  Scope matches the simpler of the three Figma mockups the team shared
 *  (screenshots 21.40.58 + 21.41.15): S2 searchable dropdown + Equipment
 *  details input + Placement input + Save button. The richer version
 *  (S1 header, Loose vs Fixed toggle, "Ny slange-ID" indicator) is
 *  deferred until the 24 Mar Lier workshop nails down the triggering
 *  rules — flagged explicitly in the PBI. */
export function PositionDetailsPanel({
	kit,
	s2Options,
	initialEquipmentDetail = "",
	initialPlacement = "",
	saving,
	onSave,
}: PositionDetailsPanelProps) {
	const t = useTranslations("Cart.review.positionPanel");

	const [selectedS2, setSelectedS2] = useState<S2Option | null>(() => {
		if (kit.s2?.s2Id && kit.s2?.s2Name) {
			return {
				id: kit.s2.s2Id,
				name: kit.s2.s2Name,
				code: kit.s2.s2Code,
			};
		}
		return null;
	});
	const [equipmentDetail, setEquipmentDetail] = useState(
		initialEquipmentDetail,
	);
	const [placement, setPlacement] = useState(initialPlacement);

	const handleSave = () => {
		if (!selectedS2) return;
		void onSave({
			s2Id: selectedS2.id,
			equipmentDetail: equipmentDetail.trim() || undefined,
			placement: placement.trim() || undefined,
		});
	};

	return (
		<aside className="h-fit rounded-xl border border-[#E8EAE9] bg-white p-4 sm:p-5">
			<h3 className="mb-4 text-base font-semibold text-[#0F1912]">
				{t("title")}
			</h3>

			<div className="space-y-4">
				<div>
					<label
						className="mb-1 block text-sm font-medium text-[#0F1912]"
						htmlFor="position-s2">
						S2
					</label>
					<S2SearchCombobox
						options={s2Options}
						value={selectedS2}
						onChange={setSelectedS2}
						s1Id={kit.s1?.s1Id ?? null}
					/>
					<p className="mt-1 text-xs text-[#5A615D]">
						{t("s2Helper")}
					</p>
				</div>

				<div>
					<label
						className="mb-1 block text-sm font-medium text-[#0F1912]"
						htmlFor="position-equipment-detail">
						{t("equipmentDetailLabel")}
					</label>
					<input
						id="position-equipment-detail"
						value={equipmentDetail}
						onChange={(e) =>
							setEquipmentDetail(
								e.target.value.slice(0, MAX_EQUIPMENT_DETAIL_LENGTH),
							)
						}
						className="h-10 w-full rounded-md border border-[#C1C4C2] bg-white px-3 text-sm text-[#0F1912] focus:border-[#009640] focus:ring-1 focus:ring-[#009640] focus:outline-none"
					/>
					<p className="mt-1 text-xs text-[#5A615D]">
						{t("equipmentDetailHelper")}
					</p>
				</div>

				<div>
					<label
						className="mb-1 block text-sm font-medium text-[#0F1912]"
						htmlFor="position-placement">
						{t("placementLabel")}
					</label>
					<input
						id="position-placement"
						value={placement}
						onChange={(e) =>
							setPlacement(e.target.value.slice(0, MAX_PLACEMENT_LENGTH))
						}
						className="h-10 w-full rounded-md border border-[#C1C4C2] bg-white px-3 text-sm text-[#0F1912] focus:border-[#009640] focus:ring-1 focus:ring-[#009640] focus:outline-none"
					/>
					<p className="mt-1 text-xs text-[#5A615D]">
						{t("placementHelper")}
					</p>
				</div>
			</div>

			<Button
				variant="greenSolid"
				onClick={handleSave}
				disabled={saving || !selectedS2}
				className="mt-5 h-11 w-full gap-2">
				{saving && <Loader2 className="h-4 w-4 animate-spin" />}
				{t("saveButton")}
			</Button>
		</aside>
	);
}
