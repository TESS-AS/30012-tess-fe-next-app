"use client";

import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import {
	Tooltip,
	TooltipContent,
	TooltipProvider,
	TooltipTrigger,
} from "@/components/ui/tooltip";
import type { HoseGeneration } from "@/services/assets.service";
import type { GetAssetsResponse, HoseMediaImage } from "@/types/assets.types";
import { CircleCheck, Download, SquarePen } from "lucide-react";
import { useTranslations } from "next-intl";

import { type StatusReason, TONE_CLASS, TONE_DOT } from "./status-reasons";

/**
 * AB#4310 3.0 Hose details – top card: Hose/equipment, Key information,
 * Images and Status, plus Edit, Export, Actions and Add to cart.
 */
interface Props {
	details: GetAssetsResponse | undefined;
	reasons: StatusReason[];
	images: HoseMediaImage[];
	imageCount: number;
	generations: HoseGeneration[];
	selectedGlobalId: string;
	onSelectGeneration: (globalId: string) => void;
	onOpenGallery: (index: number) => void;
	onReasonClick: (reason: StatusReason) => void;
	onFilterAllHoses: (filter: { s1Code?: string; s2Code?: string }) => void;
	onEdit: () => void;
	onExport: () => void;
	addToCartButton: ReactNode;
	actionsMenu: ReactNode;
	isEditing: boolean;
	editDisabled?: boolean;
}

export function HoseTopCard({
	details,
	reasons,
	images,
	imageCount,
	generations,
	selectedGlobalId,
	onSelectGeneration,
	onOpenGallery,
	onReasonClick,
	onFilterAllHoses,
	onEdit,
	onExport,
	addToCartButton,
	actionsMenu,
	isEditing,
	editDisabled,
}: Props) {
	const t = useTranslations("HoseRecord");
	const line = details?.hoseLine;
	const s1 = line?.s1;
	const s2 = line?.s2;
	const thumbs = images.slice(0, 3);
	const rest = Math.max(0, imageCount - thumbs.length);

	return (
		<section className="rounded-md bg-white">
			<div className="grid grid-cols-1 gap-6 px-6 py-5 md:grid-cols-4 md:divide-x md:divide-[#E8EAE9]">
				{/* Hose / equipment */}
				<div className="md:pr-6">
					<h2 className="mb-2 text-sm font-semibold text-[#5A615D]">
						{t("topCard.hose")}
					</h2>
					<p className="line-clamp-2 text-base font-semibold text-[#0F1912]">
						{line?.itemDescription || "—"}
					</p>
					<p className="mt-2 text-sm text-[#5A615D]">
						POS ID:{" "}
						<span className="font-medium text-[#0F1912]">
							{line?.hexagonId ?? "—"}
						</span>
					</p>
				</div>

				{/* Key information */}
				<div className="space-y-1.5 text-sm md:px-6">
					<h2 className="mb-2 font-semibold text-[#5A615D]">
						{t("topCard.keyInfo")}
					</h2>
					<p>
						POS ID:{" "}
						<span className="font-medium">{line?.hexagonId ?? "—"}</span>
					</p>
					<TooltipProvider>
						{s1?.s1Code && (
							<Tooltip>
								<TooltipTrigger asChild>
									<button
										type="button"
										onClick={() => onFilterAllHoses({ s1Code: s1.s1Code })}
										className="block text-left text-[#0B6B34] hover:underline">
										S1: {s1.s1Name || s1.s1Code}
									</button>
								</TooltipTrigger>
								<TooltipContent>
									{t("topCard.showAllOn", { name: s1.s1Name || s1.s1Code })}
								</TooltipContent>
							</Tooltip>
						)}
						{s2?.s2Code && (
							<Tooltip>
								<TooltipTrigger asChild>
									<button
										type="button"
										onClick={() =>
											onFilterAllHoses({
												s1Code: s1?.s1Code,
												s2Code: s2.s2Code,
											})
										}
										className="block text-left text-[#0B6B34] hover:underline">
										S2: {s2.s2Name || s2.s2Code}
									</button>
								</TooltipTrigger>
								<TooltipContent>
									{t("topCard.showAllOn", { name: s2.s2Name || s2.s2Code })}
								</TooltipContent>
							</Tooltip>
						)}
						{/* 3.7 Previous generations. */}
						<Tooltip>
							<TooltipTrigger asChild>
								<div>
									<Select
										value={selectedGlobalId}
										onValueChange={onSelectGeneration}
										disabled={generations.length === 0}>
										<SelectTrigger className="mt-1 h-8 w-[220px] text-sm">
											<SelectValue />
										</SelectTrigger>
										<SelectContent>
											{generations.map((g) => (
												<SelectItem
													key={g.globalId}
													value={g.globalId}>
													{g.current
														? t("topCard.generationCurrent", { id: g.globalId })
														: t("topCard.generationFrom", {
																id: g.globalId,
																date: formatDate(g.fromDate),
															})}
												</SelectItem>
											))}
										</SelectContent>
									</Select>
								</div>
							</TooltipTrigger>
							<TooltipContent>{t("topCard.generationTooltip")}</TooltipContent>
						</Tooltip>
					</TooltipProvider>
				</div>

				{/* Images (3.3) */}
				<div className="md:px-6">
					<div className="mb-2 flex items-center justify-between">
						<h2 className="text-sm font-semibold text-[#5A615D]">
							{t("topCard.images")}
						</h2>
						{imageCount > 0 && (
							<button
								type="button"
								onClick={() => onOpenGallery(0)}
								className="text-sm text-[#0B6B34] hover:underline">
								{t("topCard.viewAll")}
							</button>
						)}
					</div>
					{imageCount === 0 ? (
						<p className="text-sm text-[#5A615D]">{t("topCard.noImages")}</p>
					) : (
						<div className="flex gap-2">
							{thumbs.map((img, i) => (
								<button
									key={img.imageId}
									type="button"
									onClick={() => onOpenGallery(i)}
									className="h-14 w-14 overflow-hidden rounded-md bg-[#F3F4F3]">
									{/* eslint-disable-next-line @next/next/no-img-element */}
									<img
										src={img.imageUrl}
										alt={img.originalFileName}
										className="h-full w-full object-cover"
									/>
								</button>
							))}
							{rest > 0 && (
								<button
									type="button"
									onClick={() => onOpenGallery(3)}
									className="flex h-14 w-14 items-center justify-center rounded-md bg-[#F3F4F3] text-sm font-medium">
									+{rest}
								</button>
							)}
						</div>
					)}
				</div>

				{/* Status */}
				<div className="space-y-1.5 text-sm md:pl-6">
					<h2 className="mb-2 font-semibold text-[#5A615D]">
						{t("topCard.status")}
					</h2>
					<p className="flex items-center gap-2">
						<CircleCheck className="h-4 w-4 text-[#1C6D2C]" />
						{line?.currentStatus === "Processed"
							? t("topCard.deliveredActive")
							: line?.currentStatus || "—"}
					</p>
					{reasons.map((r) => (
						<button
							key={r.key}
							type="button"
							onClick={() => onReasonClick(r)}
							className={`flex items-center gap-2 text-left hover:underline ${TONE_CLASS[r.tone]}`}>
							<span
								className={`h-2 w-2 shrink-0 rounded-full ${TONE_DOT[r.tone]}`}
							/>
							{t(`reasons.${r.key}`)}
						</button>
					))}
				</div>
			</div>

			<div className="flex flex-wrap justify-end gap-3 rounded-b-md bg-[#F8F9F8] px-6 py-3">
				<Button
					variant="outline"
					className="border-[#C1C4C2] bg-white text-[#0F1912]"
					disabled={editDisabled || isEditing}
					onClick={onEdit}>
					<SquarePen /> {t("topCard.edit")}
				</Button>
				<Button
					variant="outline"
					className="border-[#C1C4C2] bg-white text-[#0F1912]"
					onClick={onExport}>
					<Download /> {t("topCard.export")}
				</Button>
				{actionsMenu}
				{addToCartButton}
			</div>
		</section>
	);
}

export function formatDate(value?: string | null) {
	if (!value) return "—";
	const d = new Date(value);
	if (Number.isNaN(d.getTime())) return value;
	const m = d
		.toLocaleString("en-GB", { month: "short" })
		.toUpperCase()
		.slice(0, 3);
	return `${String(d.getDate()).padStart(2, "0")}.${m}.${d.getFullYear()}`;
}
