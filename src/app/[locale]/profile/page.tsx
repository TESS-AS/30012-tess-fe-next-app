"use client";

import { useEffect, useRef, useState } from "react";

import OrdersTab from "@/app/[locale]/profile/(components)/tabs/OrdersTab/OrdersTab";
import PersonalInfoTab from "@/app/[locale]/profile/(components)/tabs/PersonalInfoTab";
import UserAddressesTab from "@/app/[locale]/profile/(components)/tabs/UserAdresses/UserAddressesTab";
import UsersBrukere from "@/app/[locale]/profile/(components)/users-brukere";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { SupportDialog } from "@/components/ui/dialogs/support-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { SHOW_ONLY_HOSE_MANAGEMENT_CUSTOMER_NUMBER } from "@/constants/checkout";
import { USER_ROLES } from "@/constants/userRoles";
import { useGetHoseSystems } from "@/hooks/useGetHoseSystems";
import { useGetProfileData } from "@/hooks/useGetProfileData";
import { profileKeys } from "@/hooks/useGetProfileData";
import { useRouter } from "@/i18n/navigation";
import { useAppContext } from "@/lib/appContext";
import { canSeeUsersTab } from "@/lib/user";
import { cn } from "@/lib/utils";
import axiosClient from "@/services/axiosClient";
import type { SidebarNavItem } from "@/types/sidebar.types";
import { useQueryClient } from "@tanstack/react-query";
import {
	ShoppingCart,
	Folder,
	User,
	Settings,
	LogOut,
	List,
	BookOpen,
	Sparkles,
	type LucideProps,
} from "lucide-react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";

import { InnstillingerTab } from "./(components)/innstillinger-tab";
import { SidebarNav } from "./(components)/sidebar-nav";

// Local-only wrapper for the KSU sidebar entry. Lucide's BookOpen renders
// thinner than the sibling custom SVG icons at the shared 18px slot. We
// visually enlarge it with `scale` so it reads at a weight consistent with
// the other icons, while keeping the icon's LAYOUT box at 18px — otherwise
// a 25px icon would push the item's label to the right and break the
// vertical alignment of the sidebar's text column.
const KsuNavIcon = (props: LucideProps) => (
	<BookOpen
		{...props}
		strokeWidth={1.75}
		className={`scale-[1.4] ${props.className ?? ""}`.trim()}
	/>
);

// Lazy load tab content to reduce profile page First Load JS (each tab in its own chunk)
const AvvikendeOrdre = dynamic(
	() =>
		import("./(components)/avvikende-ordre").then((m) => ({
			default: m.AvvikendeOrdre,
		})),
	{ ssr: false },
);
const AvvikendeOrdreDetail = dynamic(
	() =>
		import("./(components)/avvikende-ordre-detail").then((m) => ({
			default: m.AvvikendeOrdreDetail,
		})),
	{ ssr: false },
);
const Dimensions = dynamic(() => import("./(components)/dimensions"), {
	ssr: false,
});
// Prosjektmodul: Dimensjoner › Oppsett (names of Dimensjon 1–3 shown in checkout).
const DimensionSetup = dynamic(
	() => import("./(components)/dimensions/dimensionSetup"),
	{ ssr: false },
);
// Dynamic-import the agent tab so the ~300 KB vega bundle only loads when an
// admin actually opens it. Also keeps it out of SSR where vega has a hard
// dependency on browser APIs.
const AiAgent = dynamic(
	() => import("./(components)/ai-agent").then((m) => m.AiAgent),
	{ ssr: false },
);
const HoseDetailsPage = dynamic(
	() => import("./(components)/hose-details-page"),
	{ ssr: false },
);
const HoseInspections = dynamic(
	() => import("./(components)/hose-inspections"),
	{ ssr: false },
);
const HoseOverview = dynamic(
	() =>
		import("./(components)/hose-overview").then((m) => ({
			default: m.default,
		})),
	{ ssr: false },
);
const HoseReplacement = dynamic(
	() =>
		import("./(components)/hose-replacement").then((m) => ({
			default: m.default,
		})),
	{ ssr: false },
);
const HoseRequests = dynamic(
	() =>
		import("./(components)/hose-requests").then((m) => ({
			default: m.default,
		})),
	{ ssr: false },
);
const HoseRiskClass = dynamic(
	() =>
		import("./(components)/hose-risk-class").then((m) => ({
			default: m.default,
		})),
	{ ssr: false },
);
const HosesAndEquipments = dynamic(
	() =>
		import("./(components)/hoses-and-equipments").then((m) => ({
			default: m.HosesAndEquipments,
		})),
	{ ssr: false },
);
const AllHosesPage = dynamic(
	() =>
		import("./(components)/all-hoses/all-hoses-page").then((m) => ({
			default: m.AllHosesPage,
		})),
	{ ssr: false },
);
const MineBestillinger = dynamic(
	() =>
		import("./(components)/mine-bestillinger").then((m) => ({
			default: m.MineBestillinger,
		})),
	{ ssr: false },
);
const MineLister = dynamic(
	() =>
		import("./(components)/mine-lister/mine-lister").then((m) => ({
			default: m.MineLister,
		})),
	{ ssr: false },
);
const ThmActiveProjects = dynamic(
	() =>
		import("./(components)/thm-projects/ThmActiveProjects").then((m) => ({
			default: m.ThmActiveProjects,
		})),
	{ ssr: false },
);
const ThmWorkOrderDashboard = dynamic(
	() =>
		import("./(components)/thm-projects/ThmWorkOrderDashboard").then((m) => ({
			default: m.ThmWorkOrderDashboard,
		})),
	{ ssr: false },
);
const ThmWorkOrderList = dynamic(
	() =>
		import("./(components)/thm-projects/ThmWorkOrderList").then((m) => ({
			default: m.ThmWorkOrderList,
		})),
	{ ssr: false },
);
const OrdreDetaljer = dynamic(
	() =>
		import("./(components)/ordre-detaljer").then((m) => ({
			default: m.OrdreDetaljer,
		})),
	{ ssr: false },
);
const OrdreHistorikk = dynamic(
	() =>
		import("./(components)/ordre-historikk").then((m) => ({
			default: m.OrdreHistorikk,
		})),
	{ ssr: false },
);
const Rekvisisjoner = dynamic(
	() =>
		import("./(components)/rekvisisjoner").then((m) => ({
			default: m.Rekvisisjoner,
		})),
	{ ssr: false },
);
const CreateKsuPage = dynamic(
	() =>
		import("./(components)/ksu/CreateKsuPage").then((m) => ({
			default: m.CreateKsuPage,
		})),
	{ ssr: false },
);
const AdministrerKsuPage = dynamic(
	() =>
		import("./(components)/ksu/AdministrerKsuPage").then((m) => ({
			default: m.AdministrerKsuPage,
		})),
	{ ssr: false },
);
const CreatedKsuSuccessPage = dynamic(
	() =>
		import("./(components)/ksu/CreatedKsuSuccessPage").then((m) => ({
			default: m.CreatedKsuSuccessPage,
		})),
	{ ssr: false },
);

export default function ProfilePage() {
	const { setIsAuthOpen } = useAppContext();
	const { data: profile, isLoading: isLoadingProfile } = useGetProfileData();
	const t = useTranslations();
	const searchParams = useSearchParams();
	const router = useRouter();
	const queryClient = useQueryClient();

	const [activeMode, setActiveMode] = useState<
		"hose" | "ehandel" | "tess-edi" | "thm"
	>("ehandel");
	const [activeTab, setActiveTab] = useState(
		profile?.role === USER_ROLES.ADMIN || profile?.role === USER_ROLES.SUPERUSER
			? "rekvisisjoner"
			: "settings",
	);
	const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
	const [supportOpen, setSupportOpen] = useState(false);
	const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
	const [selectedHexagonId, setSelectedHexagonId] = useState<string | null>(
		null,
	);
	const [selectedAvvikendeOrdre, setSelectedAvvikendeOrdre] = useState<{
		orderId: string;
		openConfirmationId: number;
		supplier: string;
		supplierName: string;
	} | null>(null);
	// Populated by ThmWorkOrderList / ThmWorkOrderDashboard once BE returns
	// the s1Name for the current WO. Used as the breadcrumb label instead of
	// the raw tab id so users see "1765 Oseberg C" not "thm-dashboard".
	const [workOrderS1Name, setWorkOrderS1Name] = useState<string | null>(null);

	// Clear the S1-name breadcrumb label whenever the workOrder or tab
	// changes; the child re-populates it via its own data fetch, so we don't
	// want the previous WO's name flashing before the new one lands.
	const currentWorkOrder = searchParams.get("workOrder");
	useEffect(() => {
		setWorkOrderS1Name(null);
	}, [currentWorkOrder, activeTab]);
	const [hasUnsavedSettingsChanges, setHasUnsavedSettingsChanges] =
		useState(false);
	const hasUnsavedSettingsChangesRef = useRef(false);
	hasUnsavedSettingsChangesRef.current = hasUnsavedSettingsChanges;
	const [isUnsavedDialogOpen, setIsUnsavedDialogOpen] = useState(false);
	const [pendingTab, setPendingTab] = useState<string | null>(null);

	const shouldFetchHoseSystems = !!profile && activeMode === "hose";
	const hoseSystems = useGetHoseSystems(shouldFetchHoseSystems);

	useEffect(() => {
		if (!profile) return;
		setIsSidebarCollapsed(
			String(profile.defaultCustomerNumber ?? "") ===
				SHOW_ONLY_HOSE_MANAGEMENT_CUSTOMER_NUMBER,
		);
	}, [profile?.defaultCustomerNumber]);

	const bootstrappedCustomerRef = useRef<string | null>(null);
	useEffect(() => {
		if (!profile) return;
		const customerNumber = String(profile.defaultCustomerNumber ?? "");
		// Only apply the default landing tab when the customer account changes.
		// Re-running on every profile object refresh was sending the user back
		// to Slanger/utstyr after they opened Users, Settings, etc.
		if (bootstrappedCustomerRef.current === customerNumber) return;
		bootstrappedCustomerRef.current = customerNumber;

		const tabParam = searchParams.get("tab");
		if (customerNumber === SHOW_ONLY_HOSE_MANAGEMENT_CUSTOMER_NUMBER) {
			setActiveMode("hose");
			if (!tabParam) {
				setActiveTab("hose-orders");
			}
			return;
		}
		if (!tabParam) {
			setActiveMode("ehandel");
			setActiveTab(
				profile?.role === USER_ROLES.ADMIN ||
					profile?.role === USER_ROLES.SUPERUSER
					? "rekvisisjoner"
					: "settings",
			);
		}
	}, [profile, searchParams]);

	// Read tab from URL query parameters (and guard when leaving settings with unsaved changes)
	useEffect(() => {
		const tabParam = searchParams.get("tab");
		if (!tabParam) return;

		// If we're on settings with unsaved changes and URL says another tab, show modal and keep URL on settings
		if (hasUnsavedSettingsChangesRef.current && tabParam !== "settings") {
			setPendingTab(tabParam);
			setIsUnsavedDialogOpen(true);
			router.replace(`/profile?tab=settings`, { scroll: false });
			return;
		}

		// Hose management tab group -> switch to hose mode
		const hoseTabs = new Set([
			"hose-oversikt",
			"hose-orders",
			"hose-all",
			"hose-inspections",
			"hose-replacement",
			"hose-risk-class",
			"hose-requests",
			"hose-activities",
			"hose-settings",
		]);

		if (hoseTabs.has(tabParam)) {
			setActiveMode("hose");
		}

		// Equinor punchout: no e-handel / order history — stay on hose management.
		const isEquinor =
			profile?.defaultCustomerNumber ===
			SHOW_ONLY_HOSE_MANAGEMENT_CUSTOMER_NUMBER;
		if (
			isEquinor &&
			(tabParam === "ordrehistorikk" ||
				tabParam === "mine-bestillinger" ||
				tabParam === "rekvisisjoner" ||
				tabParam === "mine-lister")
		) {
			setActiveMode("hose");
			setActiveTab("hose-orders");
			router.replace("/profile?tab=hose-orders", { scroll: false });
			return;
		}

		if (tabParam === "ordrehistorikk") {
			setActiveMode("ehandel");
		} else if (tabParam === "settings") {
			setActiveMode("ehandel");
		}
		if (tabParam?.startsWith("thm-")) {
			if (profile?.role === USER_ROLES.ADMIN || profile?.role === USER_ROLES.THM_ADMIN) {
				setActiveMode("thm");
			} else {
				setActiveTab("rekvisisjoner");
				return;
			}
		}

		setActiveTab(tabParam);

		// Cart "Se detaljer" deep-link: /profile?tab=hose-orders&hoseId=2366713
		const hoseIdParam = searchParams.get("hoseId");
		if (
			(tabParam === "hose-orders" || tabParam === "hose-all") &&
			hoseIdParam?.trim()
		) {
			setSelectedHexagonId(hoseIdParam.trim());
		}

		// If navigating to tess-edi, switch to tess-edi mode (admin + employee).
		if (
			tabParam === "tess-edi" &&
			profile?.defaultCustomerNumber !==
				SHOW_ONLY_HOSE_MANAGEMENT_CUSTOMER_NUMBER &&
			(profile?.role === USER_ROLES.ADMIN || profile?.role === USER_ROLES.EMPLOYEE)
		) {
			setActiveMode("tess-edi");
			// Reset selected order when navigating to tess-edi tab
			setSelectedAvvikendeOrdre(null);
		} else if (
			tabParam === "tess-edi" &&
			profile?.role !== USER_ROLES.ADMIN &&
			profile?.role !== USER_ROLES.EMPLOYEE
		) {
			// Redirect non-admin/non-employee users away from tess-edi
			setActiveTab("rekvisisjoner");
		}
	}, [searchParams, profile, router]);

	// Reset selected order when activeTab changes away from tess-edi or when switching to tess-edi
	useEffect(() => {
		if (activeTab !== "tess-edi") {
			setSelectedAvvikendeOrdre(null);
		}
	}, [activeTab]);

	const handleLogout = async () => {
		try {
			await axiosClient.post("/logout");
		} catch (error) {
			console.error("Logout API failed", error);
		}
		queryClient.setQueryData(profileKeys.detail(), null);
		queryClient.invalidateQueries({ queryKey: profileKeys.all });
		queryClient.removeQueries({ queryKey: profileKeys.all });
		router.push("/");
	};

	const handleModeChange = (mode: "hose" | "ehandel" | "tess-edi" | "thm") => {
		// Only allow tess-edi mode for admins and employees.
		if (
			mode === "tess-edi" &&
			profile?.role !== USER_ROLES.ADMIN &&
			profile?.role !== USER_ROLES.EMPLOYEE
		) {
			return;
		}
		// Only allow thm mode for admin / thmAdmin
		if (
			mode === "thm" &&
			profile?.role !== USER_ROLES.ADMIN &&
			profile?.role !== USER_ROLES.THM_ADMIN
		) {
			return;
		}
		setActiveMode(mode);
		if (mode === "ehandel") {
			// Equinor punchout has no e-handel / order history.
			if (
				profile?.defaultCustomerNumber ===
				SHOW_ONLY_HOSE_MANAGEMENT_CUSTOMER_NUMBER
			) {
				setActiveMode("hose");
				setActiveTab("hose-orders");
				router.replace("/profile?tab=hose-orders", { scroll: false });
				return;
			}
			setActiveTab("rekvisisjoner");
			router.replace("/profile?tab=rekvisisjoner", { scroll: false });
		} else if (mode === "hose") {
			setActiveTab("hose-orders");
			router.replace("/profile?tab=hose-orders", { scroll: false });
		} else if (mode === "tess-edi") {
			setActiveTab("tess-edi");
			router.replace("/profile?tab=tess-edi", { scroll: false });
			// Reset selected order when switching to tess-edi mode
			setSelectedAvvikendeOrdre(null);
		} else if (mode === "thm") {
			setActiveTab("thm-active-projects");
			router.replace("/profile?tab=thm-active-projects", { scroll: false });
		}
	};

	const handleConfirmDiscardChanges = () => {
		setIsUnsavedDialogOpen(false);
		setHasUnsavedSettingsChanges(false);
		if (!pendingTab) return;
		const tab = pendingTab;
		setPendingTab(null);

		if (tab === "support") {
			setSupportOpen(true);
			return;
		}

		if (tab === "logout") {
			handleLogout();
			return;
		}

		if (
			tab === "tess-edi" &&
			profile?.role !== USER_ROLES.ADMIN &&
			profile?.role !== USER_ROLES.EMPLOYEE
		) {
			return;
		}

		setActiveTab(tab);
		router.replace(`/profile?tab=${tab}`, { scroll: false });
		if (tab === "tess-edi") {
			setSelectedAvvikendeOrdre(null);
		}
	};

	const handleCancelDiscardChanges = () => {
		setIsUnsavedDialogOpen(false);
		setPendingTab(null);
	};

	if (isLoadingProfile) {
		return (
			<main className="my-6 min-h-screen">
				<Skeleton className="mb-4 h-6 w-64" />

				<div className="mx-auto flex gap-6 pt-4">
					<div className="h-full w-[260px] space-y-4">
						<Skeleton className="h-24 w-full rounded-lg" />
						<Skeleton className="h-[600px] w-full rounded-lg" />
					</div>

					<div className="w-[calc(100%-260px)] space-y-4">
						<Skeleton className="h-16 w-full rounded-lg" />
						<Skeleton className="h-[200px] w-full rounded-lg" />
						<Skeleton className="h-[400px] w-full rounded-lg" />
					</div>
				</div>
			</main>
		);
	}

	if (!profile) {
		return (
			<div className="flex flex-col items-center justify-center gap-4 py-12">
				<h1 className="text-2xl font-semibold">{t("Login.title")}</h1>
				<Button onClick={() => setIsAuthOpen(true)}>
					{t("Login.loginToViewCart")}
				</Button>
			</div>
		);
	}

	const getBreadcrumbItems = () => {
		const items = [];

		const tabLabels: Record<string, string> = {
			// E-handel tabs
			"mine-bestillinger": t("ProfilePage.tabs.myOrders"),
			rekvisisjoner: t("ProfilePage.tabs.requisitions"),
			"mine-lister": t("MineLister.title"),
			ordrehistorikk: t("ProfilePage.tabs.orderHistory"),
			dimensions: t("ProfilePage.tabs.dimensions"),
			"dimensions-setup": t("ProfilePage.tabs.dimensionsSetup"),
			usage: t("ProfilePage.tabs.usage"),
			users: t("ProfilePage.tabs.users"),
			catalog: t("ProfilePage.tabs.catalog"),
			settings: t("ProfilePage.tabs.settings"),
			// TESS EDI tabs
			"tess-edi": "TESS EDI",
			// Hose tabs
			"hose-oversikt": t("ProfilePage.tabs.overview"),
			"hose-orders": t("ProfilePage.tabs.hosesEquipment"),
			"hose-all": t("ProfilePage.tabs.allHoses"),
			"hose-inspections": t("ProfilePage.tabs.inspections"),
			"hose-replacement": t("ProfilePage.tabs.hoseReplacement"),
			"hose-risk-class": t("ProfilePage.tabs.riskClass"),
			"hose-requests": t("ProfilePage.tabs.requests"),
			"hose-activities": t("ProfilePage.tabs.recentActivities"),
			"hose-settings": t("ProfilePage.tabs.settings"),
			// THM Projects (MSL) tabs
			"thm-active-projects": "Active Projects",
			// KSU (Kundespesifikke utvalg) tabs
			"ksu-create": t("Kundekatalog.createNew"),
			"ksu-admin": t("Kundekatalog.adminTitle"),
		};

		const isThmTab = activeTab?.startsWith("thm-");
		const modeLabel = isThmTab
			? "THM Projects (MSL)"
			: activeMode === "hose"
				? t("BreadCrumbs.hoseManagement")
				: activeMode === "tess-edi"
					? "TESS EDI"
					: profile.defaultCustomerNumber ===
						  SHOW_ONLY_HOSE_MANAGEMENT_CUSTOMER_NUMBER
						? t("SidebarNav.myPage")
						: t("BreadCrumbs.ehandel");
		const defaultTab = isThmTab
			? "thm-active-projects"
			: activeMode === "hose"
				? "hose-orders"
				: activeMode === "tess-edi"
					? "tess-edi"
					: "mine-bestillinger";

		items.push({
			href: "/profile",
			label: modeLabel,
			onClick: (e: React.MouseEvent) => {
				e.preventDefault();
				setActiveTab(defaultTab);
				setSelectedHexagonId(null);
				setSelectedOrderId(null);
			},
		});

		if (activeTab) {
			const isThmWorkOrderTab =
				activeTab === "thm-dashboard" || activeTab === "thm-list";
			const tabLabel = isThmWorkOrderTab
				? (workOrderS1Name ?? currentWorkOrder ?? "Work order")
				: (tabLabels[activeTab] || activeTab);
			items.push({
				href: `/profile?tab=${activeTab}`,
				label: tabLabel,
				onClick: (e: React.MouseEvent) => {
					e.preventDefault();
					setActiveTab(activeTab);
					setSelectedHexagonId(null);
					setSelectedOrderId(null);
				},
			});
		}

		if (
			selectedHexagonId &&
			(activeTab === "hose-orders" || activeTab === "hose-all")
		) {
			items.push({
				href: "#",
				label: selectedHexagonId,
			} as any);
		}

		if (selectedOrderId && activeTab === "mine-bestillinger") {
			items.push({
				href: "#",
				label: selectedOrderId,
			} as any);
		}

		return items;
	};

	const commonBottomItems: SidebarNavItem[] = [
		{
			href: "settings",
			label: t("ProfilePage.sidebar.settings"),
			icon: Settings,
		},
		{
			href: "support",
			label: t("ProfilePage.sidebar.help"),
			icon: "/icons/profile/navbar/support.svg",
		},
		{
			href: "logout",
			label: t("ProfilePage.sidebar.logout"),
			icon: LogOut,
			variant: "logout",
		},
	];

	// MSL (THM) tabs host tables that can run to 150+ columns. In this mode
	// the whole page shell lifts its centred-container cap so the sidebar
	// sits flush-left and the content panel claims every available pixel —
	// see .container:has(main.msl-wide) in globals.css.
	const isMslWide = !!activeTab?.startsWith("thm-");

	return (
		<main className={cn("my-6 min-h-screen", isMslWide && "msl-wide")}>
			<Breadcrumb
				items={getBreadcrumbItems()}
				showHome
			/>
			<div
				className={cn(
					"flex gap-3 pt-4",
					isMslWide ? "w-full" : "mx-auto",
				)}>
				<Tabs
					value={activeTab}
					className="flex w-full gap-3">
					<div className="h-full">
						<SidebarNav
							activeMode={activeMode}
							activeTab={activeTab}
							onModeChange={handleModeChange}
							onTabChange={(tab) => {
								if (
									activeTab === "settings" &&
									tab !== "settings" &&
									hasUnsavedSettingsChanges
								) {
									setPendingTab(tab);
									setIsUnsavedDialogOpen(true);
									return;
								}

								if (tab === "support") {
									setSupportOpen(true);
									return;
								}
								if (tab === "logout") {
									handleLogout();
									return;
								}
								// Only allow tess-edi tab for admins and employees.
								if (
									tab === "tess-edi" &&
									profile?.role !== USER_ROLES.ADMIN &&
									profile?.role !== USER_ROLES.EMPLOYEE
								) {
									return;
								}
								setActiveTab(tab);
								router.replace(`/profile?tab=${tab}`, { scroll: false });
								// Reset selected order when switching tabs
								if (tab === "tess-edi") {
									setSelectedAvvikendeOrdre(null);
								}
							}}
							onCollapse={setIsSidebarCollapsed}
							profile={profile}
							items={
								activeMode === "ehandel"
									? [
											{
												href: "#",
												label: t("ProfilePage.sidebar.orders"),
												icon: ShoppingCart,
												subitems: [
													{
														href: "mine-bestillinger",
														label: t("ProfilePage.sidebar.myOrders"),
													},
													...(profile.role === USER_ROLES.ADMIN ||
													profile.role === USER_ROLES.SUPERUSER
														? [
																{
																	href: "rekvisisjoner",
																	label: t("ProfilePage.sidebar.requisitions"),
																},
															]
														: []),
													{
														href: "ordrehistorikk",
														label: t("ProfilePage.sidebar.orderHistory"),
													},
												],
											},
											// PBI 4633 — Mine lister sits as a top-level item
											// under E-handel, between the Ordre group and
											// users/dimensions, per Mathias's "between Ordre
											// and Brukere" note.
											{
												href: "mine-lister",
												label: t("MineLister.title"),
												icon: "/icons/profile/navbar/list.svg",
											},
											// {
											// 	href: "dimensions",
											// 	label: t("ProfilePage.sidebar.dimensions"),
											// 	icon: "/icons/profile/navbar/folder-outline.svg",
											// },
											// {
											// 	href: "usage",
											// 	label: t("ProfilePage.sidebar.usage"),
											// 	icon: "/icons/profile/navbar/lock-time-outline.svg",
											// },
											...(canSeeUsersTab(profile)
												? [
														// Prosjektmodul: same spot as the earlier commented-out
														// "dimensions" entry, with sub-items like KSU.
														{
															href: "#dimensions",
															label: t("ProfilePage.sidebar.dimensions"),
															icon: "/icons/profile/navbar/folder-outline.svg",
															subitems: [
																{
																	href: "dimensions",
																	label: t(
																		"ProfilePage.sidebar.dimensionsManage",
																	),
																},
																{
																	href: "dimensions-setup",
																	label: t(
																		"ProfilePage.sidebar.dimensionsSetup",
																	),
																},
															],
														},
														{
															href: "users",
															label: t("ProfilePage.sidebar.users"),
															icon: "/icons/profile/navbar/user-settings-outline.svg",
														},
														{
															href: "#ksu",
															label: t("Kundekatalog.menu"),
															icon: KsuNavIcon,
															subitems: [
																{
																	href: "ksu-create",
																	label: t("Kundekatalog.createNew"),
																},
																{
																	href: "ksu-admin",
																	label: t("Kundekatalog.adminTitle"),
																},
															],
														},
													]
												: []),
											...(profile?.role === USER_ROLES.ADMIN
												? [
														{
															href: "ai-agent",
															label: "AI-assistent",
															icon: Sparkles,
														},
													]
												: []),
											...commonBottomItems,
										]
									: activeMode === "tess-edi"
										? [
												{
													href: "tess-edi",
													label: "Avvikende ordre",
													icon: List,
												},
												...commonBottomItems,
											]
										: activeMode === "thm"
											? [
													{
														href: "thm-active-projects",
														label: "Active Projects",
														icon: List,
													},
													...commonBottomItems,
												]
											: [
													{
														href: "hose-oversikt",
														label: t("ProfilePage.sidebar.overview"),
														icon: "/icons/profile/navbar/overview.svg",
													},
													{
														href: "hose-orders",
														label: t("ProfilePage.sidebar.hosesEquipment"),
														icon: "/icons/profile/navbar/list.svg",
													},
													{
														href: "hose-all",
														label: t("ProfilePage.sidebar.allHoses"),
														icon: "/icons/profile/navbar/list.svg",
													},
													// {
													// 	href: "hose-inspections",
													// 	label: t("ProfilePage.sidebar.inspections"),
													// 	icon: "/icons/profile/navbar/inspectioner.svg",
													// },
													// {
													// 	href: "hose-replacement",
													// 	label: t("ProfilePage.sidebar.hoseReplacement"),
													// 	icon: "/icons/profile/navbar/hose-changer.svg",
													// },
													// {
													// 	href: "hose-risk-class",
													// 	label: t("ProfilePage.sidebar.riskClass"),
													// 	icon: "/icons/profile/navbar/risk-classes.svg",
													// },
													// {
													// 	href: "hose-requests",
													// 	label: t("ProfilePage.sidebar.requests"),
													// 	icon: "/icons/profile/navbar/requirments.svg",
													// },
													// {
													// 	href: "hose-activities",
													// 	label: t("ProfilePage.sidebar.recentActivities"),
													// 	icon: "/icons/profile/navbar/activities.svg",
													// },
													// {
													// 	href: "hose-settings",
													// 	label: t("ProfilePage.sidebar.settings"),
													// 	icon: "/icons/profile/navbar/settings.svg",
													// },
													// {
													// 	href: "support",
													// 	label: t("ProfilePage.sidebar.support"),
													// 	icon: "/icons/profile/navbar/support.svg",
													// },
													// {
													// 	href: "logout",
													// 	label: t("ProfilePage.sidebar.logout"),
													// 	icon: LogOut,
													// 	variant: "logout",
													// },
													...commonBottomItems,
												]
							}
						/>
					</div>

					<div
						className={cn(
							"profile-content-panel min-w-0 flex-1",
							isSidebarCollapsed
								? "w-[calc(100%-68px)]"
								: "w-[calc(100%-260px)]",
						)}>
						<TabsContent
							value="personal-info"
							className="mt-0">
							<PersonalInfoTab />
						</TabsContent>

						<TabsContent
							value="mine-bestillinger"
							className="mt-0">
							{selectedOrderId ? (
								<OrdreDetaljer
									orderId={selectedOrderId}
									onBack={() => setSelectedOrderId(null)}
								/>
							) : (
								<MineBestillinger
									customerNumber={profile.defaultCustomerNumber}
								/>
							)}
						</TabsContent>
						<TabsContent
							value="rekvisisjoner"
							className="mt-0">
							<Rekvisisjoner />
						</TabsContent>

						<TabsContent
							value="mine-lister"
							className="mt-0">
							{activeTab === "mine-lister" && (
								<MineLister
									customerNumber={profile.defaultCustomerNumber}
								/>
							)}
						</TabsContent>

						<TabsContent
							value="ordrehistorikk"
							className="mt-0">
							<OrdreHistorikk customerNumber={profile.defaultCustomerNumber} />
						</TabsContent>

						<TabsContent
							value="users"
							className="mt-0">
							<UsersBrukere />
						</TabsContent>

						<TabsContent
							value="ksu-create"
							className="mt-0">
							{activeTab === "ksu-create" &&
								(searchParams.get("created") ? (
									<CreatedKsuSuccessPage
										assortmentNumber={
											searchParams.get("created") as string
										}
									/>
								) : (
									<CreateKsuPage />
								))}
						</TabsContent>

						<TabsContent
							value="ksu-admin"
							className="mt-0">
							{activeTab === "ksu-admin" && <AdministrerKsuPage />}
						</TabsContent>

						{(profile.role === USER_ROLES.ADMIN ||
							profile.role === USER_ROLES.EMPLOYEE) && (
							<TabsContent
								value="tess-edi"
								className="mt-0">
								{selectedAvvikendeOrdre ? (
									<AvvikendeOrdreDetail
										orderId={selectedAvvikendeOrdre.orderId}
										openConfirmationId={selectedAvvikendeOrdre.openConfirmationId}
										supplier={selectedAvvikendeOrdre.supplier}
										supplierName={selectedAvvikendeOrdre.supplierName}
										onBack={() => setSelectedAvvikendeOrdre(null)}
									/>
								) : (
									<AvvikendeOrdre onOrderSelect={setSelectedAvvikendeOrdre} />
								)}
							</TabsContent>
						)}

						<TabsContent
							value="thm-active-projects"
							className="mt-0">
							{activeTab === "thm-active-projects" && <ThmActiveProjects />}
						</TabsContent>

						<TabsContent
							value="thm-dashboard"
							className="mt-0">
							{activeTab === "thm-dashboard" && (
								<ThmWorkOrderDashboard
									workOrderNumber={searchParams.get("workOrder") ?? ""}
									onS1NameResolved={setWorkOrderS1Name}
								/>
							)}
						</TabsContent>

						<TabsContent
							value="thm-list"
							className="mt-0">
							{activeTab === "thm-list" && (
								<ThmWorkOrderList
									workOrderNumber={searchParams.get("workOrder") ?? ""}
									onS1NameResolved={setWorkOrderS1Name}
								/>
							)}
						</TabsContent>

						<TabsContent
							value="settings"
							className="mt-0">
							<InnstillingerTab onDirtyChange={setHasUnsavedSettingsChanges} />
						</TabsContent>

						<TabsContent
							value="addresses"
							className="mt-0">
							<UserAddressesTab />
						</TabsContent>

						<TabsContent
							value="dimensions"
							className="mt-0">
							<Dimensions />
						</TabsContent>

						<TabsContent
							value="dimensions-setup"
							className="mt-0">
							{activeTab === "dimensions-setup" && (
								<DimensionSetup
									onShowList={() => {
										setActiveTab("dimensions");
										router.replace(`/profile?tab=dimensions`, {
											scroll: false,
										});
									}}
								/>
							)}
						</TabsContent>

						<TabsContent
							value="hose-orders"
							className="mt-0">
							{activeTab === "hose-orders" &&
								(selectedHexagonId ? (
									<HoseDetailsPage
										hexagonId={selectedHexagonId}
										onBack={() => {
											setSelectedHexagonId(null);
											router.replace("/profile?tab=hose-orders", {
												scroll: false,
											});
										}}
										hoseSystems={hoseSystems}
										onFilterAllHoses={({ s1Code, s2Code }) => {
											const q = new URLSearchParams({ tab: "hose-all" });
											if (s1Code) q.set("s1", s1Code);
											if (s2Code) q.set("s2", s2Code);
											setSelectedHexagonId(null);
											setActiveTab("hose-all");
											router.push(`/profile?${q.toString()}`, { scroll: false });
										}}
										onScrapped={() => {
											setSelectedHexagonId(null);
											setActiveTab("hose-all");
											router.replace("/profile?tab=hose-all", { scroll: false });
										}}
										onInspection={() => {
											setSelectedHexagonId(null);
											setActiveTab("hose-inspections");
											router.push("/profile?tab=hose-inspections", {
												scroll: false,
											});
										}}
									/>
								) : (
									<HosesAndEquipments
										goToHose={(hoseId) => {
											setSelectedHexagonId(hoseId);
											router.replace(
												`/profile?tab=hose-orders&hoseId=${encodeURIComponent(hoseId)}`,
												{ scroll: false },
											);
										}}
										profile={profile}
									/>
								))}
						</TabsContent>

						<TabsContent
							value="hose-all"
							className="mt-0">
							{activeTab === "hose-all" &&
								(selectedHexagonId ? (
									<HoseDetailsPage
										hexagonId={selectedHexagonId}
										onBack={() => {
											setSelectedHexagonId(null);
											router.replace("/profile?tab=hose-all", {
												scroll: false,
											});
										}}
										hoseSystems={hoseSystems}
										onFilterAllHoses={({ s1Code, s2Code }) => {
											const q = new URLSearchParams({ tab: "hose-all" });
											if (s1Code) q.set("s1", s1Code);
											if (s2Code) q.set("s2", s2Code);
											setSelectedHexagonId(null);
											setActiveTab("hose-all");
											router.push(`/profile?${q.toString()}`, { scroll: false });
										}}
										onScrapped={() => {
											setSelectedHexagonId(null);
											setActiveTab("hose-all");
											router.replace("/profile?tab=hose-all", { scroll: false });
										}}
										onInspection={() => {
											setSelectedHexagonId(null);
											setActiveTab("hose-inspections");
											router.push("/profile?tab=hose-inspections", {
												scroll: false,
											});
										}}
									/>
								) : (
									<AllHosesPage
										goToHose={(hoseId) => {
											setSelectedHexagonId(hoseId);
											router.replace(
												`/profile?tab=hose-all&hoseId=${encodeURIComponent(hoseId)}`,
												{ scroll: false },
											);
										}}
										profile={profile}
									/>
								))}
						</TabsContent>

						<TabsContent
							value="hose-inspections"
							className="mt-0">
							{activeTab === "hose-inspections" && <HoseInspections />}
						</TabsContent>

						<TabsContent
							value="orders"
							className="mt-0">
							<OrdersTab />
						</TabsContent>

						<TabsContent
							value="hose-oversikt"
							className="mt-0">
							{activeTab === "hose-oversikt" && (
								<HoseOverview
									hoseSystems={hoseSystems}
									onOpenHoses={({ s1Code, s2Code, filter }) => {
										const q = new URLSearchParams({ tab: "hose-all" });
										if (s1Code) q.set("s1", s1Code);
										if (s2Code) q.set("s2", s2Code);
										if (filter && filter !== "hoses") q.set("filter", filter);
										setActiveTab("hose-all");
										router.push(`/profile?${q.toString()}`, { scroll: false });
									}}
								/>
							)}
						</TabsContent>

						<TabsContent
							value="hose-replacement"
							className="mt-0">
							{activeTab === "hose-replacement" && <HoseReplacement />}
						</TabsContent>

						<TabsContent
							value="hose-risk-class"
							className="mt-0">
							<HoseRiskClass />
						</TabsContent>

						<TabsContent
							value="hose-requests"
							className="mt-0">
							<HoseRequests />
						</TabsContent>

						<TabsContent
							value="wishlist"
							className="mt-0">
							<p className="text-muted-foreground">My wishlist coming soon.</p>
						</TabsContent>

						<TabsContent
							value="password"
							className="mt-0">
							<p className="text-muted-foreground">Change your password.</p>
						</TabsContent>

						<TabsContent
							value="ratings"
							className="mt-0">
							<p className="text-muted-foreground">Your reviews and ratings.</p>
						</TabsContent>

						{/* Admin-only AI assistant tab. Sidebar entry still TODO —
						    for now reach it via `?tab=ai-agent`. Gate here is a
						    second line of defence; sidebar wiring in a follow-up
						    PR will own the admin-only visibility. */}
						{profile?.role === USER_ROLES.ADMIN && (
							<TabsContent
								value="ai-agent"
								className="mt-0">
								<AiAgent />
							</TabsContent>
						)}
					</div>
				</Tabs>
			</div>

			<SupportDialog
				open={supportOpen}
				onOpenChange={setSupportOpen}
				selectedIds={[]}
				onSubmit={async ({ subject, message, file }) => {
					console.log("Support submit", { subject, message, file });
				}}
			/>

			<Dialog
				open={isUnsavedDialogOpen}
				onOpenChange={(open) => {
					if (!open) {
						setIsUnsavedDialogOpen(false);
					}
				}}>
				<DialogContent className="!max-w-sm rounded-xl bg-white p-6 sm:p-7">
					<div className="space-y-3">
						<h2 className="text-xl font-semibold text-[#0F1912]">
							{t("ProfilePage.unsavedChanges.title")}
						</h2>
						<p className="text-sm leading-snug font-bold text-gray-500">
							{t("ProfilePage.unsavedChanges.descriptionLine1")}
							<br />
							{t("ProfilePage.unsavedChanges.descriptionLine2")}
						</p>
						<div className="mt-4 flex justify-start gap-3">
							<Button
								variant="outline"
								onClick={handleCancelDiscardChanges}
								className="border border-[#D1D5D3] bg-white px-5 py-2 text-sm font-medium text-[#0F1912]">
								{t("ProfilePage.unsavedChanges.cancel")}
							</Button>
							<Button
								variant="destructive"
								onClick={handleConfirmDiscardChanges}
								className="bg-[#C81E1E] px-5 py-2 text-sm text-white hover:bg-[#B71C1C]">
								{t("ProfilePage.unsavedChanges.discard")}
							</Button>
						</div>
					</div>
				</DialogContent>
			</Dialog>
		</main>
	);
}
