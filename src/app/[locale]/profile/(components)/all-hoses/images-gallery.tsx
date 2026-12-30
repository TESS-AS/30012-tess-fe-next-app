"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { getHoseMediaDrawer } from "@/services/assets.service";
import type { HoseMediaImage } from "@/types/assets.types";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "react-toastify";

export function HoseImagesGallery({
	hexagonId,
	onClose,
	onCount,
	onImages,
	initialIndex = 0,
}: {
	hexagonId: string;
	onClose: () => void;
	onCount?: (hexagonId: string, count: number) => void;
	onImages?: (images: HoseMediaImage[]) => void;
	initialIndex?: number;
}) {
	const t = useTranslations("AllHoses");
	const closeRef = useRef<HTMLButtonElement>(null);
	const [images, setImages] = useState<HoseMediaImage[]>([]);
	const [loading, setLoading] = useState(true);
	const [index, setIndex] = useState(0);
	const [selected, setSelected] = useState<Set<string>>(new Set());
	const [confirm, setConfirm] = useState<null | { ids: string[] }>(null);
	const [receipt, setReceipt] = useState<number | null>(null);

	useEffect(() => {
		closeRef.current?.focus();
		let cancelled = false;
		setLoading(true);
		getHoseMediaDrawer(hexagonId)
			.then((data) => {
				if (cancelled) return;
				const next = (data.categories ?? []).flatMap((c) => c.images ?? []);
				setImages(next);
				setIndex(Math.min(Math.max(0, initialIndex), Math.max(0, next.length - 1)));
				onCount?.(hexagonId, next.length);
				onImages?.(next);
			})
			.catch(() => {
				if (!cancelled) setImages([]);
			})
			.finally(() => {
				if (!cancelled) setLoading(false);
			});
		return () => {
			cancelled = true;
		};
	}, [hexagonId, onCount, onImages, initialIndex]);

	useEffect(() => {
		const onKey = (e: KeyboardEvent) => {
			if (e.key === "Escape") {
				if (confirm) setConfirm(null);
				else onClose();
			}
			if (e.key === "ArrowRight") setIndex((i) => Math.min(images.length - 1, i + 1));
			if (e.key === "ArrowLeft") setIndex((i) => Math.max(0, i - 1));
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [confirm, images.length, onClose]);

	const current = images[index];
	const allSelected = images.length > 0 && selected.size === images.length;

	const copyUrls = async (urls: string[]) => {
		try {
			await navigator.clipboard.writeText(urls.join("\n"));
			toast.success(t("gallery.copied"));
		} catch {
			toast.error(t("gallery.copyFailed"));
		}
	};

	const askDelete = () => {
		const ids = selected.size ? [...selected] : current ? [current.imageId] : [];
		if (!ids.length) return;
		setConfirm({ ids });
	};

	const confirmDelete = () => {
		if (!confirm) return;
		const remove = new Set(confirm.ids);
		const next = images.filter((img) => !remove.has(img.imageId));
		setImages(next);
		setSelected(new Set());
		setIndex((i) => Math.min(i, Math.max(0, next.length - 1)));
		onCount?.(hexagonId, next.length);
		onImages?.(next);
		setReceipt(confirm.ids.length);
		setConfirm(null);
	};

	const thumbs = useMemo(() => images, [images]);

	return (
		<div className="fixed inset-0 z-50">
			<button
				type="button"
				aria-label={t("close")}
				className="absolute inset-0 bg-black/40"
				onClick={onClose}
			/>
			<aside
				className="absolute top-0 right-0 flex h-full w-[720px] max-w-full flex-col bg-white"
				style={{ boxShadow: "-16px 0 48px rgba(0,0,0,0.16)" }}>
				<header className="flex items-center justify-between border-b border-[#E8EAE9] px-6 py-4">
					<div>
						<h2 className="text-lg font-semibold text-[#0F1912]">{t("gallery.title")}</h2>
						<p className="text-sm text-[#5A615D]">
							{t("gallery.count", { count: images.length })}
						</p>
					</div>
					<button
						ref={closeRef}
						type="button"
						aria-label={t("close")}
						onClick={onClose}
						className="rounded p-1 hover:bg-[#F8F9F8]">
						<X className="h-5 w-5" />
					</button>
				</header>

				{receipt != null ? (
					<div className="mx-6 mt-4 rounded-md border border-[#009640] bg-[#DCF7E0] px-4 py-3 text-sm text-[#005522]">
						<p className="font-medium">{t("gallery.deleted", { count: receipt })}</p>
						<p>{t("gallery.deletedHint")}</p>
					</div>
				) : null}

				<div className="flex min-h-0 flex-1 flex-col px-6 py-4">
					<div className="relative aspect-[4/3] w-full overflow-hidden rounded-md bg-[#F8F9F8]">
						{loading ? (
							<p className="p-4 text-sm text-[#5A615D]">{t("loading")}</p>
						) : current ? (
							// eslint-disable-next-line @next/next/no-img-element
							<img
								src={current.imageUrl}
								alt={current.originalFileName || t("gallery.title")}
								className="h-full w-full object-contain"
							/>
						) : (
							<p className="p-4 text-sm text-[#5A615D]">{t("gallery.empty")}</p>
						)}
						{images.length > 0 ? (
							<>
								<button
									type="button"
									aria-label={t("gallery.prev")}
									disabled={index === 0}
									onClick={() => setIndex((i) => Math.max(0, i - 1))}
									className="absolute top-1/2 left-2 -translate-y-1/2 rounded-full bg-white/90 p-1 disabled:opacity-40">
									<ChevronLeft className="h-5 w-5" />
								</button>
								<button
									type="button"
									aria-label={t("gallery.next")}
									disabled={index >= images.length - 1}
									onClick={() => setIndex((i) => Math.min(images.length - 1, i + 1))}
									className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full bg-white/90 p-1 disabled:opacity-40">
									<ChevronRight className="h-5 w-5" />
								</button>
								<p className="absolute bottom-2 left-1/2 -translate-x-1/2 rounded bg-white/90 px-2 py-0.5 text-xs">
									{t("gallery.of", { current: index + 1, total: images.length })}
								</p>
							</>
						) : null}
					</div>

					<div className="mt-4 flex flex-wrap items-center gap-2">
						<Button
							variant="outline"
							className="h-9"
							disabled={!current}
							onClick={() => current && copyUrls([current.imageUrl])}>
							{t("gallery.copy")}
						</Button>
						<Button
							variant="outline"
							className="h-9"
							disabled={selected.size === 0}
							onClick={() =>
								copyUrls(
									images.filter((img) => selected.has(img.imageId)).map((img) => img.imageUrl),
								)
							}>
							{t("gallery.copySelected", { count: selected.size })}
						</Button>
						<Button
							variant="outline"
							className="h-9"
							disabled={!current}
							onClick={askDelete}>
							{t("gallery.delete")}
						</Button>
						<div className="ml-auto flex items-center gap-3 text-sm">
							<span>{t("gallery.selected", { count: selected.size })}</span>
							<button
								type="button"
								className="font-medium text-[#005522]"
								onClick={() =>
									setSelected(allSelected ? new Set() : new Set(images.map((img) => img.imageId)))
								}>
								{allSelected ? t("gallery.clearSelection") : t("gallery.selectAll")}
							</button>
						</div>
					</div>

					<div className="mt-4 min-h-0 flex-1 overflow-y-auto">
						<div className="grid grid-cols-6 gap-2">
							{thumbs.map((img, i) => (
								<div
									key={img.imageId}
									className={`relative overflow-hidden rounded border ${
										i === index ? "border-2 border-[#009640]" : "border-[#E8EAE9]"
									}`}>
									<button
										type="button"
										onClick={() => setIndex(i)}
										className="block aspect-square w-full">
										{/* eslint-disable-next-line @next/next/no-img-element */}
										<img
											src={img.imageUrl}
											alt=""
											className="h-full w-full object-cover"
										/>
									</button>
									<div className="absolute top-1 left-1">
										<Checkbox
											checked={selected.has(img.imageId)}
											onCheckedChange={(checked) => {
												setSelected((prev) => {
													const next = new Set(prev);
													if (checked) next.add(img.imageId);
													else next.delete(img.imageId);
													return next;
												});
											}}
										/>
									</div>
								</div>
							))}
						</div>
					</div>
				</div>
			</aside>

			{confirm ? (
				<div className="absolute inset-0 z-10 flex items-center justify-center">
					<button
						type="button"
						className="absolute inset-0 bg-black/40"
						aria-label={t("cancel")}
						onClick={() => setConfirm(null)}
					/>
					<div className="relative w-[440px] max-w-[calc(100%-2rem)] rounded-lg bg-white p-6 shadow-lg">
						<h3 className="text-lg font-semibold">
							{confirm.ids.length === 1
								? t("gallery.deleteOne")
								: t("gallery.deleteMany", { count: confirm.ids.length })}
						</h3>
						<p className="mt-2 text-sm text-[#5A615D]">{t("gallery.deleteHint")}</p>
						<div className="mt-6 flex justify-end gap-2">
							<Button
								variant="outline"
								onClick={() => setConfirm(null)}>
								{t("cancel")}
							</Button>
							<Button
								className="bg-[#C81E1E] text-white hover:bg-[#C81E1E]"
								onClick={confirmDelete}>
								{t("gallery.delete")}
							</Button>
						</div>
					</div>
				</div>
			) : null}
		</div>
	);
}
