"use client";

import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";

/**
 * AB#4310 3.6 Hose details – Actions. Grouped menu for one hose, headed
 * "Hose <POS ID>", right-aligned; Radix flips it upwards when there is no
 * room below and closes it on Esc / outside click.
 */
export type HoseDetailAction =
	| "inspection"
	| "copy"
	| "printTag"
	| "contactSupport"
	| "submitRfq"
	| "reportReplacement"
	| "reportReplacementWithTest"
	| "reportPressureTest"
	| "printTessCertificate"
	| "printCustomerCertificate"
	| "printVisualTags"
	| "scrap";

const GROUPS: { label: string; items: HoseDetailAction[] }[] = [
	{
		label: "hose",
		items: ["inspection", "copy", "printTag", "contactSupport"],
	},
	{ label: "request", items: ["submitRfq"] },
	{
		label: "report",
		items: [
			"reportReplacement",
			"reportReplacementWithTest",
			"reportPressureTest",
		],
	},
	{
		label: "print",
		items: [
			"printTessCertificate",
			"printCustomerCertificate",
			"printVisualTags",
		],
	},
];

export function HoseDetailsActions({
	posId,
	onAction,
	disabled,
}: {
	posId: string;
	onAction: (action: HoseDetailAction) => void;
	disabled?: Partial<Record<HoseDetailAction, boolean>>;
}) {
	const t = useTranslations("HoseRecord.actions");
	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<Button
					variant="outline"
					className="border-[#C1C4C2] bg-white text-[#0F1912]">
					{t("button")} <ChevronDown />
				</Button>
			</DropdownMenuTrigger>
			<DropdownMenuContent
				align="end"
				collisionPadding={16}
				className="w-[300px]">
				<DropdownMenuLabel className="text-[#0F1912]">
					{t("title", { posId })}
				</DropdownMenuLabel>
				{GROUPS.map((g) => (
					<DropdownMenuGroup key={g.label}>
						<DropdownMenuSeparator />
						<DropdownMenuLabel className="text-xs font-semibold tracking-wide text-[#5A615D] uppercase">
							{t(`groups.${g.label}`)}
						</DropdownMenuLabel>
						{g.items.map((a) => (
							<DropdownMenuItem
								key={a}
								disabled={disabled?.[a]}
								onSelect={() => onAction(a)}>
								{t(`items.${a}`)}
							</DropdownMenuItem>
						))}
					</DropdownMenuGroup>
				))}
				<DropdownMenuSeparator />
				<DropdownMenuItem
					className="text-[#C62828] focus:text-[#C62828]"
					onSelect={() => onAction("scrap")}>
					{t("items.scrap")}
				</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
