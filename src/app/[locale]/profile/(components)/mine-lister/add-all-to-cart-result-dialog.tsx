"use client";

import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import type { AddListToCartResult } from "@/types/lists.types";
import { useTranslations } from "next-intl";

interface AddAllToCartResultDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	result: AddListToCartResult | null;
}

/** Shown after "Legg alle i kurv". Calls out how many lines landed in
 *  the cart and names any that failed (e.g. item no longer sold, missing
 *  productNumber). PBI acceptance criterion: "addToCart adds all lines
 *  with saved quantities and reports failed lines". */
export function AddAllToCartResultDialog({
	open,
	onOpenChange,
	result,
}: AddAllToCartResultDialogProps) {
	const t = useTranslations("MineLister.addAllResult");

	if (!result) return null;
	const addedCount = result.added.length;
	const failedCount = result.failed.length;

	return (
		<Dialog
			open={open}
			onOpenChange={onOpenChange}>
			<DialogContent className="!max-w-md rounded-xl bg-white p-6">
				<DialogHeader>
					<DialogTitle className="text-xl font-semibold text-[#0F1912]">
						{failedCount === 0
							? t("allAddedTitle")
							: addedCount === 0
								? t("noneAddedTitle")
								: t("partialTitle")}
					</DialogTitle>
				</DialogHeader>

				<div className="mt-3 space-y-3 text-sm text-[#0F1912]">
					<p>
						{t("addedCount", { count: addedCount })}
						{failedCount > 0 && (
							<>
								{" "}
								{t("failedCount", { count: failedCount })}
							</>
						)}
					</p>

					{failedCount > 0 && (
						<div className="rounded-md border border-[#FDE8E8] bg-[#FEF5F5] p-3">
							<p className="mb-1.5 text-xs font-semibold tracking-wide text-[#9B1C1C] uppercase">
								{t("failedHeading")}
							</p>
							<ul className="space-y-1">
								{result.failed.map(({ line, reason }) => (
									<li
										key={line.listLineNumber}
										className="flex items-baseline gap-2 text-sm">
										<span className="font-medium">{line.itemName}</span>
										<span className="text-[#5A615D]">
											({line.itemNumber})
										</span>
										{reason && (
											<span className="ml-auto text-xs text-[#9B1C1C]">
												{reason}
											</span>
										)}
									</li>
								))}
							</ul>
						</div>
					)}
				</div>

				<div className="mt-4 flex justify-end">
					<Button
						variant="greenSolid"
						onClick={() => onOpenChange(false)}>
						{t("close")}
					</Button>
				</div>
			</DialogContent>
		</Dialog>
	);
}
