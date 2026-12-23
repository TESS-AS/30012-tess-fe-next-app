"use client";

import { Button } from "@/components/ui/button";
import { useDeleteListLine, useGetList } from "@/hooks/useLists";
import { formatNorwegianCurrency } from "@/utils/formatCurrency";
import { Loader2, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";

interface ListExpandedRowProps {
	listId: number;
}

/** Expanded-row content for the Mine lister table. Lazy-fetches
 *  /lists/:id (which carries the lines with live pricing) only when the
 *  row is expanded. Qty is display-only here per the design — bulk
 *  qty edits come from the row ⋯ menu's "Endre antall" action (follow-up).
 *  The trash icon fires DELETE /lists/:id/:lineNo. */
export function ListExpandedRow({ listId }: ListExpandedRowProps) {
	const t = useTranslations("MineLister.lines");
	const { data: detail, isLoading } = useGetList(listId);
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
		return <p className="py-4 text-sm text-[#5A615D]">{t("empty")}</p>;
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
				{lines.map((line) => {
					// Per-unit price (discount applied, else gross). Same `kr/{unit}`
					// convention the product page's PriceBox uses.
					const perUnitPrice =
						line.unitPriceAfterDiscount ?? line.basePrice ?? 0;
					const deleting =
						deleteLine.isPending &&
						deleteLine.variables?.listLineNumber === line.listLineNumber;
					const unitRaw = (line.unit ?? "").trim();
					const unit = unitRaw.toUpperCase();
					const unitSuffix = (unitRaw || "stk").toLowerCase();
					return (
						<tr
							key={line.listLineNumber}
							className="border-t border-[#E5E7E6]">
							<td className="py-3 pr-4 text-[#5A615D]">{line.itemNumber}</td>
							<td className="py-3 pr-4 font-medium text-[#0F1912]">
								{line.itemName}
							</td>
							<td className="py-3 pr-4 text-[#0F1912]">
								{unit ? `${line.quantity} ${unit}` : line.quantity}
							</td>
							<td className="py-3 pr-4 text-[#0F1912]">
								{`${formatNorwegianCurrency(perUnitPrice)}/${unitSuffix}`}
							</td>
							<td className="py-3 text-right">
								<Button
									variant="ghost"
									size="icon"
									aria-label={t("remove")}
									onClick={() =>
										deleteLine.mutate({
											listId,
											listLineNumber: line.listLineNumber,
										})
									}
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
				})}
			</tbody>
		</table>
	);
}
