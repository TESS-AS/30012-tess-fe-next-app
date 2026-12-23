import {
	addItemsToList,
	addListToCart,
	createList,
	deleteList,
	deleteListLine,
	getList,
	getLists,
	updateList,
	updateListLine,
} from "@/services/lists.service";
import type {
	AddListItemInput,
	CreateListInput,
	UpdateListInput,
	UpdateListLineInput,
} from "@/types/lists.types";
import {
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";

/** Query-key factory. Everything lives under `["lists"]` so a single
 *  invalidate call refreshes the whole feature. */
export const listsKeys = {
	all: ["lists"] as const,
	summary: (itemNumber?: string) =>
		["lists", "summary", itemNumber ?? null] as const,
	detail: (listId: number) => ["lists", "detail", listId] as const,
};

/** GET /lists (optionally filtered by `itemNumber`). Used for both the
 *  Mine lister page and the product-page bookmark menu's filled-icon
 *  state (`containing` = true when the filtered result is non-empty). */
export function useGetLists(itemNumber?: string, enabled = true) {
	return useQuery({
		queryKey: listsKeys.summary(itemNumber),
		queryFn: () => getLists(itemNumber),
		enabled,
		staleTime: 60_000,
	});
}

/** GET /lists/:id — list metadata + lines with pricing. */
export function useGetList(listId: number | null) {
	return useQuery({
		queryKey: listId != null ? listsKeys.detail(listId) : ["lists", "detail", "disabled"],
		queryFn: () => (listId != null ? getList(listId) : Promise.resolve(null)),
		enabled: listId != null,
		staleTime: 30_000,
	});
}

export function useCreateList() {
	const qc = useQueryClient();
	return useMutation({
		mutationFn: (input: CreateListInput) => createList(input),
		onSuccess: () => qc.invalidateQueries({ queryKey: listsKeys.all }),
	});
}

export function useUpdateList() {
	const qc = useQueryClient();
	return useMutation({
		mutationFn: ({ listId, input }: { listId: number; input: UpdateListInput }) =>
			updateList(listId, input),
		onSuccess: (_data, variables) => {
			qc.invalidateQueries({ queryKey: listsKeys.all });
			qc.invalidateQueries({ queryKey: listsKeys.detail(variables.listId) });
		},
	});
}

export function useDeleteList() {
	const qc = useQueryClient();
	return useMutation({
		mutationFn: (listId: number) => deleteList(listId),
		onSuccess: () => qc.invalidateQueries({ queryKey: listsKeys.all }),
	});
}

/** Add one or more items to a list. BE upserts on existing itemNumber. */
export function useAddItemsToList() {
	const qc = useQueryClient();
	return useMutation({
		mutationFn: ({
			listId,
			items,
		}: {
			listId: number;
			items: AddListItemInput[];
		}) => addItemsToList(listId, items),
		onSuccess: (_data, variables) => {
			qc.invalidateQueries({ queryKey: listsKeys.detail(variables.listId) });
			// Containing filter may have flipped — bust the summary cache too.
			qc.invalidateQueries({ queryKey: listsKeys.all });
		},
	});
}

export function useUpdateListLine() {
	const qc = useQueryClient();
	return useMutation({
		mutationFn: ({
			listId,
			listLineNumber,
			input,
		}: {
			listId: number;
			listLineNumber: number;
			input: UpdateListLineInput;
		}) => updateListLine(listId, listLineNumber, input),
		onSuccess: (_data, variables) =>
			qc.invalidateQueries({ queryKey: listsKeys.detail(variables.listId) }),
	});
}

export function useDeleteListLine() {
	const qc = useQueryClient();
	return useMutation({
		mutationFn: ({
			listId,
			listLineNumber,
		}: {
			listId: number;
			listLineNumber: number;
		}) => deleteListLine(listId, listLineNumber),
		onSuccess: (_data, variables) => {
			qc.invalidateQueries({ queryKey: listsKeys.detail(variables.listId) });
			qc.invalidateQueries({ queryKey: listsKeys.all });
		},
	});
}

/** "Legg alle i kurv" — fans out to /cart/addLine per line. The result
 *  shape is what the result dialog renders. */
export function useAddListToCart() {
	const qc = useQueryClient();
	return useMutation({
		mutationFn: ({
			listId,
			companyNumber,
			warehouseNumber,
		}: {
			listId: number;
			companyNumber: string;
			warehouseNumber: string;
		}) => addListToCart(listId, { companyNumber, warehouseNumber }),
		onSuccess: () => qc.invalidateQueries({ queryKey: ["cart"] }),
	});
}
