import axiosClient from "@/services/axiosClient";
import { SearchResponse } from "@/types/search.types";
import { useQuery } from "@tanstack/react-query";

interface UseSearchQueryProps {
	query: string;
	enabled?: boolean;
}

export function useSearchQuery({ query, enabled = true }: UseSearchQueryProps) {
	const searchQuery = useQuery({
		queryKey: ["search", query],
		// Passing React Query's signal lets it abort the request for an old
		// prefix as soon as the next keystroke changes the key, so a fast typing
		// burst doesn't keep stale requests in flight ahead of the current one.
		queryFn: async ({ signal }): Promise<SearchResponse> => {
			const response = await axiosClient.get<SearchResponse>(
				`/proxy/search?st=${encodeURIComponent(query)}`,
				{ signal },
			);
			return response.data;
		},
		enabled: enabled && query.length > 0,
		staleTime: 0,
		gcTime: 2 * 60 * 1000,
		refetchOnMount: false,
		refetchOnReconnect: false,
		placeholderData: (previousData) => previousData,
		notifyOnChangeProps: ["data", "error", "isLoading", "isFetching"],
	});

	return {
		data: searchQuery.data,
		isLoading: searchQuery.isLoading && !searchQuery.data,
		isFetching: searchQuery.isFetching,
		error: searchQuery.error,
		isSuccess: searchQuery.isSuccess,
		refetch: searchQuery.refetch,
	};
}
