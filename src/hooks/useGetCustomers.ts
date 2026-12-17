import axiosClient from "@/services/axiosClient";
import { useQuery } from "@tanstack/react-query";

export interface Customer {
	customerNumber: string;
	customerName: string;
	/** Customer-defined internal name used in the "Bytt handlekonto" list
	 *  (e.g. "Båt 214 «Havørn»"). BE added this on the /customer response
	 *  in commit e10e0fa2 — optional here so older BE deploys / callers
	 *  that still return the two-field shape keep compiling. Falls back
	 *  to customerName in the UI when absent. */
	internalName?: string;
}

export const customerKeys = {
	all: ["customers"] as const,
	list: (companyNumber?: string) =>
		[...customerKeys.all, companyNumber ?? "all"] as const,
};

export function useGetCustomers(shouldFetch: boolean, companyNumber?: string | number) {
	const companyStr = companyNumber != null ? String(companyNumber) : undefined;

	const { data, isLoading, error, refetch } = useQuery({
		queryKey: customerKeys.list(companyStr),
		queryFn: async () => {
			const params = companyStr ? { companyNumber: companyStr } : {};
			const response = await axiosClient.get("/customer", { params });
			return response.data as Customer[];
		},
		enabled: shouldFetch,
	});

	return { customers: data ?? [], isLoading, error, refetch };
}
