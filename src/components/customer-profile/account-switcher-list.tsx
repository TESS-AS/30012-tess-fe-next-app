"use client";

import { useState } from "react";

import type { Customer } from "@/hooks/useGetCustomers";
import { profileKeys } from "@/hooks/useGetProfileData";
import { triggerProfileRefetch } from "@/hooks/usePunchoutProfile";
import { useCategories } from "@/lib/CategoriesProvider";
import axiosClient from "@/services/axiosClient";
import type { ProfileUser } from "@/types/user.types";
import { useQueryClient } from "@tanstack/react-query";
import { Check, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "react-toastify";


interface AccountSwitcherListProps {
	profile: ProfileUser;
	customers: Customer[];
	/** Fired after the switch completes + the server has acknowledged. Used
	 *  by the parent menu to close itself so the toast is visible. */
	onSwitched?: (customer: Customer) => void;
}

/** Inline "Bytt handlekonto" list for regular customers with more than one
 *  account. Renders as a section inside the user-menu dropdown — not a
 *  separate modal. Clicking a row posts to /user/defaultVariables and
 *  surfaces a toast; no Bekreft button, no warehouse field (BE uses the
 *  account's default warehouse for pricing). Per AB#4689.
 *
 *  Callers are expected to hide this entirely when customers.length <= 1. */
export function AccountSwitcherList({
	profile,
	customers,
	onSwitched,
}: AccountSwitcherListProps) {
	const t = useTranslations();
	const queryClient = useQueryClient();
	const { refetch: refetchCategories } = useCategories();

	const [pendingNumber, setPendingNumber] = useState<string | null>(null);

	const handlePick = async (customer: Customer) => {
		if (
			pendingNumber ||
			customer.customerNumber === profile.defaultCustomerNumber
		) {
			return;
		}
		setPendingNumber(customer.customerNumber);
		try {
			await axiosClient.post("/user/defaultVariables", {
				companyNumber: profile.defaultCompanyNumber,
				customerNumber: customer.customerNumber,
				assortmentNumber: profile.defaultAssortmentNumber,
			});

			// Hose Management selections are customer-scoped; clear so a hose
			// picked under the previous account can't land under the new one.
			if (typeof window !== "undefined") {
				window.localStorage.removeItem("selectedHoseRows");
			}

			await Promise.all([
				queryClient.invalidateQueries({
					queryKey: profileKeys.all,
					refetchType: "active",
				}),
				Promise.resolve(triggerProfileRefetch()),
				queryClient.invalidateQueries({
					queryKey: ["productPrice"],
					refetchType: "active",
				}),
				queryClient.invalidateQueries({
					queryKey: ["product"],
					refetchType: "active",
				}),
				queryClient.invalidateQueries({
					queryKey: ["products"],
					refetchType: "active",
				}),
				refetchCategories(),
			]);

			toast.success(
				t("CustomerSwitcher.switched", {
					name: customer.internalName || customer.customerName,
				}),
			);
			onSwitched?.(customer);
		} catch {
			toast.error(t("CustomerSwitcher.switchFailed"));
		} finally {
			setPendingNumber(null);
		}
	};

	return (
		<div className="py-1">
			<p className="px-2 py-1 text-[11px] font-semibold tracking-widest text-[#5A615D] uppercase">
				{t("CustomerSwitcher.title")}
			</p>
			<ul role="list">
				{customers.map((customer) => {
					const isCurrent =
						customer.customerNumber === profile.defaultCustomerNumber;
					const isPending = pendingNumber === customer.customerNumber;
					const displayName =
						customer.internalName || customer.customerName;
					return (
						<li key={customer.customerNumber}>
							<button
								type="button"
								onClick={() => void handlePick(customer)}
								disabled={isCurrent || isPending || !!pendingNumber}
								aria-current={isCurrent ? "true" : undefined}
								className="group flex w-full items-start gap-2 rounded-sm px-2 py-1.5 text-left text-sm text-[#0F1912] transition-colors hover:bg-[#F0FCF2] focus:bg-[#F0FCF2] focus:outline-none disabled:cursor-not-allowed">
								<div className="min-w-0 flex-1">
									<p className="truncate font-medium">{displayName}</p>
									<p className="truncate text-xs text-[#5A615D]">
										{t("CustomerSwitcher.customerNumberLabel", {
											number: customer.customerNumber,
										})}
									</p>
								</div>
								{isPending ? (
									<Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-[#009640]" />
								) : isCurrent ? (
									<Check className="mt-0.5 h-4 w-4 shrink-0 text-[#009640]" />
								) : null}
							</button>
						</li>
					);
				})}
			</ul>
		</div>
	);
}
