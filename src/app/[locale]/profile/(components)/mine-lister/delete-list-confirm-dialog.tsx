"use client";

import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { useDeleteList } from "@/hooks/useLists";
import type { ListSummary } from "@/types/lists.types";
import { useTranslations } from "next-intl";

interface DeleteListConfirmDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	list: ListSummary | null;
}

export function DeleteListConfirmDialog({
	open,
	onOpenChange,
	list,
}: DeleteListConfirmDialogProps) {
	const t = useTranslations("MineLister.delete");
	const deleteMutation = useDeleteList();

	if (!list) return null;

	const handleDelete = async () => {
		await deleteMutation.mutateAsync(list.listId);
		onOpenChange(false);
	};

	return (
		<Dialog
			open={open}
			onOpenChange={onOpenChange}>
			<DialogContent className="!max-w-sm rounded-xl bg-white p-6">
				<DialogHeader>
					<DialogTitle className="text-xl font-semibold text-[#0F1912]">
						{t("title")}
					</DialogTitle>
				</DialogHeader>

				<p className="mt-2 text-sm leading-snug text-[#5A615D]">
					{t("confirmLine", { name: list.listName })}
				</p>

				<div className="mt-4 flex justify-end gap-3">
					<Button
						variant="outline"
						onClick={() => onOpenChange(false)}
						disabled={deleteMutation.isPending}>
						{t("cancel")}
					</Button>
					<Button
						variant="destructive"
						onClick={handleDelete}
						disabled={deleteMutation.isPending}>
						{deleteMutation.isPending ? t("deleting") : t("confirm")}
					</Button>
				</div>
			</DialogContent>
		</Dialog>
	);
}
