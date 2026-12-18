"use client";

import { useEffect, useState } from "react";
import type { ReactElement } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { usePunchoutProfile } from "@/hooks/usePunchoutProfile";
import {
	getUserDimensions,
	updateUserDimensions,
} from "@/services/dimensions.service";
import type { DimensionLabel } from "@/types/dimensions.types";
import { useTranslations } from "next-intl";
import { toast } from "react-toastify";

/**
 * Dimensjoner › Oppsett (Prosjektmodul).
 *
 * The three dimension slots are fixed (Dimensjon 1–3). The customer admin
 * only gives each slot the name that buyers see as the field title in
 * checkout, e.g. "Avdeling", "Prosjekt", "Arbeidsordre".
 *
 * Unlike TypeModal, this always saves all three labels under their own slot
 * number (dimension_1_label … dimension_3_label), so an empty slot 2 does not
 * shift slot 3's label down.
 */
const SLOTS = [1, 2, 3] as const;

export default function DimensionSetup({
	onShowList,
}: {
	onShowList?: () => void;
}): ReactElement {
	const t = useTranslations("DimensionSetup");
	const { data: profile } = usePunchoutProfile();
	const customerNumber = profile?.customerNumbers?.[0] ?? "";

	const [labels, setLabels] = useState<string[]>(["", "", ""]);
	const [saved, setSaved] = useState<string[]>(["", "", ""]);
	const [isLoading, setIsLoading] = useState(true);
	const [isSaving, setIsSaving] = useState(false);

	useEffect(() => {
		if (!customerNumber) return;
		let cancelled = false;
		(async () => {
			try {
				const userDimensions = await getUserDimensions(customerNumber);
				const h = userDimensions?.[0]?.hierarchy ?? {};
				const next = [
					h.dimension1?.label ?? "",
					h.dimension2?.label ?? "",
					h.dimension3?.label ?? "",
				];
				if (!cancelled) {
					setLabels(next);
					setSaved(next);
				}
			} catch (error) {
				console.error("Error loading dimension labels:", error);
				if (!cancelled) toast.error(t("loadError"));
			} finally {
				if (!cancelled) setIsLoading(false);
			}
		})();
		return () => {
			cancelled = true;
		};
	}, [customerNumber, t]);

	const isDirty = labels.some((l, i) => l.trim() !== saved[i].trim());

	const handleSave = async () => {
		if (!customerNumber) return;
		setIsSaving(true);
		try {
			const payload: DimensionLabel = {};
			SLOTS.forEach((slot, i) => {
				payload[`dimension_${slot}_label`] = labels[i].trim();
			});
			await updateUserDimensions(customerNumber, payload);
			setSaved(labels.map((l) => l.trim()));
			toast.success(t("saveSuccess"));
		} catch (error) {
			console.error("Error updating dimension labels:", error);
			toast.error(t("saveError"));
		} finally {
			setIsSaving(false);
		}
	};

	return (
		<div className="space-y-6">
			<div>
				<h1 className="text-2xl font-semibold">{t("title")}</h1>
				<p className="mt-1 max-w-[680px] text-[#5A615D]">{t("description")}</p>
			</div>

			<section
				aria-labelledby="dimension-setup-structure"
				className="space-y-3 rounded-lg border border-[#C1C4C2] bg-white p-5">
				<div className="flex items-center justify-between">
					<h2
						id="dimension-setup-structure"
						className="text-lg font-semibold">
						{t("structure")}
					</h2>
					<span className="text-sm text-[#5A615D]">
						{t("inUse", {
							count: labels.filter((l) => l.trim()).length,
						})}
					</span>
				</div>

				{SLOTS.map((slot, i) => {
					const inputId = `dimension-${slot}-label`;
					const parent = i > 0 ? labels[i - 1].trim() : "";
					return (
						<div
							key={slot}
							className="flex flex-wrap items-center gap-4 rounded-lg border border-[#C1C4C2] p-4"
							style={{ marginLeft: i * 28 }}>
							<span
								aria-hidden="true"
								className="flex h-10 w-10 flex-none items-center justify-center rounded-lg bg-[#DCF7E0] font-bold text-[#1C6D2C]">
								{slot}
							</span>
							<div className="min-w-[220px] flex-1">
								<label
									htmlFor={inputId}
									className="block text-xs font-semibold tracking-wide text-[#5A615D] uppercase">
									{t("slot", { slot })}
									{i === 0
										? ` · ${t("top")}`
										: parent
											? ` · ${t("under", { parent })}`
											: ""}
								</label>
								<Input
									id={inputId}
									value={labels[i]}
									disabled={isLoading}
									placeholder={t("placeholder")}
									onChange={(e) =>
										setLabels((prev) => {
											const next = [...prev];
											next[i] = e.target.value;
											return next;
										})
									}
									className="mt-1 border-[#C1C4C2] bg-white focus:border-[#009640] focus:ring-1 focus:ring-[#009640]"
								/>
								<p className="mt-1 text-xs text-[#5A615D]">{t("labelHint")}</p>
							</div>
						</div>
					);
				})}

				<p className="text-sm text-[#5A615D]">{t("emptyHint")}</p>
			</section>

			<div className="flex flex-wrap items-center justify-end gap-3">
				{onShowList && (
					<Button
						variant="outline"
						onClick={onShowList}>
						{t("showList")}
					</Button>
				)}
				<Button
					variant="greenSolid"
					disabled={!isDirty || isSaving || isLoading}
					onClick={handleSave}>
					{isSaving ? t("saving") : t("save")}
				</Button>
			</div>
		</div>
	);
}
