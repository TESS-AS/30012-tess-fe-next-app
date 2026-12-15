"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { AssortmentWizardController } from "@/hooks/useAssortmentWizard";
import { Settings2 } from "lucide-react";
import { useTranslations } from "next-intl";

import { NameAvailabilityHint } from "./NameAvailabilityHint";
import { TilpassKatalogDrawer } from "../sections/TilpassKatalogDrawer";

interface Props {
	wizard: AssortmentWizardController;
}

export function OpprettNyBody({ wizard }: Props) {
	const tk = useTranslations("Kundekatalog");
	const [drawerOpen, setDrawerOpen] = React.useState(false);
	const selectedCount = wizard.formData.selectedCategoryNumbers.size;

	return (
		<div className="space-y-5 pt-4">
			<div className="space-y-1 max-w-md">
				<Input
					value={wizard.formData.name}
					onChange={(e) => wizard.setMeta({ name: e.target.value })}
					placeholder={tk("namePlaceholder")}
					aria-label={tk("nameAria")}
				/>
				<NameAvailabilityHint
					name={wizard.formData.name}
					available={wizard.nameAvailable}
					isChecking={wizard.isCheckingName}
				/>
			</div>

			<div className="space-y-1 max-w-md">
				<label className="text-sm font-medium text-[#0F1912]">
					Beskrivelse (valgfritt)
				</label>
				<Textarea
					value={wizard.formData.description}
					onChange={(e) => wizard.setMeta({ description: e.target.value })}
					placeholder={tk("descriptionPlaceholder")}
					rows={3}
				/>
			</div>

			<div className="space-y-2 max-w-md">
				<h4 className="text-sm font-semibold text-[#0F1912]">
					Tilpass visning av Tessix-katalogen
				</h4>
				<p className="text-xs text-[#5A615D]">
					{tk("newBody")}
				</p>
				<Button
					variant="outlineGreen"
					size="sm"
					onClick={() => setDrawerOpen(true)}
					className="gap-2">
					<Settings2 className="h-4 w-4" />
					{tk("customizeTess")}
					{selectedCount > 0 && (
						<span className="ml-1 rounded-full bg-[#DCF7E0] px-2 py-0.5 text-xs font-medium text-[#1C6D2C]">
							{selectedCount}
						</span>
					)}
				</Button>
			</div>

			<TilpassKatalogDrawer
				open={drawerOpen}
				onOpenChange={setDrawerOpen}
				mode="catalog"
				initialSelected={wizard.formData.selectedCategoryNumbers}
				onConfirm={wizard.setCategoriesBulk}
			/>
		</div>
	);
}
