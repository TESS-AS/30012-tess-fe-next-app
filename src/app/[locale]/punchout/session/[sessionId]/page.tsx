"use client";

import { useEffect, useState } from "react";

import { SHOW_ONLY_HOSE_MANAGEMENT_CUSTOMER_NUMBER } from "@/constants/checkout";
import { profileKeys } from "@/hooks/useGetProfileData";
import {
	clearPunchoutProfile,
	triggerProfileRefetch,
} from "@/hooks/usePunchoutProfile";
import { useCategories } from "@/lib/CategoriesProvider";
import {
	clearPunchoutS1,
	extractS1FromUnknownPayload,
	rememberPunchoutS1,
} from "@/lib/equinor-s1-storage";
import axiosClient from "@/services/axiosClient";
import { useQueryClient } from "@tanstack/react-query";
import { useParams, useRouter } from "next/navigation";

export default function PunchoutSessionPage() {
	const params = useParams();
	const router = useRouter();
	const queryClient = useQueryClient();
	const { refetch: refetchCategories } = useCategories();

	const sessionId = Array.isArray(params.sessionId)
		? params.sessionId[0]
		: params.sessionId;

	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		if (!sessionId) return;

		const authenticatePunchOut = async () => {
			try {
				const response = await axiosClient.post(
					"/login/validatepunchout",
					{},
					{
						headers: {
							Authorization: `Bearer ${sessionId}`,
						},
						withCredentials: true,
					},
				);

				const refreshedToken = response.data?.token;
				if (refreshedToken) {
					axiosClient.defaults.headers.common.Authorization = `Bearer ${refreshedToken}`;
				}

				localStorage.removeItem("hosesAndEquipments_page");
				// New session: drop the plant remembered from the previous one (4697).
				clearPunchoutS1();

				clearPunchoutProfile();
				queryClient.invalidateQueries({
					queryKey: profileKeys.detail(),
				});
				queryClient.removeQueries({
					queryKey: profileKeys.detail(),
				});

				await new Promise((resolve) => setTimeout(resolve, 200));

				const { data: user } = await axiosClient.get("/user");
				const userProfile = Array.isArray(user) ? user[0] : user;

				// PBI 2584: remember S1/Lokasjon from Equinor PlantID (plantNumber).
				// Prefer plantNumber from /user; skip placeholders like "0000".
				if (
					userProfile?.defaultCustomerNumber ===
					SHOW_ONLY_HOSE_MANAGEMENT_CUSTOMER_NUMBER
				) {
					rememberPunchoutS1(userProfile?.plantNumber) ??
						rememberPunchoutS1(extractS1FromUnknownPayload(userProfile)) ??
						rememberPunchoutS1(extractS1FromUnknownPayload(user)) ??
						rememberPunchoutS1(extractS1FromUnknownPayload(response.data));
				}

				triggerProfileRefetch();

				await refetchCategories();

				await new Promise((resolve) => setTimeout(resolve, 500));

				router.refresh();

				await new Promise((resolve) => setTimeout(resolve, 200));

				if (
					userProfile?.defaultCustomerNumber ===
					SHOW_ONLY_HOSE_MANAGEMENT_CUSTOMER_NUMBER
				) {
					router.push("/profile");
				} else {
					router.push("/");
				}
			} catch (err) {
				console.error("PunchOut token validation failed", err);
				setError("Failed to authenticate PunchOut session.");
			}
		};

		authenticatePunchOut();
	}, [sessionId, router, queryClient]);

	return (
		<main className="p-8">
			<h1 className="text-xl font-bold">PunchOut Authentication</h1>
			{error ? (
				<p className="mt-4 text-red-600">{error}</p>
			) : (
				<p className="text-muted-foreground mt-2">Authenticating session...</p>
			)}
		</main>
	);
}
