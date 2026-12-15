"use client";

/**
 * "Opprett KSU med egne kategorier" option body.
 *
 * Produces an EMPTY KSU — no source, no category tree. User creates and
 * organizes categories inside tessix.no after creation.
 */

import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { AssortmentWizardController } from "@/hooks/useAssortmentWizard";
import { useTranslations } from "next-intl";

import { NameAvailabilityHint } from "./NameAvailabilityHint";

interface Props {
	wizard: AssortmentWizardController;
}

export function EgneKategorierBody({ wizard }: Props) {
	const tk = useTranslations("Kundekatalog");
	return (
		<div className="space-y-5 pt-4">
			<p className="text-sm text-[#5A615D]">
				{tk("ownGroupsBody")}
			</p>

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
		</div>
	);
}
