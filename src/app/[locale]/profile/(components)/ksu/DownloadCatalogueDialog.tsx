"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
	Dialog,
	DialogContent,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { usePunchoutProfile } from "@/hooks/usePunchoutProfile";
import {
	type CatalogPdfJob,
	type CatalogPdfOptions,
	type CatalogPdfRequest,
	downloadCatalogPdf,
	fillCatalogPdfCounts,
	findCachedCatalogPdf,
	getCatalogPdfJob,
	getCatalogPdfOptions,
	startCatalogPdfJob,
} from "@/services/assortment.service";
import { Download, Info } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "react-toastify";

interface Props {
	assortmentNumber: string;
	catalogueName: string;
	customerName?: string | null;
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onJobChange?: (job: CatalogPdfJob | null) => void;
}

export function DownloadCatalogueButton({
	assortmentNumber,
	catalogueName,
	customerName,
}: {
	assortmentNumber: string;
	catalogueName: string;
	customerName?: string | null;
}) {
	const tk = useTranslations("Kundekatalog");
	const [open, setOpen] = React.useState(false);
	const [job, setJob] = React.useState<CatalogPdfJob | null>(null);

	return (
		<div className="flex flex-col items-start gap-1">
			<Button
				variant="outlineGreen"
				size="sm"
				className="gap-2"
				onClick={() => setOpen(true)}>
				<Download className="h-4 w-4" />
				{tk("downloadAsCatalogue")}
			</Button>
			{job?.status === "queued" || job?.status === "running" ? (
				<p className="text-xs text-[#5A615D]">{tk("pdfBuilding")}</p>
			) : null}
			{job?.status === "ready" ? (
				<button
					type="button"
					className="text-xs text-[#009640] underline"
					onClick={() =>
						void downloadCatalogPdf(job, `${catalogueName}.pdf`).catch(() =>
							toast.error(tk("pdfDownloadFailed")),
						)
					}>
					{tk("pdfDownload")}
				</button>
			) : null}
			<DownloadCatalogueDialog
				assortmentNumber={assortmentNumber}
				catalogueName={catalogueName}
				customerName={customerName}
				open={open}
				onOpenChange={setOpen}
				onJobChange={setJob}
			/>
		</div>
	);
}

export function DownloadCatalogueDialog({
	assortmentNumber,
	catalogueName,
	customerName,
	open,
	onOpenChange,
	onJobChange,
}: Props) {
	const tk = useTranslations("Kundekatalog");
	const { data: profile } = usePunchoutProfile();
	const [options, setOptions] = React.useState<CatalogPdfOptions | null>(null);
	const [loading, setLoading] = React.useState(false);
	const [countsLoading, setCountsLoading] = React.useState(false);
	const [selected, setSelected] = React.useState<Set<string>>(new Set());
	const [includePrices, setIncludePrices] = React.useState(true);
	const [includeOffer, setIncludeOffer] = React.useState(true);
	const [offerNumber, setOfferNumber] = React.useState("");
	const [validUntil, setValidUntil] = React.useState("");
	const [contactPerson, setContactPerson] = React.useState("");
	const [job, setJob] = React.useState<CatalogPdfJob | null>(null);
	const [cached, setCached] = React.useState<CatalogPdfJob | null>(null);
	const [starting, setStarting] = React.useState(false);

	const request = React.useMemo<CatalogPdfRequest>(
		() => ({
			categoryNumbers: [...selected],
			includeAgreementPrices: includePrices,
			...(includeOffer
				? {
						offerNumber: offerNumber.trim(),
						validUntil: toIsoDate(validUntil),
						contactPerson: contactPerson.trim(),
					}
				: {}),
		}),
		[
			selected,
			includePrices,
			includeOffer,
			offerNumber,
			validUntil,
			contactPerson,
		],
	);

	const selectedItems = (options?.categories ?? [])
		.filter((c) => selected.has(c.categoryNumber))
		.reduce((n, c) => n + c.itemCount, 0);
	const totalItems = options?.itemCount || selectedItems;
	const limit = options?.itemLimit ?? null;
	const mustChooseCategories =
		limit != null && (options?.itemCount ?? 0) > limit;
	const countsKnown = (options?.categories ?? []).some((c) => c.itemCount > 0);
	const overLimit =
		limit != null &&
		(countsKnown
			? selectedItems > limit
			: mustChooseCategories &&
				selected.size === (options?.categories.length ?? 0));
	const offerReady =
		!includeOffer || (offerNumber.trim().length > 0 && isOfferDate(validUntil));
	const canStart = selected.size > 0 && offerReady && !overLimit;

	React.useEffect(() => {
		if (!open) return;
		let cancelled = false;
		setLoading(true);
		setCountsLoading(true);
		setOptions(null);
		setSelected(new Set());
		setJob(null);
		setCached(null);
		getCatalogPdfOptions(assortmentNumber)
			.then(async (data) => {
				if (cancelled) return;
				setOptions(data);
				const large = data.itemLimit != null && data.itemCount > data.itemLimit;
				setSelected(
					large
						? new Set()
						: new Set(data.categories.map((c) => c.categoryNumber)),
				);
				setLoading(false);
				try {
					const filled = await fillCatalogPdfCounts(assortmentNumber, data);
					if (cancelled) return;
					setOptions(filled);
					const filledLarge =
						filled.itemLimit != null && filled.itemCount > filled.itemLimit;
					setSelected((prev) => {
						if (filledLarge) return new Set();
						const sameCategories =
							filled.categories.length === data.categories.length &&
							filled.categories.every(
								(category, index) =>
									category.categoryNumber ===
									data.categories[index]?.categoryNumber,
							);
						if (sameCategories) return prev;
						return prev.size === 0
							? prev
							: new Set(filled.categories.map((c) => c.categoryNumber));
					});
				} catch {
					/* categories stay usable when counts cannot be loaded */
				}
			})
			.catch(() => {
				if (!cancelled) toast.error(tk("pdfOptionsFailed"));
			})
			.finally(() => {
				if (!cancelled) {
					setLoading(false);
					setCountsLoading(false);
				}
			});
		setContactPerson("");
		return () => {
			cancelled = true;
		};
	}, [open, assortmentNumber, tk]);

	React.useEffect(() => {
		if (!open || selected.size === 0 || job) {
			setCached(null);
			return;
		}
		let cancelled = false;
		const timer = window.setTimeout(() => {
			void findCachedCatalogPdf(assortmentNumber, request).then((hit) => {
				if (!cancelled) setCached(hit);
			});
		}, 250);
		return () => {
			cancelled = true;
			window.clearTimeout(timer);
		};
	}, [open, assortmentNumber, request, selected.size, job]);

	React.useEffect(() => {
		onJobChange?.(job);
	}, [job, onJobChange]);

	React.useEffect(() => {
		if (!job || job.status === "ready" || job.status === "failed" || !job.jobId)
			return;
		const timer = window.setInterval(() => {
			void getCatalogPdfJob(assortmentNumber, job.jobId)
				.then((next) => setJob(next))
				.catch(() => undefined);
		}, 2000);
		return () => window.clearInterval(timer);
	}, [job, assortmentNumber]);

	const toggle = (id: string, checked: boolean) => {
		setSelected((prev) => {
			const next = new Set(prev);
			if (checked) next.add(id);
			else next.delete(id);
			return next;
		});
	};

	const start = async () => {
		setStarting(true);
		try {
			const started = await startCatalogPdfJob(assortmentNumber, request);
			if (!started.jobId && started.status !== "ready") {
				toast.error(tk("pdfStartFailed"));
				return;
			}
			setJob(started);
			setCached(null);
			if (started.status === "failed") toast.error(tk("pdfFailed"));
		} catch {
			toast.error(tk("pdfStartFailed"));
		} finally {
			setStarting(false);
		}
	};

	const download = async (target: CatalogPdfJob) => {
		try {
			await downloadCatalogPdf(target, `${catalogueName}.pdf`);
		} catch {
			toast.error(tk("pdfDownloadFailed"));
		}
	};

	const subtitleCustomer =
		customerName || options?.customerName || profile?.defaultCompanyName || "";
	const building = job?.status === "queued" || job?.status === "running";
	const ready = job?.status === "ready" ? job : cached;

	return (
		<Dialog
			open={open}
			onOpenChange={onOpenChange}>
			<DialogContent className="w-[min(680px,calc(100%-2rem))] max-w-[680px] gap-0 rounded-2xl border-0 p-8 shadow-xl sm:max-w-[680px]">
				<DialogHeader className="gap-1 pr-8">
					<DialogTitle className="text-[22px] leading-7 font-semibold text-[#0F1912]">
						{tk("downloadAsCatalogue")}
					</DialogTitle>
					<p className="text-sm text-[#5A615D]">
						{catalogueName}
						{subtitleCustomer ? ` - ${subtitleCustomer}` : ""}
					</p>
				</DialogHeader>

				<div className="mt-6">
					<p className="text-sm font-semibold text-[#0F1912]">
						{tk("pdfInclude")}
					</p>
					{mustChooseCategories ? (
						<p className="mt-1 text-sm text-[#5A615D]">
							{tk("pdfChooseCategories", { limit: limit ?? 0 })}
						</p>
					) : null}
					<div
						className="mt-3 max-h-[240px] overflow-y-auto"
						aria-busy={loading || countsLoading}>
						{loading ? (
							<div
								className="space-y-1"
								aria-label={tk("loading")}>
								{[0, 1, 2, 3].map((row) => (
									<div
										key={row}
										className="flex items-center gap-3 py-2">
										<Skeleton className="h-[18px] w-[18px] rounded-[4px] bg-[#E8EAE9]" />
										<Skeleton className="h-4 w-[46%] bg-[#E8EAE9]" />
										<Skeleton className="ml-auto h-4 w-16 bg-[#E8EAE9]" />
									</div>
								))}
							</div>
						) : (
							(options?.categories ?? []).map((category) => (
								<label
									key={category.categoryNumber}
									className="flex cursor-pointer items-center gap-3 py-2">
									<Checkbox
										checked={selected.has(category.categoryNumber)}
										onCheckedChange={(v) =>
											toggle(category.categoryNumber, v === true)
										}
										className="h-[18px] w-[18px] rounded-[4px]"
									/>
									<span className="flex-1 text-sm text-[#0F1912]">
										{category.name}
									</span>
									{countsLoading ? (
										<Skeleton className="h-4 w-16 bg-[#E8EAE9]" />
									) : (
										<span className="text-sm text-[#5A615D]">
											{tk("pdfItemCount", { count: category.itemCount })}
										</span>
									)}
								</label>
							))
						)}
					</div>
				</div>

				<div className="mt-4 flex items-center justify-between gap-4 border-t border-[#E8EAE9] pt-4">
					<div>
						<p className="text-sm font-semibold text-[#0F1912]">
							{tk("pdfShowPrices")}
						</p>
						<p className="text-sm text-[#5A615D]">{tk("pdfShowPricesHint")}</p>
					</div>
					<Switch
						checked={includePrices}
						onCheckedChange={setIncludePrices}
						className="h-6 w-11 data-[state=checked]:bg-[#009640] data-[state=unchecked]:bg-[#E5E7E6] [&>span]:size-5 [&>span]:data-[state=checked]:translate-x-[22px]"
					/>
				</div>

				<div className="mt-4 flex items-center justify-between gap-4">
					<div>
						<p className="text-sm font-semibold text-[#0F1912]">
							{tk("pdfOfferInfo")}
						</p>
						<p className="text-sm text-[#5A615D]">{tk("pdfOfferInfoHint")}</p>
					</div>
					<Switch
						checked={includeOffer}
						onCheckedChange={setIncludeOffer}
						className="h-6 w-11 data-[state=checked]:bg-[#009640] data-[state=unchecked]:bg-[#E5E7E6] [&>span]:size-5 [&>span]:data-[state=checked]:translate-x-[22px]"
					/>
				</div>

				{includeOffer ? (
					<div className="mt-4 grid grid-cols-3 gap-3 border-t border-[#E8EAE9] pt-4">
						<label className="text-sm font-semibold text-[#0F1912]">
							{tk("pdfOfferNumber")}
							<Input
								value={offerNumber}
								onChange={(e) => setOfferNumber(e.target.value)}
								className="mt-1.5 h-10 bg-white"
							/>
						</label>
						<label className="text-sm font-semibold text-[#0F1912]">
							{tk("pdfValidUntil")}
							<Input
								value={validUntil}
								onChange={(e) => setValidUntil(e.target.value)}
								placeholder={tk("pdfDatePlaceholder")}
								className="mt-1.5 h-10 bg-white"
							/>
						</label>
						<label className="text-sm font-semibold text-[#0F1912]">
							{tk("pdfContact")}
							<Input
								value={contactPerson}
								onChange={(e) => setContactPerson(e.target.value)}
								placeholder={tk("pdfContactPlaceholder")}
								className="mt-1.5 h-10 bg-white"
							/>
						</label>
					</div>
				) : null}

				{loading || countsLoading ? (
					<Skeleton className="mt-5 h-12 w-full rounded-lg bg-[#F0FCF2]" />
				) : (
					<div className="mt-5 flex items-start gap-2 rounded-lg bg-[#F0FCF2] px-3 py-3 text-sm text-[#0F1912]">
						<Info className="mt-0.5 h-4 w-4 shrink-0 text-[#009640]" />
						<p>
							{tk("pdfSummary", {
								items: selectedItems || totalItems,
								categories: selected.size,
							})}
						</p>
					</div>
				)}

				{overLimit ? (
					<p className="text-xs text-[#B0261A]">
						{tk("pdfOverLimit", { limit: limit ?? 0 })}
					</p>
				) : null}

				{building ? (
					<p className="text-sm font-medium text-[#0F1912]">
						{tk("pdfBuilding")}
					</p>
				) : null}
				{ready ? (
					<div className="rounded-md border border-[#009640] bg-[#F0FCF2] px-3 py-2 text-sm">
						<p className="font-medium text-[#0F1912]">
							{cached && !job ? tk("pdfCached") : tk("pdfReady")}
						</p>
						<button
							type="button"
							className="mt-1 text-[#009640] underline"
							onClick={() => void download(ready)}>
							{tk("pdfDownload")}
						</button>
					</div>
				) : null}
				{job?.status === "failed" ? (
					<p className="text-sm text-[#B0261A]">{tk("pdfFailed")}</p>
				) : null}

				<DialogFooter className="mt-6 gap-3">
					<Button
						variant="outline"
						className="h-10 border-[#C1C4C2] px-5 text-[#0F1912]"
						onClick={() => onOpenChange(false)}>
						{tk("pdfCancel")}
					</Button>
					{ready && !building ? (
						<Button
							variant="greenSolid"
							className="h-10 gap-2 px-5"
							onClick={() => void download(ready)}>
							<Download className="h-4 w-4" />
							{tk("pdfDownload")}
						</Button>
					) : (
						<Button
							variant="greenSolid"
							className="h-10 gap-2 px-5"
							disabled={
								!canStart || starting || building || loading || countsLoading
							}
							onClick={() => void start()}>
							<Download className="h-4 w-4" />
							{building || starting ? tk("pdfBuilding") : tk("pdfCreate")}
						</Button>
					)}
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}

function isOfferDate(value: string) {
	return (
		/^\d{2}\.\d{2}\.\d{4}$/.test(value.trim()) ||
		/^\d{4}-\d{2}-\d{2}$/.test(value.trim())
	);
}

function toIsoDate(value: string) {
	const trimmed = value.trim();
	const local = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(trimmed);
	if (local) return `${local[3]}-${local[2]}-${local[1]}`;
	return trimmed;
}
