"use client";

import { useEffect, useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { Modal, ModalHeader, ModalTitle } from "@/components/ui/modal";
import {
	Select,
	SelectContent,
	SelectGroup,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { useGetCompanies } from "@/hooks/useGetCompanies";
import { useGetCustomers, type Customer } from "@/hooks/useGetCustomers";
import { profileKeys } from "@/hooks/useGetProfileData";
import { triggerProfileRefetch } from "@/hooks/usePunchoutProfile";
import { useCategories } from "@/lib/CategoriesProvider";
import axiosClient from "@/services/axiosClient";
import type { ProfileUser } from "@/types/user.types";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "react-toastify";

interface CustomerNumberSwitcherProps {
	profile: ProfileUser;
	forceOpen?: boolean;
	blockUntilComplete?: boolean;
	hideTrigger?: boolean;
	open?: boolean;
	onOpenChange?: (open: boolean) => void;
}

/** AB#4689 "Bytt handlekonto" dialog for TESS internal users: Selskap →
 *  Kunde (search), no warehouse. Also used as the catch-all onboarding
 *  dialog when the profile is missing required defaults (forceOpen /
 *  blockUntilComplete).
 *
 *  The customer-with-multiple-accounts inline list that replaces this
 *  dialog in the user menu for regular customers lives in
 *  `account-switcher-list.tsx` — see the Header for the branching logic.
 *
 *  Shape of the API call is unchanged (POST /user/defaultVariables); we
 *  just drop the `warehouseNumber` field since BE now derives it from the
 *  account's default warehouse. */
export default function CustomerNumberSwitcher({
	profile,
	forceOpen,
	blockUntilComplete,
	hideTrigger,
	open,
	onOpenChange,
}: CustomerNumberSwitcherProps) {
	const t = useTranslations();
	const queryClient = useQueryClient();
	const { refetch: refetchCategories } = useCategories();

	const [internalOpen, setInternalOpen] = useState(false);
	const isControlled = open !== undefined;
	const isOpen = isControlled ? open : internalOpen;
	const setIsOpen = (next: boolean) => {
		if (isControlled) onOpenChange?.(next);
		else setInternalOpen(next);
	};

	const [selectedCompanyNumber, setSelectedCompanyNumber] = useState("");
	const [customerQuery, setCustomerQuery] = useState("");
	const [selectedCustomerNumber, setSelectedCustomerNumber] = useState("");
	const [isSaving, setIsSaving] = useState(false);

	const missingRequiredDefaults =
		!profile?.defaultCompanyNumber || !profile?.defaultCustomerNumber;
	const shouldBlock = Boolean(blockUntilComplete && missingRequiredDefaults);

	// Open the dialog on first mount if forceOpen / blockUntilComplete
	// kicks in — e.g. new user without a defaultCustomerNumber.
	useEffect(() => {
		if (!forceOpen && !shouldBlock) return;
		setIsOpen(true);
	}, [forceOpen, shouldBlock]);

	// Default the Selskap picker to the user's current company so the
	// Kunde list doesn't start empty.
	useEffect(() => {
		if (!selectedCompanyNumber && profile?.defaultCompanyNumber) {
			setSelectedCompanyNumber(profile.defaultCompanyNumber);
		}
	}, [profile?.defaultCompanyNumber, selectedCompanyNumber]);

	const { companies } = useGetCompanies(true);
	const { customers } = useGetCustomers(
		true,
		selectedCompanyNumber || profile?.defaultCompanyNumber,
	);

	// Changing Selskap clears Kunde (spec: "Changing Selskap clears Kunde").
	useEffect(() => {
		setSelectedCustomerNumber("");
		setCustomerQuery("");
	}, [selectedCompanyNumber]);

	const filteredCustomers = useMemo(() => {
		const q = customerQuery.trim().toLowerCase();
		if (!q) return customers;
		return customers.filter((c) => {
			const name = (c.internalName || c.customerName || "").toLowerCase();
			return (
				name.includes(q) ||
				c.customerNumber.toLowerCase().includes(q)
			);
		});
	}, [customerQuery, customers]);

	const selectedCompanyName = useMemo(() => {
		const match = companies.find(
			(c) => String(c.companyNumber) === selectedCompanyNumber,
		);
		return match?.companyName ?? "";
	}, [companies, selectedCompanyNumber]);

	const handlePickCustomer = (c: Customer) => {
		setSelectedCustomerNumber(c.customerNumber);
		setCustomerQuery(c.internalName || c.customerName);
	};

	const handleSave = async () => {
		if (!selectedCustomerNumber) return;
		setIsSaving(true);
		try {
			await axiosClient.post("/user/defaultVariables", {
				companyNumber:
					selectedCompanyNumber || profile.defaultCompanyNumber,
				customerNumber: selectedCustomerNumber,
				assortmentNumber: profile.defaultAssortmentNumber,
			});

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

			const picked = customers.find(
				(c) => c.customerNumber === selectedCustomerNumber,
			);
			toast.success(
				t("CustomerSwitcher.switched", {
					name:
						picked?.internalName ||
						picked?.customerName ||
						selectedCustomerNumber,
				}),
			);
			setIsOpen(false);
		} catch {
			toast.error(t("CustomerSwitcher.switchFailed"));
		} finally {
			setIsSaving(false);
		}
	};

	return (
		<>
			{!hideTrigger && (
				<button
					type="button"
					onClick={() => setIsOpen(true)}
					className="hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground flex w-full cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm text-gray-700 transition-colors outline-none">
					<span>{t("CustomerSwitcher.title")}</span>
				</button>
			)}

			<Modal
				open={isOpen}
				onOpenChange={setIsOpen}>
				<ModalHeader>
					<ModalTitle>{t("CustomerSwitcher.title")}</ModalTitle>
				</ModalHeader>
				<div className="space-y-5 py-4">
					{/* 1. Selskap */}
					<div className="space-y-2">
						<label
							htmlFor="selskap"
							className="block text-sm font-medium text-[#0F1912]">
							1. {t("CustomerSwitcher.company")}
						</label>
						<Select
							value={selectedCompanyNumber}
							onValueChange={setSelectedCompanyNumber}>
							<SelectTrigger
								id="selskap"
								className="w-full">
								<SelectValue
									placeholder={t("CustomerSwitcher.companyPlaceholder")}
								/>
							</SelectTrigger>
							<SelectContent
								position="popper"
								className="z-[9999]">
								<SelectGroup>
									{companies.map((c) => (
										<SelectItem
											key={c.companyNumber}
											value={String(c.companyNumber)}>
											{c.companyName} ({c.companyNumber})
										</SelectItem>
									))}
								</SelectGroup>
							</SelectContent>
						</Select>
					</div>

					{/* 2. Kunde — search */}
					<div className="space-y-2">
						<label
							htmlFor="kundeSearch"
							className="block text-sm font-medium text-[#0F1912]">
							2. {t("CustomerSwitcher.customer")}
						</label>
						<div className="relative">
							<Search
								className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#5A615D]"
								aria-hidden
							/>
							<input
								id="kundeSearch"
								type="text"
								value={customerQuery}
								onChange={(e) => {
									setCustomerQuery(e.target.value);
									setSelectedCustomerNumber("");
								}}
								placeholder={t("CustomerSwitcher.customerSearchPlaceholder")}
								className="h-10 w-full rounded-md border border-[#C1C4C2] bg-white px-3 pl-9 text-sm text-[#0F1912] focus:border-[#009640] focus:ring-1 focus:ring-[#009640] focus:outline-none"
							/>
						</div>

						{customerQuery && filteredCustomers.length > 0 && (
							<ul
								role="listbox"
								className="max-h-64 overflow-y-auto rounded-md border border-[#E5E7E6] bg-white shadow-sm">
								{filteredCustomers.slice(0, 50).map((c) => {
									const isSelected =
										c.customerNumber === selectedCustomerNumber;
									return (
										<li key={c.customerNumber}>
											<button
												type="button"
												onClick={() => handlePickCustomer(c)}
												aria-selected={isSelected}
												role="option"
												className={`flex w-full items-start justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-[#F0FCF2] ${
													isSelected
														? "bg-[#F0FCF2] font-semibold text-[#005522]"
														: "text-[#0F1912]"
												}`}>
												<span className="min-w-0 truncate">
													{c.internalName || c.customerName}
												</span>
												<span className="shrink-0 text-xs text-[#5A615D]">
													{c.customerNumber}
												</span>
											</button>
										</li>
									);
								})}
							</ul>
						)}

						<p className="text-xs text-[#5A615D]">
							{t("CustomerSwitcher.customerCount", {
								shown: filteredCustomers.length,
								total: customers.length,
								company: selectedCompanyName,
							})}
						</p>
					</div>

					<p className="text-sm text-[#5A615D]">
						{t("CustomerSwitcher.pricesAutoNote")}
					</p>

					<div className="flex justify-end">
						<Button
							variant="greenSolid"
							disabled={!selectedCustomerNumber || isSaving}
							onClick={handleSave}>
							{isSaving && (
								<Loader2 className="mr-2 h-4 w-4 animate-spin" />
							)}
							{t("CustomerSwitcher.title")}
						</Button>
					</div>
				</div>
			</Modal>
		</>
	);
}
