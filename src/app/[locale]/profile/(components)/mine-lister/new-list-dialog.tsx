"use client";

import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCreateList } from "@/hooks/useLists";
import { useTranslations } from "next-intl";

interface NewListDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	customerNumber: string;
	/** Prefill name from a quick-add flow (e.g. "+ Ny liste" on the product
	 *  popover) — keeps the dialog usable from the product page. */
	initialName?: string;
	/** Fires with the created list's id so callers (product page) can chain
	 *  an "add this item to the new list" call. */
	onCreated?: (listId: number) => void;
}

/** 3182_NewList artboard. Name required, description optional. The PBI's
 *  "Start med handlekurven / tidligere ordre" radio is a BE nice-to-have —
 *  left out until BE ships that path. */
export function NewListDialog({
	open,
	onOpenChange,
	customerNumber,
	initialName = "",
	onCreated,
}: NewListDialogProps) {
	const t = useTranslations("MineLister.newList");
	const [name, setName] = useState(initialName);
	const [description, setDescription] = useState("");
	const createMutation = useCreateList();

	// Reset fields each time the dialog opens so a previous abort doesn't
	// leak back into the next session.
	useEffect(() => {
		if (open) {
			setName(initialName);
			setDescription("");
		}
	}, [open, initialName]);

	const canSubmit = name.trim().length > 0 && !createMutation.isPending;

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		if (!canSubmit) return;
		const created = await createMutation.mutateAsync({
			customerNumber,
			listName: name.trim(),
			description: description.trim() || undefined,
			visibility: "private",
		});
		if (created?.listId != null) {
			onCreated?.(created.listId);
			onOpenChange(false);
		}
	};

	return (
		<Dialog
			open={open}
			onOpenChange={onOpenChange}>
			<DialogContent className="!max-w-md rounded-xl bg-white p-6">
				<DialogHeader>
					<DialogTitle className="text-xl font-semibold text-[#0F1912]">
						{t("title")}
					</DialogTitle>
				</DialogHeader>

				<form
					onSubmit={handleSubmit}
					className="mt-4 space-y-4">
					<div className="space-y-1.5">
						<Label
							htmlFor="new-list-name"
							className="text-sm font-medium text-[#0F1912]">
							{t("nameLabel")}
						</Label>
						<Input
							id="new-list-name"
							autoFocus
							required
							value={name}
							onChange={(e) => setName(e.target.value)}
							placeholder={t("namePlaceholder")}
						/>
					</div>

					<div className="space-y-1.5">
						<Label
							htmlFor="new-list-description"
							className="text-sm font-medium text-[#0F1912]">
							{t("descriptionLabel")}
						</Label>
						<Input
							id="new-list-description"
							value={description}
							onChange={(e) => setDescription(e.target.value)}
							placeholder={t("descriptionPlaceholder")}
						/>
					</div>

					<div className="flex justify-end gap-3 pt-2">
						<Button
							type="button"
							variant="outline"
							onClick={() => onOpenChange(false)}
							disabled={createMutation.isPending}>
							{t("cancel")}
						</Button>
						<Button
							type="submit"
							variant="greenSolid"
							disabled={!canSubmit}>
							{createMutation.isPending ? t("creating") : t("create")}
						</Button>
					</div>
				</form>
			</DialogContent>
		</Dialog>
	);
}
