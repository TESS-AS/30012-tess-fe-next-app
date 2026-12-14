"use client";

import { useCallback } from "react";

import {
	Tooltip,
	TooltipContent,
	TooltipProvider,
	TooltipTrigger,
} from "@/components/ui/tooltip";
import { Info } from "lucide-react";
import { useTranslations } from "next-intl";

// DevOps 2576: column names and help texts for the Equinor customer web
// (THM) live in messages/*.json under "ThmTerms.<key>.label|help", so Signe's
// team can correct them without code changes. Missing label → English
// fallback from the column definition; missing help → no info icon.

export function useThmTermLabel() {
	const t = useTranslations("ThmTerms");
	return useCallback(
		(key: string, fallback: string) =>
			t.has(`${key}.label`) ? t(`${key}.label`) : fallback,
		[t],
	);
}

export function useThmTermHelp() {
	const t = useTranslations("ThmTerms");
	return useCallback(
		(key: string): string | undefined =>
			t.has(`${key}.help`) ? t(`${key}.help`) : undefined,
		[t],
	);
}

interface ThmTermHeaderProps {
	term: string;
	fallback: string;
	className?: string;
}

/** Column title with an info icon that shows the help text on hover/focus. */
export function ThmTermHeader({ term, fallback, className }: ThmTermHeaderProps) {
	const label = useThmTermLabel()(term, fallback);
	const help = useThmTermHelp()(term);
	return (
		<span className={className ?? "inline-flex items-center gap-1"}>
			<span>{label}</span>
			{help && (
				<TooltipProvider>
					<Tooltip>
						<TooltipTrigger asChild>
							<button
								type="button"
								aria-label={`${label}: ${help}`}
								onClick={(e) => e.stopPropagation()}
								className="inline-flex rounded-full text-[#8A8F8C] hover:text-[#0F1912] focus-visible:outline-2 focus-visible:outline-[#009640]">
								<Info className="h-3.5 w-3.5" />
							</button>
						</TooltipTrigger>
						<TooltipContent className="max-w-xs text-sm font-normal">
							{help}
						</TooltipContent>
					</Tooltip>
				</TooltipProvider>
			)}
		</span>
	);
}
