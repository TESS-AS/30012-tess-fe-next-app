"use client";

import { useMemo } from "react";

import { ThmTermHeader } from "@/components/thm/thm-term";
import { type Column, DataTable } from "@/components/ui/data-table";
import { useRouter } from "@/i18n/navigation";
import { recordVisit } from "@/lib/thm-recently-visited-storage";
import type { ThmWorkOrder } from "@/types/thm-projects.types";
import { ChartNoAxesCombined, List } from "lucide-react";

// DataTable's generic requires `orderId: string` so it can wire row-level
// callbacks. We don't add this to the domain type — we just project it on
// the way in.
type ThmWorkOrderRow = ThmWorkOrder & { orderId: string };

function StatusBadge({ status }: { status: ThmWorkOrder["status"] }) {
	const tone =
		status === "Active"
			? "bg-[#DCF7E0] text-[#1C6D2C]"
			: status === "Completed"
				? "bg-gray-100 text-gray-700"
				: status === "On hold"
					? "bg-yellow-50 text-yellow-800"
					: "bg-red-50 text-red-700";
	return (
		<span
			className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${tone}`}>
			{status || "—"}
		</span>
	);
}

interface ThmProjectsTableProps {
	rows: ThmWorkOrder[];
	loading: boolean;
	emptyMessage?: React.ReactNode;
	onOpenWorkOrder?: (workOrder: ThmWorkOrder, view: "list" | "dashboard") => void;
	currentPage?: number;
	totalPages?: number;
	totalItems?: number;
	itemsPerPage?: number;
	onPageChange?: (page: number) => void;
	sortColumn?: string | null;
	sortDirection?: "asc" | "desc" | null;
	onSort?: (columnKey: string) => void;
	scrollMaxHeight?: number | string;
}

export function ThmProjectsTable({
	rows,
	loading,
	emptyMessage = "Ingen prosjekter funnet.",
	onOpenWorkOrder,
	currentPage,
	totalPages,
	totalItems,
	itemsPerPage,
	onPageChange,
	sortColumn = null,
	sortDirection = null,
	onSort,
	scrollMaxHeight,
}: ThmProjectsTableProps) {
	const router = useRouter();

	const data = useMemo<ThmWorkOrderRow[]>(
		() => rows.map((r) => ({ ...r, orderId: r.workOrderNumber })),
		[rows],
	);

	const handleOpen = (wo: ThmWorkOrder, view: "list" | "dashboard") => {
		recordVisit(wo);
		if (view === "dashboard") {
			router.push(
				`/profile?tab=thm-dashboard&workOrder=${encodeURIComponent(wo.workOrderNumber)}`,
			);
		} else if (view === "list") {
			router.push(
				`/profile?tab=thm-list&workOrder=${encodeURIComponent(wo.workOrderNumber)}`,
			);
		}
		onOpenWorkOrder?.(wo, view);
	};

	const columns: Column<ThmWorkOrderRow>[] = [
		{
			key: "workOrderNumber",
			header: <ThmTermHeader term="workOrderNumber" fallback="Work Order" />,
			cell: (row) => row.workOrderNumber,
			sortable: true,
		},
		{
			key: "listView",
			header: <ThmTermHeader term="listView" fallback="Hose list in WO" />,
			cell: (row) => (
				<button
					type="button"
					onClick={(e) => {
						e.stopPropagation();
						handleOpen(row, "list");
					}}
					aria-label={`Open hose list in WO ${row.workOrderNumber}`}
					className="rounded p-1 text-[#1C6D2C] hover:bg-[#DCF7E0]">
					<List className="h-4 w-4" />
				</button>
			),
		},
		{
			key: "dashboard",
			header: <ThmTermHeader term="dashboard" fallback="Dashboard" />,
			cell: (row) => (
				<button
					type="button"
					onClick={(e) => {
						e.stopPropagation();
						handleOpen(row, "dashboard");
					}}
					aria-label={`Open dashboard for ${row.workOrderNumber}`}
					className="rounded p-1 text-[#1C6D2C] hover:bg-[#DCF7E0]">
					<ChartNoAxesCombined className="h-4 w-4" />
				</button>
			),
		},
		{
			key: "description",
			header: <ThmTermHeader term="description" fallback="Description" />,
			cell: (row) => row.description || "—",
			sortable: true,
		},
		{
			key: "customerNumber",
			header: <ThmTermHeader term="customerNumber" fallback="Customer no." />,
			cell: (row) => row.customerNumber || "—",
			sortable: true,
		},
		{
			key: "customerName",
			header: <ThmTermHeader term="customerName" fallback="Customer" />,
			cell: (row) => row.customerName || "—",
			sortable: true,
		},
		{
			key: "s1PlantVesselUnit",
			header: <ThmTermHeader term="s1PlantVesselUnit" fallback="S1 Plant, Vessel, Unit" />,
			cell: (row) => row.s1PlantVesselUnit || "—",
			sortable: true,
		},
		{
			key: "dateCreated",
			header: <ThmTermHeader term="dateCreated" fallback="Date created" />,
			cell: (row) => row.dateCreated || "—",
			sortable: true,
		},
		{
			key: "numberOfIds",
			header: <ThmTermHeader term="numberOfIds" fallback="No of IDs" />,
			cell: (row) => row.numberOfIds.toLocaleString(),
			sortable: true,
		},
		{
			key: "createdBy",
			header: <ThmTermHeader term="createdBy" fallback="Created by" />,
			cell: (row) => row.createdBy || "—",
		},
		{
			key: "assignedTo",
			header: <ThmTermHeader term="assignedTo" fallback="Assigned to" />,
			cell: (row) => row.assignedTo || "—",
			sortable: true,
		},
		{
			key: "status",
			header: <ThmTermHeader term="status" fallback="Status" />,
			cell: (row) => <StatusBadge status={row.status} />,
			sortable: true,
		},
	];

	const effectiveTotal = totalItems ?? data.length;
	const effectivePerPage = itemsPerPage ?? Math.max(data.length, 1);
	const effectiveCurrentPage = currentPage ?? 1;
	const effectiveTotalPages = totalPages ?? 1;

	return (
		<DataTable<ThmWorkOrderRow>
			data={data}
			columns={columns}
			isLoading={loading}
			emptyMessage={emptyMessage}
			currentPage={effectiveCurrentPage}
			totalPages={effectiveTotalPages}
			totalItems={effectiveTotal}
			itemsPerPage={effectivePerPage}
			onPageChange={onPageChange}
			sortColumn={sortColumn}
			sortDirection={sortDirection}
			onSort={onSort}
			noWrap
			scrollMaxHeight={scrollMaxHeight}
		/>
	);
}
