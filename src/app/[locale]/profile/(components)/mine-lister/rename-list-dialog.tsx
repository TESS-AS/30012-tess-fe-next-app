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
import { useUpdateList } from "@/hooks/useLists";
import type { ListSummary } from "@/types/lists.types";
import { useTranslations } from "next-intl";

interface RenameListDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	list: ListSummary | null;
}

export function RenameListDialog({
	open,
	onOpenChange,
	list,
}: RenameListDialogProps) {
	const t = useTranslations("MineLister.rename");
	const [name, setName] = useState("");
	const [description, setDescription] = useState("");
	const updateMutation = useUpdateList();

	useEffect(() => {
		if (open && list) {
			setName(list.listName);
			setDescription(list.description ?? "");
		}
	}, [open, list]);

	if (!list) return null;

	const canSubmit =
		name.trim().length > 0 &&
		!updateMutation.isPending &&
		(name.trim() !== list.listName ||
			(description.trim() || "") !== (list.description ?? ""));

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		if (!canSubmit) return;
		await updateMutation.mutateAsync({
			listId: list.listId,
			input: {
				listName: name.trim(),
				description: description.trim() || "",
			},
		});
		onOpenChange(false);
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
							htmlFor="rename-list-name"
							className="text-sm font-medium text-[#0F1912]">
							{t("nameLabel")}
						</Label>
						<Input
							id="rename-list-name"
							autoFocus
							required
							value={name}
							onChange={(e) => setName(e.target.value)}
						/>
					</div>

					<div className="space-y-1.5">
						<Label
							htmlFor="rename-list-description"
							className="text-sm font-medium text-[#0F1912]">
							{t("descriptionLabel")}
						</Label>
						<Input
							id="rename-list-description"
							value={description}
							onChange={(e) => setDescription(e.target.value)}
						/>
					</div>

					<div className="flex justify-end gap-3 pt-2">
						<Button
							type="button"
							variant="outline"
							onClick={() => onOpenChange(false)}
							disabled={updateMutation.isPending}>
							{t("cancel")}
						</Button>
						<Button
							type="submit"
							variant="greenSolid"
							disabled={!canSubmit}>
							{updateMutation.isPending ? t("saving") : t("save")}
						</Button>
					</div>
				</form>
			</DialogContent>
		</Dialog>
	);
}
