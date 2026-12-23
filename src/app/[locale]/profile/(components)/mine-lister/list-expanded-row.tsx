"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useDeleteListLine, useGetList, useUpdateListLine } from "@/hooks/useLists";
import { formatNorwegianCurrency } from "@/utils/formatCurrency";
import { Loader2, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";

interface ListExpandedRowProps {
	listId: number;
}

/** Expanded-row content for the Mine lister table. Lazy-fetches
 *  /lists/:id (which carries the lines with live pricing) only when the
 *  row is expanded. Inline qty editor hits PATCH /lists/:id/:lineNo on
 *  blur / Enter; the trash icon fires DELETE /lists/:id/:lineNo. */
export function ListExpandedRow({ listId }: ListExpandedRowProps) {
	const t = useTranslations("MineLister.lines");
	const { data: detail, isLoading } = useGetList(listId);
	const updateLine = useUpdateListLine();
	const deleteLine = useDeleteListLine();

	if (isLoading) {
		return (
			<div className="flex items-center gap-2 py-4 text-sm text-[#5A615D]">
				<Loader2 className="h-4 w-4 animate-spin" />
				{t("loading")}
			</div>
		);
	}

	const lines = detail?.listLineDetails ?? [];
	if (lines.length === 0) {
		return (
			<p className="py-4 text-sm text-[#5A615D]">{t("empty")}</p>
		);
	}

	return (
		<table className="w-full max-w-4xl">
			<thead>
				<tr>
					<th className="w-[18%] pb-3 text-left text-xs font-bold text-[#5A615D]">
						{t("itemNumber")}
					</th>
					<th className="w-[40%] pb-3 text-left text-xs font-bold text-[#5A615D]">
						{t("itemName")}
					</th>
					<th className="w-[18%] pb-3 text-left text-xs font-bold text-[#5A615D]">
						{t("quantity")}
					</th>
					<th className="w-[18%] pb-3 text-left text-xs font-bold text-[#5A615D]">
						{t("price")}
					</th>
					<th className="w-[6%] pb-3" />
				</tr>
			</thead>
			<tbody className="text-sm">
				{lines.map((line) => (
					<ListLineRow
						key={line.listLineNumber}
						listId={listId}
						line={line}
						onQtyChange={(quantity) =>
							updateLine.mutate({
								listId,
								listLineNumber: line.listLineNumber,
								input: { quantity },
							})
						}
						onRemove={() =>
							deleteLine.mutate({
								listId,
								listLineNumber: line.listLineNumber,
							})
						}
						deleting={
							deleteLine.isPending &&
							deleteLine.variables?.listLineNumber === line.listLineNumber
						}
					/>
				))}
			</tbody>
		</table>
	);
}

interface ListLineRowProps {
	listId: number;
	line: import("@/types/lists.types").ListLineDetail;
	onQtyChange: (qty: number) => void;
	onRemove: () => void;
	deleting: boolean;
}

function ListLineRow({ line, onQtyChange, onRemove, deleting }: ListLineRowProps) {
	const t = useTranslations("MineLister.lines");
	const [draftQty, setDraftQty] = useState<string>(String(line.quantity));

	const commit = () => {
		const parsed = Number(draftQty.replace(",", "."));
		if (!Number.isFinite(parsed) || parsed <= 0) {
			setDraftQty(String(line.quantity));
			return;
		}
		if (parsed === line.quantity) return;
		onQtyChange(parsed);
	};

	// `sum` is the line total incl. discount + surcharge per the BE
	// product-page pricing contract; fall back to unitPriceAfterDiscount * qty
	// if it's ever absent.
	const total =
		line.sum ?? (line.unitPriceAfterDiscount ?? 0) * line.quantity;

	return (
		<tr className="border-t border-[#E5E7E6]">
			<td className="py-3 pr-4 text-[#5A615D]">{line.itemNumber}</td>
			<td className="py-3 pr-4 font-medium text-[#0F1912]">{line.itemName}</td>
			<td className="py-3 pr-4">
				<div className="flex items-center gap-2">
					<Input
						type="text"
						inputMode="decimal"
						className="h-8 w-24 text-sm"
						value={draftQty}
						onChange={(e) => setDraftQty(e.target.value)}
						onBlur={commit}
						onKeyDown={(e) => {
							if (e.key === "Enter") {
								e.preventDefault();
								(e.target as HTMLInputElement).blur();
							}
						}}
						aria-label={t("quantity")}
					/>
					<span className="text-xs text-[#5A615D]">{line.unit}</span>
				</div>
			</td>
			<td className="py-3 pr-4 text-[#0F1912]">
				{formatNorwegianCurrency(total ?? 0)}
			</td>
			<td className="py-3 text-right">
				<Button
					variant="ghost"
					size="icon"
					aria-label={t("remove")}
					onClick={onRemove}
					disabled={deleting}>
					{deleting ? (
						<Loader2 className="h-4 w-4 animate-spin" />
					) : (
						<Trash2 className="h-4 w-4 text-[#9B1C1C]" />
					)}
				</Button>
			</td>
		</tr>
	);
}
