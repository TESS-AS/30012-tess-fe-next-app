"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { EquinorSupportDialog } from "@/components/ui/dialogs/equinor-support-dialog";
import { PrintCertificatesDialog } from "@/components/ui/dialogs/print-certificates-dialog";
import { PrintTagsDialog } from "@/components/ui/dialogs/print-tags-dialog";
import { RFQRequestDialog } from "@/components/ui/dialogs/rfq-request-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import {
	Tooltip,
	TooltipContent,
	TooltipProvider,
	TooltipTrigger,
} from "@/components/ui/tooltip";
import { useGetHoseDetails } from "@/hooks/useGetHoseDetails";
import { useGetHoseHistory } from "@/hooks/useGetHoseHistory";
import { useGetHoseMediaDrawer } from "@/hooks/useGetHoseMediaDrawer";
import type { LocationNode } from "@/hooks/useGetHoseSystems";
import { usePunchoutProfile } from "@/hooks/usePunchoutProfile";
import { useAppContext } from "@/lib/appContext";
import { isDirectPurchaseBlocked } from "@/lib/hose-purchase";
import {
	type HoseDocument,
	type HoseGeneration,
	getHoseDocuments,
	getHoseGenerations,
	updateHoseRecord,
} from "@/services/assets.service";
import { postCartKit } from "@/services/carts.service";
import type { HoseMediaImage } from "@/types/assets.types";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronRight, ShoppingCart } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "react-toastify";

import { HoseImagesGallery } from "./all-hoses/images-gallery";
import {
	type HoseDetailAction,
	HoseDetailsActions,
} from "./hose-details/hose-details-actions";
import { UploadDialog } from "./hose-details/hose-documents";
import { HoseRecord, type RecordFilter } from "./hose-details/hose-record";
import { formatDate, HoseTopCard } from "./hose-details/hose-top-card";
import {
	type FieldValue,
	RECORD_SECTIONS,
	type SectionKey,
	missingBySection,
	readValues,
} from "./hose-details/record-config";
import {
	getStatusReasons,
	type StatusReason,
} from "./hose-details/status-reasons";

interface Props {
	hexagonId: string;
	onBack: () => void;
	hoseSystems: {
		loading: boolean;
		locations: LocationNode[];
		selectedS1Code: string | undefined;
	};
	onFilterAllHoses?: (filter: { s1Code?: string; s2Code?: string }) => void;
	onScrapped?: (posId: string) => void;
	onInspection?: () => void;
}

export default function HoseDetailsPage({
	hexagonId,
	onBack,
	onFilterAllHoses,
	onScrapped,
	onInspection,
}: Props) {
	const t = useTranslations("HoseRecord");
	const tPage = useTranslations("HoseDetailsPage");
	const { data: profile } = usePunchoutProfile();
	const { setIsCartChanging, showCartNotification } = useAppContext();
	const [viewHexagonId, setViewHexagonId] = useState(hexagonId);
	const { hoseHistory } = useGetHoseHistory(viewHexagonId);
	const {
		hoseDetails: rawDetails,
		isLoading,
		refetch,
	} = useGetHoseDetails(viewHexagonId, profile?.defaultCustomerNumber);
	const hoseDetails = rawDetails ?? undefined;
	const { data: media, refetch: refetchMedia } = useGetHoseMediaDrawer(
		viewHexagonId,
		true,
	);

	const docsQuery = useQuery({
		queryKey: ["hose-documents", viewHexagonId],
		queryFn: () => getHoseDocuments(viewHexagonId),
		retry: false,
		enabled: !!viewHexagonId,
	});
	const gensQuery = useQuery({
		queryKey: ["hose-generations", hexagonId],
		queryFn: () => getHoseGenerations(hexagonId),
		retry: false,
		enabled: !!hexagonId,
	});

	const [isEditing, setIsEditing] = useState(false);
	const [filter, setFilter] = useState<RecordFilter>("all");
	const [galleryIndex, setGalleryIndex] = useState<number | null>(null);
	const [upload, setUpload] = useState<HoseDocument["kind"] | null>(null);
	const [supportOpen, setSupportOpen] = useState(false);
	const [rfqOpen, setRfqOpen] = useState(false);
	const [printOpen, setPrintOpen] = useState(false);
	const [printTagsOpen, setPrintTagsOpen] = useState(false);
	const [scrapOpen, setScrapOpen] = useState(false);
	const [isAddingToCart, setIsAddingToCart] = useState(false);
	const [selectedGlobalId, setSelectedGlobalId] = useState("");
	const [saveReceipt, setSaveReceipt] = useState<number | null>(null);
	const [rfqReceipt, setRfqReceipt] = useState<{ id: string; count: number } | null>(
		null,
	);
	const [savedPatch, setSavedPatch] = useState<Record<string, FieldValue>>({});
	const [galleryImages, setGalleryImages] = useState<HoseMediaImage[] | null>(
		null,
	);
	const sectionRefs = useRef<Partial<Record<SectionKey, HTMLElement | null>>>(
		{},
	);
	const scrapCancelRef = useRef<HTMLButtonElement>(null);

	const line = hoseDetails?.hoseLine;
	const posId = line?.hexagonId ?? viewHexagonId;
	const values = useMemo(
		() => ({
			...readValues(hoseDetails, profile?.defaultCompanyName),
			...savedPatch,
		}),
		[hoseDetails, profile?.defaultCompanyName, savedPatch],
	);
	const missingCount = Object.values(missingBySection(values)).reduce(
		(n, m) => n + (m?.length ?? 0),
		0,
	);
	const reasons = getStatusReasons(hoseDetails, missingCount);
	const images =
		galleryImages ?? (media?.categories ?? []).flatMap((c) => c.images);
	const imageCount = galleryImages?.length ?? media?.totalCount ?? images.length;
	const purchaseBlocked = isDirectPurchaseBlocked(line);

	useEffect(() => {
		setViewHexagonId(hexagonId);
		setSelectedGlobalId("");
		setSavedPatch({});
		setGalleryImages(null);
		setIsEditing(false);
	}, [hexagonId]);

	useEffect(() => {
		setGalleryImages(null);
	}, [viewHexagonId]);

	const onGalleryCount = useCallback((_id: string, count: number) => {
		void count;
	}, []);
	const onGalleryImages = useCallback((next: HoseMediaImage[]) => {
		setGalleryImages(next);
	}, []);

	const currentId = line?.assetId ? String(line.assetId) : "";
	const generations: HoseGeneration[] =
		gensQuery.data && gensQuery.data.length
			? gensQuery.data
			: currentId
				? [
						{
							globalId: currentId,
							hexagonId: hexagonId,
							fromDate: "",
							current: true,
						},
					]
				: [];
	const activeGlobalId =
		selectedGlobalId || generations.find((g) => g.current)?.globalId || currentId;
	const viewingPrevious = generations.find(
		(g) => g.globalId === activeGlobalId && !g.current,
	);

	const handleAddToCart = async () => {
		if (purchaseBlocked || !line?.hexagonId || !profile) return;
		setIsAddingToCart(true);
		try {
			await postCartKit([
				{
					hexagonId: parseInt(line.hexagonId),
					quantity: 1,
					warehouseNumber: profile.defaultWarehouseNumber || "",
					companyNumber: profile.defaultCompanyNumber || "",
				},
			]);
			setIsCartChanging(true);
			setTimeout(() => setIsCartChanging(false), 100);
			toast.success(t("addedToCart", { posId }));
			showCartNotification({
				itemName: posId,
				itemNumber: posId,
				quantity: 1,
			});
		} catch {
			toast.error(t("addToCartFailed"));
		} finally {
			setIsAddingToCart(false);
		}
	};

	const handleReason = (r: StatusReason) => {
		if (r.target === "missing") {
			setFilter("missing");
			return;
		}
		sectionRefs.current.maintenance?.scrollIntoView({
			behavior: "smooth",
			block: "start",
		});
	};

	const handleSave = async (changes: Record<string, FieldValue>) => {
		const n = Object.keys(changes).length;
		try {
			await updateHoseRecord(
				posId,
				changes as Record<string, string | number | boolean | null>,
			);
			setSavedPatch((prev) => ({ ...prev, ...changes }));
			setSaveReceipt(n);
			setIsEditing(false);
			refetch?.();
		} catch {
			toast.error(t("saveFailed"));
			throw new Error("save failed");
		}
	};

	const handleExport = () => {
		const rows = RECORD_SECTIONS.flatMap((s) =>
			s.fields.map((f) => [s.label.en, f.label.en, values[f.key] ?? ""]),
		);
		const csv = [["Section", "Field", "Value"], ...rows]
			.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(";"))
			.join("\n");
		const url = URL.createObjectURL(
			new Blob(["\ufeff" + csv], { type: "text/csv" }),
		);
		const a = document.createElement("a");
		a.href = url;
		a.download = `hose-${posId}.csv`;
		a.click();
		URL.revokeObjectURL(url);
	};

	const handleAction = (a: HoseDetailAction) => {
		if (a === "inspection") onInspection?.();
		else if (a === "contactSupport") setSupportOpen(true);
		else if (a === "submitRfq" || a.startsWith("report")) setRfqOpen(true);
		else if (a === "printVisualTags" || a === "printTag") setPrintTagsOpen(true);
		else if (a === "printTessCertificate" || a === "printCustomerCertificate")
			setPrintOpen(true);
		else if (a === "scrap") setScrapOpen(true);
	};

	const confirmScrap = () => {
		sessionStorage.setItem("allHosesScrapReceipt", posId);
		setScrapOpen(false);
		if (onScrapped) onScrapped(posId);
		else onBack();
	};

	if (isLoading) {
		return (
			<div className="space-y-4">
				<Skeleton className="h-5 w-[420px]" />
				<Skeleton className="h-[180px] w-full rounded-md" />
				<Skeleton className="h-[420px] w-full rounded-md" />
			</div>
		);
	}

	const addToCartButton = (
		<TooltipProvider>
			<Tooltip>
				<TooltipTrigger asChild>
					<span tabIndex={purchaseBlocked ? 0 : -1}>
						<Button
							onClick={handleAddToCart}
							disabled={purchaseBlocked || isAddingToCart || !hoseDetails}
							className="bg-[#1C6D2C] text-white hover:bg-[#165A24]">
							<ShoppingCart />
							{isAddingToCart ? tPage("adding") : tPage("addToCart")}
						</Button>
					</span>
				</TooltipTrigger>
				{purchaseBlocked && (
					<TooltipContent>{t("purchaseBlocked")}</TooltipContent>
				)}
			</Tooltip>
		</TooltipProvider>
	);

	return (
		<div className="space-y-4">
			{rfqReceipt ? (
				<div className="flex items-center gap-3 rounded-md border border-[#E8EAE9] bg-white px-4 py-3">
					<span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#009640] text-white">
						<Check className="h-4 w-4" />
					</span>
					<p className="text-sm font-semibold">
						{t("rfqTitle")}
					</p>
					<p className="text-sm text-[#5A615D]">
						{t("rfqBody", { count: rfqReceipt.count })}
					</p>
					<div className="ml-auto flex gap-2">
						<Button
							className="h-9 bg-[#009640] text-white"
							onClick={() => {
								window.location.href = "/profile?tab=hose-requests";
							}}>
							{t("rfqView")}
						</Button>
						<Button
							variant="outline"
							onClick={() => setRfqReceipt(null)}>
							{t("close")}
						</Button>
					</div>
				</div>
			) : null}
			{saveReceipt != null ? (
				<div className="rounded-md border border-[#009640] bg-[#DCF7E0] px-4 py-3 text-sm text-[#005522]">
					<p className="font-semibold">{t("saved", { n: saveReceipt })}</p>
					<p>{t("savedHint")}</p>
				</div>
			) : null}

			<nav
				aria-label="breadcrumb"
				className="flex flex-wrap items-center gap-1 text-sm text-[#5A615D]">
				<span>{t("crumbs.home")}</span>
				<ChevronRight className="h-4 w-4" />
				<span>{t("crumbs.hm")}</span>
				<ChevronRight className="h-4 w-4" />
				<button
					type="button"
					onClick={onBack}
					className="text-[#0B6B34] hover:underline">
					{t("crumbs.allHoses")}
				</button>
				<ChevronRight className="h-4 w-4" />
				<span className="text-[#0F1912]">{line?.itemDescription || posId}</span>
			</nav>

			<HoseTopCard
				details={hoseDetails}
				reasons={reasons}
				images={images}
				imageCount={imageCount}
				generations={generations}
				selectedGlobalId={activeGlobalId}
				onSelectGeneration={(id) => {
					setSelectedGlobalId(id);
					const gen = generations.find((g) => g.globalId === id);
					if (gen?.hexagonId) setViewHexagonId(gen.hexagonId);
					setIsEditing(false);
				}}
				onOpenGallery={(index) => setGalleryIndex(index)}
				onReasonClick={handleReason}
				onFilterAllHoses={(f) => onFilterAllHoses?.(f)}
				onEdit={() => setIsEditing(true)}
				onExport={handleExport}
				isEditing={isEditing}
				editDisabled={!!viewingPrevious}
				addToCartButton={addToCartButton}
				actionsMenu={
					<HoseDetailsActions
						posId={posId}
						onAction={handleAction}
						disabled={{ copy: true }}
					/>
				}
			/>

			{viewingPrevious && (
				<div className="rounded-md border border-[#F59E0B] bg-[#FFFBEB] px-4 py-3 text-sm">
					<p className="font-semibold">{t("generation.bannerTitle")}</p>
					<p>
						{t("generation.bannerText", {
							id: viewingPrevious.globalId,
							date: formatDate(viewingPrevious.fromDate),
						})}{" "}
						<button
							type="button"
							className="text-[#0B6B34] underline"
							onClick={() => {
								setSelectedGlobalId("");
								setViewHexagonId(hexagonId);
							}}>
							{t("generation.back")}
						</button>
					</p>
				</div>
			)}

			<HoseRecord
				details={hoseDetails}
				values={values}
				history={Array.isArray(hoseHistory) ? hoseHistory : []}
				documents={docsQuery.data ?? []}
				isEditing={isEditing}
				filter={filter}
				onFilterChange={setFilter}
				onStartEdit={() => !viewingPrevious && setIsEditing(true)}
				onCancelEdit={() => setIsEditing(false)}
				onSave={handleSave}
				onUpload={setUpload}
				sectionRefs={sectionRefs}
			/>

			{upload && (
				<UploadDialog
					kind={upload}
					hexagonId={posId}
					open={!!upload}
					onOpenChange={(o) => !o && setUpload(null)}
					onUploaded={() => docsQuery.refetch()}
				/>
			)}

			{galleryIndex != null ? (
				<HoseImagesGallery
					hexagonId={viewHexagonId}
					initialIndex={galleryIndex}
					onCount={onGalleryCount}
					onImages={onGalleryImages}
					onClose={() => {
						setGalleryIndex(null);
						void refetchMedia();
					}}
				/>
			) : null}

			{scrapOpen ? (
				<div className="fixed inset-0 z-50 flex items-center justify-center">
					<button
						type="button"
						aria-label={t("cancel")}
						className="absolute inset-0 bg-black/40"
						onClick={() => setScrapOpen(false)}
					/>
					<div
						role="dialog"
						aria-modal="true"
						className="relative w-[440px] max-w-[calc(100%-2rem)] rounded-lg bg-white p-6 shadow-lg">
						<h2 className="text-lg font-semibold">{t("scrapTitle")}</h2>
						<p className="mt-2 text-sm text-[#5A615D]">
							{t("scrapBody", { id: posId })}
						</p>
						<div className="mt-6 flex justify-end gap-2">
							<button
								ref={scrapCancelRef}
								type="button"
								onClick={() => setScrapOpen(false)}
								className="inline-flex h-9 items-center rounded-md border border-[#5A615D] px-4 text-sm text-[#5A615D]">
								{t("cancel")}
							</button>
							<Button
								className="bg-[#C81E1E] text-white hover:bg-[#a81818]"
								onClick={confirmScrap}>
								{t("scrapConfirm")}
							</Button>
						</div>
					</div>
				</div>
			) : null}

			<EquinorSupportDialog
				open={supportOpen}
				onOpenChange={setSupportOpen}
				profile={profile ?? null}
				selectedIds={[posId]}
				initialMessage={t("contactAbout", { posId })}
			/>
			<RFQRequestDialog
				open={rfqOpen}
				onOpenChange={setRfqOpen}
				profile={profile ?? null}
				selectedIds={[posId]}
				onSent={(info) => setRfqReceipt(info)}
			/>
			<PrintTagsDialog
				open={printTagsOpen}
				onOpenChange={setPrintTagsOpen}
				selectedIds={[posId]}
				previewUrl="/images/presentation.png"
			/>
			<PrintCertificatesDialog
				open={printOpen}
				onOpenChange={setPrintOpen}
				selectedIds={[posId]}
				pdfUrl="https://www.orimi.com/pdf-test.pdf"
			/>
		</div>
	);
}
