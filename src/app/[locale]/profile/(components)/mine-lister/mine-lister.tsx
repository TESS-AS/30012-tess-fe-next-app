"use client";

import { useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { useGetProfileData } from "@/hooks/useGetProfileData";
import { useAddListToCart, useGetLists } from "@/hooks/useLists";
import { cn, formatDate } from "@/lib/utils";
import type {
	AddListToCartResult,
	ListSummary,
} from "@/types/lists.types";
import { Loader2, MoreVertical, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "react-toastify";

import { AddAllToCartResultDialog } from "./add-all-to-cart-result-dialog";
import { DeleteListConfirmDialog } from "./delete-list-confirm-dialog";
import { ListExpandedRow } from "./list-expanded-row";
import { NewListDialog } from "./new-list-dialog";
import { RenameListDialog } from "./rename-list-dialog";

/** DataTable's generic requires `orderId: string`. Keep the shim local so
 *  `ListSummary` stays BE-accurate; the table bridging is a UI concern. */
type MineListerRow = ListSummary & { orderId: string };

interface MineListerProps {
	customerNumber: string;
}

const ITEMS_PER_PAGE = 10;

/** PBI 4633 — Mine lister. Reuses the same shell as `mine-bestillinger`:
 *  header + subtitle + search + "+ Ny liste" button on top, DataTable
 *  with sortable expandable rows underneath. Row actions come from the
 *  ⋯ dropdown + the outline "Legg alle i kurv" button. */
export function MineLister({ customerNumber }: MineListerProps) {
	const t = useTranslations("MineLister");
	const { data: profile } = useGetProfileData();
	const { data: lists, isLoading } = useGetLists();
	const addListToCart = useAddListToCart();

	const [searchQuery, setSearchQuery] = useState("");
	const [currentPage, setCurrentPage] = useState(1);

	const [isNewOpen, setIsNewOpen] = useState(false);
	const [renameTarget, setRenameTarget] = useState<ListSummary | null>(null);
	const [deleteTarget, setDeleteTarget] = useState<ListSummary | null>(null);
	const [cartResult, setCartResult] = useState<AddListToCartResult | null>(
		null,
	);
	const [addingListId, setAddingListId] = useState<number | null>(null);

	const filtered = useMemo(() => {
		const q = searchQuery.trim().toLowerCase();
		const all = lists ?? [];
		if (!q) return all;
		return all.filter((l) =>
			`${l.listName} ${l.description ?? ""}`.toLowerCase().includes(q),
		);
	}, [lists, searchQuery]);

	const totalItems = filtered.length;
	const totalPages = Math.max(1, Math.ceil(totalItems / ITEMS_PER_PAGE));
	const pageData = useMemo<MineListerRow[]>(
		() =>
			filtered
				.slice(
					(currentPage - 1) * ITEMS_PER_PAGE,
					currentPage * ITEMS_PER_PAGE,
				)
				.map((list) => ({ ...list, orderId: String(list.listId) })),
		[filtered, currentPage],
	);

	const handleLeggAlleIKurv = async (list: ListSummary) => {
		if (!profile) return;
		// `defaultWarehouseNumber` + `defaultCompanyNumber` are what the cart
		// addLine endpoint expects — same values other add-to-cart flows use.
		const warehouseNumber = String(profile.defaultWarehouseNumber ?? "");
		const companyNumber = String(profile.defaultCompanyNumber ?? "");
		if (!warehouseNumber || !companyNumber) {
			toast(t("addAll.missingContext"), { type: "error" });
			return;
		}
		setAddingListId(list.listId);
		const result = await addListToCart.mutateAsync({
			listId: list.listId,
			companyNumber,
			warehouseNumber,
		});
		setAddingListId(null);
		setCartResult(result);
	};

	const columns = [
		{
			key: "listName",
			header: t("columns.name").toUpperCase(),
			cell: (list: MineListerRow) => (
				<span className="font-medium text-[#0F1912]">{list.listName}</span>
			),
			sortable: true,
		},
		{
			key: "itemCount",
			header: t("columns.items").toUpperCase(),
			cell: (list: MineListerRow) => (
				<span>{list.itemCount ?? "—"}</span>
			),
			sortable: true,
		},
		{
			key: "updatedAt",
			header: t("columns.updatedAt").toUpperCase(),
			cell: (list: MineListerRow) => (
				<span>{formatDate(list.updatedAt)}</span>
			),
			sortable: true,
		},
		{
			key: "createdBy",
			header: t("columns.createdBy").toUpperCase(),
			cell: (list: MineListerRow) => (
				<span>{list.createdBy ?? "—"}</span>
			),
			sortable: true,
		},
		{
			key: "actions",
			header: "",
			cell: (list: MineListerRow) => (
				<div className="flex items-center justify-end gap-2">
					<Button
						variant="outlineGreen"
						size="sm"
						disabled={addingListId === list.listId}
						onClick={(e) => {
							e.stopPropagation();
							handleLeggAlleIKurv(list);
						}}>
						{addingListId === list.listId ? (
							<Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
						) : null}
						{t("actions.addAllToCart")}
					</Button>

					<DropdownMenu>
						<DropdownMenuTrigger asChild>
							<Button
								variant="ghost"
								size="icon"
								aria-label={t("actions.menuAria")}
								onClick={(e) => e.stopPropagation()}>
								<MoreVertical className="h-4 w-4" />
							</Button>
						</DropdownMenuTrigger>
						<DropdownMenuContent align="end">
							<DropdownMenuItem onClick={() => setRenameTarget(list)}>
								{t("actions.rename")}
							</DropdownMenuItem>
							<DropdownMenuItem
								className="text-[#9B1C1C] focus:text-[#9B1C1C]"
								onClick={() => setDeleteTarget(list)}>
								{t("actions.delete")}
							</DropdownMenuItem>
						</DropdownMenuContent>
					</DropdownMenu>
				</div>
			),
			sortable: false,
		},
	];

	return (
		<div className="space-y-6">
			<div className="flex items-baseline justify-between">
				<div className="flex items-center">
					<h1 className="text-2xl font-semibold">{t("title")}</h1>
					<p className="ml-4 text-base text-[#5A615D]">{t("subtitle")}</p>
				</div>
				<Button
					variant="greenSolid"
					onClick={() => setIsNewOpen(true)}>
					{t("newListButton")}
				</Button>
			</div>

			<div className="rounded-lg border border-[#C1C4C2] bg-white">
				<div className="space-y-4 p-4">
					<div className="relative flex w-full max-w-[480px]">
						<Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#5A615D]" />
						<Input
							placeholder={t("searchPlaceholder")}
							value={searchQuery}
							onChange={(e) => {
								setSearchQuery(e.target.value);
								setCurrentPage(1);
							}}
							className={cn(
								"font-sm h-9 flex-1 rounded-md border border-[#8A8F8C] bg-[#F8F9F8] pr-4 pl-10 text-sm text-[#5A615D]",
							)}
						/>
					</div>
				</div>

				{isLoading ? (
					<div className="flex items-center justify-center gap-2 py-12 text-sm text-[#5A615D]">
						<Loader2 className="h-5 w-5 animate-spin" />
						{t("loading")}
					</div>
				) : filtered.length === 0 ? (
					<div className="flex flex-col items-center justify-center gap-3 py-16 text-center text-[#5A615D]">
						<p className="text-sm">
							{searchQuery ? t("noResults") : t("emptyState")}
						</p>
						{!searchQuery && (
							<Button
								variant="greenSolid"
								size="sm"
								onClick={() => setIsNewOpen(true)}>
								{t("newListButton")}
							</Button>
						)}
					</div>
				) : (
					<DataTable
						key={`${searchQuery}-${currentPage}`}
						data={pageData}
						columns={columns}
						currentPage={currentPage}
						totalPages={totalPages}
						totalItems={totalItems}
						itemsPerPage={ITEMS_PER_PAGE}
						onPageChange={(page) => {
							setCurrentPage(page);
							window.scrollTo({ top: 0, behavior: "smooth" });
						}}
						isLoading={false}
						isExpandable
						expandableContent={(list) => (
							<ListExpandedRow listId={list.listId} />
						)}
					/>
				)}
			</div>

			<NewListDialog
				open={isNewOpen}
				onOpenChange={setIsNewOpen}
				customerNumber={customerNumber}
				onCreated={() =>
					toast(t("newList.createdToast"), { type: "success" })
				}
			/>
			<RenameListDialog
				open={renameTarget != null}
				onOpenChange={(open) => !open && setRenameTarget(null)}
				list={renameTarget}
			/>
			<DeleteListConfirmDialog
				open={deleteTarget != null}
				onOpenChange={(open) => !open && setDeleteTarget(null)}
				list={deleteTarget}
			/>
			<AddAllToCartResultDialog
				open={cartResult != null}
				onOpenChange={(open) => !open && setCartResult(null)}
				result={cartResult}
			/>
		</div>
	);
}
