"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@/components/ui/popover";
import { useGetProfileData } from "@/hooks/useGetProfileData";
import {
	useAddItemsToList,
	useCreateList,
	useDeleteListLine,
	useGetLists,
} from "@/hooks/useLists";
import { Link } from "@/i18n/navigation";
import { getList } from "@/services/lists.service";
import { Bookmark, Loader2, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "react-toastify";

interface AddToListButtonProps {
	itemNumber: string;
	itemName?: string;
	unit: string;
	/** Current quantity chosen on the product page — the check-box "add"
	 *  honours this (PBI: "check = add with the quantity currently chosen"). */
	quantity: number;
	/** Hide entirely for logged-out users; the icon only makes sense when
	 *  we have a customerNumber to scope the list to. */
	className?: string;
}

/** Bookmark icon beside "Legg i kurv" on the product page (PBI 4633 +
 *  3182 design artboards). Outline when the item is in zero of the user's
 *  lists, filled when it's in one or more. Opens a Radix Popover that
 *  mirrors the `3182_VariantIcon` menu: checkbox per list + "+ Ny liste"
 *  inline input. KSU stays separate, per Mathias's note.
 *
 *  Query strategy:
 *    - `useGetLists()`                          → all lists for the sidebar menu.
 *    - `useGetLists(itemNumber)` filter result  → drives the filled-icon state.
 */
export function AddToListButton({
	itemNumber,
	itemName,
	unit,
	quantity,
	className,
}: AddToListButtonProps) {
	const t = useTranslations("MineLister.productMenu");
	const { data: profile } = useGetProfileData();
	const isLoggedIn = !!profile;

	// Containing-filter (filled-icon trigger) is a separate query so the
	// icon updates independently of the dropdown contents.
	const { data: containingLists } = useGetLists(
		isLoggedIn ? itemNumber : undefined,
		isLoggedIn,
	);
	const isSaved = (containingLists ?? []).length > 0;

	const [open, setOpen] = useState(false);

	if (!isLoggedIn) return null;

	return (
		<Popover
			open={open}
			onOpenChange={setOpen}>
			<PopoverTrigger asChild>
				<Button
					type="button"
					variant="outlineGrey"
					size="icon"
					aria-label={t("iconAria")}
					aria-pressed={isSaved}
					className={className}>
					<Bookmark
						className="h-4 w-4"
						strokeWidth={2}
						fill={isSaved ? "#009640" : "none"}
						color={isSaved ? "#009640" : "#0F1912"}
					/>
				</Button>
			</PopoverTrigger>
			<PopoverContent
				align="end"
				sideOffset={10}
				alignOffset={-120}
				className="w-[360px] p-0">
				<AddToListMenu
					itemNumber={itemNumber}
					itemName={itemName}
					unit={unit}
					quantity={quantity}
					containingListIds={new Set(
						(containingLists ?? []).map((l) => l.listId),
					)}
					onClose={() => setOpen(false)}
				/>
			</PopoverContent>
		</Popover>
	);
}

interface AddToListMenuProps {
	itemNumber: string;
	itemName?: string;
	unit: string;
	quantity: number;
	containingListIds: Set<number>;
	onClose: () => void;
}

/** Menu body. Lives in its own component so the "all my lists" fetch is
 *  deferred until the popover opens (the trigger's `containing` fetch is
 *  always-on because it drives the outline/filled state). */
function AddToListMenu({
	itemNumber,
	itemName,
	unit,
	quantity,
	containingListIds,
	onClose,
}: AddToListMenuProps) {
	const t = useTranslations("MineLister.productMenu");
	const { data: profile } = useGetProfileData();
	const customerNumber = String(profile?.defaultCustomerNumber ?? "");

	const { data: allLists, isLoading } = useGetLists(undefined, true);
	const addItems = useAddItemsToList();
	const deleteLine = useDeleteListLine();
	const createList = useCreateList();

	const [newListName, setNewListName] = useState("");
	const [busyListId, setBusyListId] = useState<number | null>(null);

	// A checkbox toggle = add when checked, remove when unchecked. Remove
	// has to find the `listLineNumber` for this item inside the target
	// list — the list-summary doesn't carry it, so we fetch the detail on
	// demand. Fast path when we already have it (user just opened the
	// detail elsewhere) is left for a future iteration.
	const handleToggle = async (listId: number, checked: boolean) => {
		setBusyListId(listId);
		try {
			if (checked) {
				await addItems.mutateAsync({
					listId,
					items: [{ itemNumber, quantity, unit }],
				});
				toast(
					t("addedToast", {
						name:
							allLists?.find((l) => l.listId === listId)?.listName ?? "",
					}),
					{ type: "success" },
				);
			} else {
				const detail = await getList(listId);
				const line = detail?.listLineDetails.find(
					(l) => l.itemNumber === itemNumber,
				);
				if (line) {
					await deleteLine.mutateAsync({
						listId,
						listLineNumber: line.listLineNumber,
					});
				}
			}
		} finally {
			setBusyListId(null);
		}
	};

	const handleCreateAndAdd = async (e: React.FormEvent) => {
		e.preventDefault();
		const name = newListName.trim();
		if (!name || !customerNumber) return;
		const created = await createList.mutateAsync({
			customerNumber,
			listName: name,
			visibility: "private",
		});
		if (created?.listId != null) {
			await addItems.mutateAsync({
				listId: created.listId,
				items: [{ itemNumber, quantity, unit }],
			});
			toast(t("addedToast", { name }), { type: "success" });
			setNewListName("");
		}
	};

	const lists = allLists ?? [];

	return (
		<div className="flex flex-col">
			<div className="px-4 pt-3 pb-2">
				<p className="text-sm font-semibold text-[#0F1912]">{t("title")}</p>
				<p className="text-xs text-[#5A615D]">
					{t("subtitle")}
					{itemName ? ` · ${itemName}` : ""}
				</p>
			</div>

			<div className="max-h-56 overflow-y-auto border-t border-[#E5E7E6]">
				{isLoading ? (
					<div className="flex items-center justify-center gap-2 py-6 text-xs text-[#5A615D]">
						<Loader2 className="h-4 w-4 animate-spin" />
						{t("loading")}
					</div>
				) : lists.length === 0 ? (
					<p className="px-4 py-4 text-xs text-[#5A615D]">
						{t("emptyLists")}
					</p>
				) : (
					lists.map((list) => {
						const checked = containingListIds.has(list.listId);
						const busy = busyListId === list.listId;
						return (
							<label
								key={list.listId}
								className="flex cursor-pointer items-center gap-2 px-4 py-2 hover:bg-[#F0FCF2]">
								<Checkbox
									checked={checked}
									disabled={busy}
									onCheckedChange={(next) =>
										handleToggle(list.listId, next === true)
									}
								/>
								<span className="flex-1 truncate text-sm text-[#0F1912]">
									{list.listName}
								</span>
								{checked && !busy && (
									<span className="text-xs text-[#5A615D] italic">
										{t("alreadyInList")}
									</span>
								)}
								{busy && (
									<Loader2 className="h-3.5 w-3.5 animate-spin text-[#5A615D]" />
								)}
							</label>
						);
					})
				)}
			</div>

			<form
				onSubmit={handleCreateAndAdd}
				className="flex items-center gap-2 border-t border-[#E5E7E6] px-3 py-2">
				<Input
					value={newListName}
					onChange={(e) => setNewListName(e.target.value)}
					placeholder={t("newListPlaceholder")}
					className="h-8 flex-1 text-sm"
				/>
				<Button
					type="submit"
					size="sm"
					variant="greenSolid"
					disabled={
						!newListName.trim() ||
						createList.isPending ||
						addItems.isPending
					}>
					<Plus className="mr-1 h-3 w-3" />
					{t("create")}
				</Button>
			</form>

			<Link
				href="/profile?tab=mine-lister"
				className="border-t border-[#E5E7E6] px-4 py-2 text-xs font-medium text-[#009640] hover:text-[#005522]"
				onClick={onClose}>
				{t("goToLists")} →
			</Link>
		</div>
	);
}
