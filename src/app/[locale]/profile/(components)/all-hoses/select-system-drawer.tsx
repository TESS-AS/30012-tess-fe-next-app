"use client";

import { useEffect, useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import type { SystemS1 } from "@/hooks/useAllHoses";
import { ChevronDown, ChevronRight, Search, X } from "lucide-react";
import { useTranslations } from "next-intl";

export interface SystemSelection {
	/** Empty means All. Keys are S1 codes; values are selected S2 codes. Empty S2 list means the whole S1. */
	s1: Record<string, string[]>;
}

export function selectionIsAll(selection: SystemSelection) {
	return Object.keys(selection.s1).length === 0;
}

export function hoseInSelection(
	s1Code: string,
	s2Code: string,
	selection: SystemSelection,
) {
	if (selectionIsAll(selection)) return true;
	if (selection.s1["*"]?.includes(s2Code)) return true;
	const picked = selection.s1[s1Code];
	if (!picked) return false;
	if (picked.length === 0) return true;
	return picked.includes(s2Code);
}

export function SelectSystemDrawer({
	systems,
	totalHoses,
	value,
	onApply,
	onClose,
	onContact,
}: {
	systems: SystemS1[];
	totalHoses: number;
	value: SystemSelection;
	onApply: (next: SystemSelection) => void;
	onClose: () => void;
	onContact: () => void;
}) {
	const t = useTranslations("AllHoses");
	const [draft, setDraft] = useState<SystemSelection>(value);
	const [query, setQuery] = useState("");
	const [expanded, setExpanded] = useState<Set<string>>(
		() => new Set(systems.slice(0, 1).map((s) => s.code)),
	);

	useEffect(() => {
		const onKey = (e: KeyboardEvent) => {
			if (e.key === "Escape") onClose();
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [onClose]);

	const visible = useMemo(() => {
		const q = query.trim().toLowerCase();
		if (!q) return systems;
		return systems
			.map((s1) => {
				const s1Hit =
					s1.name.toLowerCase().includes(q) || s1.code.toLowerCase().includes(q);
				const children = s1Hit
					? s1.children
					: s1.children.filter(
							(s2) =>
								s2.name.toLowerCase().includes(q) ||
								s2.code.toLowerCase().includes(q),
						);
				if (!s1Hit && children.length === 0) return null;
				return { ...s1, children };
			})
			.filter((s): s is SystemS1 => !!s);
	}, [query, systems]);

	const selectedHoseCount = useMemo(() => {
		if (selectionIsAll(draft)) return totalHoses;
		return systems.reduce((sum, s1) => {
			const picked = draft.s1[s1.code];
			if (!picked) return sum;
			if (picked.length === 0) return sum + s1.hoses;
			return (
				sum +
				s1.children
					.filter((s2) => picked.includes(s2.code))
					.reduce((n, s2) => n + s2.hoses, 0)
			);
		}, 0);
	}, [draft, systems, totalHoses]);

	const statusText = selectionIsAll(draft)
		? t("system.allSelected", { count: selectedHoseCount })
		: t("system.partial", {
				s1: Object.keys(draft.s1).length,
				s2: Object.values(draft.s1).reduce(
					(n, codes) => n + (codes.length || 0),
					0,
				),
				count: selectedHoseCount,
			});

	const toggleS1 = (s1: SystemS1, checked: boolean) => {
		setDraft((prev) => {
			const next = { s1: { ...prev.s1 } };
			if (checked) next.s1[s1.code] = [];
			else delete next.s1[s1.code];
			return next;
		});
	};

	const toggleS2 = (s1: SystemS1, s2Code: string, checked: boolean) => {
		setDraft((prev) => {
			const current = prev.s1[s1.code];
			const selected =
				current == null
					? []
					: current.length === 0
						? s1.children.map((c) => c.code)
						: [...current];
			const nextCodes = checked
				? [...new Set([...selected, s2Code])]
				: selected.filter((c) => c !== s2Code);
			const next = { s1: { ...prev.s1 } };
			if (nextCodes.length === 0) delete next.s1[s1.code];
			else if (nextCodes.length === s1.children.length) next.s1[s1.code] = [];
			else next.s1[s1.code] = nextCodes;
			return next;
		});
	};

	return (
		<div className="fixed inset-0 z-50">
			<button
				type="button"
				aria-label={t("close")}
				className="absolute inset-0 bg-black/40"
				onClick={onClose}
			/>
			<aside
				className="absolute top-0 right-0 flex h-full w-[600px] max-w-full flex-col bg-white"
				style={{ boxShadow: "-16px 0 48px rgba(0,0,0,0.16)" }}>
				<header className="flex items-center justify-between px-6 pt-5 pb-3">
					<h2 className="text-lg font-semibold">{t("system.title")}</h2>
					<button
						type="button"
						aria-label={t("close")}
						onClick={onClose}>
						<X className="h-5 w-5" />
					</button>
				</header>
				<p className="px-6 text-sm text-[#5A615D]">{t("system.help")}</p>
				<div className="relative mx-6 mt-4">
					<Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#5A615D]" />
					<Input
						value={query}
						onChange={(e) => setQuery(e.target.value)}
						placeholder={t("system.search")}
						className="h-10 pl-9"
					/>
				</div>
				<div className="mx-6 mt-3 flex items-center justify-between text-sm">
					<span>{statusText}</span>
					<span className="flex gap-3 text-[#005522]">
						<button
							type="button"
							onClick={() => setExpanded(new Set(systems.map((s) => s.code)))}>
							{t("system.expandAll")}
						</button>
						<button
							type="button"
							onClick={() => setExpanded(new Set())}>
							{t("system.collapseAll")}
						</button>
					</span>
				</div>
				<div className="mt-2 min-h-0 flex-1 overflow-y-auto px-6">
					{visible.map((s1) => {
						const picked = draft.s1[s1.code];
						const s1Checked = picked != null && picked.length === 0;
						const s1Indeterminate = !!picked && picked.length > 0;
						const open = expanded.has(s1.code) || !!query;
						return (
							<div
								key={s1.code}
								className="border-b border-[#E8EAE9] py-2">
								<div className="flex items-center gap-2">
									<button
										type="button"
										aria-label={open ? t("system.collapseAll") : t("system.expandAll")}
										onClick={() =>
											setExpanded((prev) => {
												const next = new Set(prev);
												if (next.has(s1.code)) next.delete(s1.code);
												else next.add(s1.code);
												return next;
											})
										}>
										{open ? (
											<ChevronDown className="h-4 w-4" />
										) : (
											<ChevronRight className="h-4 w-4" />
										)}
									</button>
									<Checkbox
										checked={s1Indeterminate ? "indeterminate" : s1Checked}
										onCheckedChange={(v) => toggleS1(s1, v === true)}
									/>
									<span className="flex-1 text-sm font-semibold">{s1.name}</span>
									<span className="text-xs text-[#5A615D]">
										{t("system.hoses", { count: s1.hoses })}
									</span>
								</div>
								{open ? (
									<div className="mt-1 ml-6 border-l-2 border-[#009640] pl-3">
										{s1.children.map((s2) => {
											const checked =
												s1Checked || (!!picked && picked.includes(s2.code));
											return (
												<label
													key={s2.code}
													className="flex items-center gap-2 py-1.5 text-sm">
													<Checkbox
														checked={checked}
														onCheckedChange={(v) => toggleS2(s1, s2.code, v === true)}
													/>
													<span className="flex-1">{s2.name}</span>
													<span className="text-xs text-[#5A615D]">
														{t("system.hoses", { count: s2.hoses })}
													</span>
												</label>
											);
										})}
									</div>
								) : null}
							</div>
						);
					})}
				</div>
				<footer className="flex items-center justify-between gap-3 border-t border-[#E8EAE9] px-6 py-4">
					<div className="flex flex-col gap-2">
						<button
							type="button"
							className="text-left text-sm text-[#005522] underline"
							onClick={onContact}>
							{t("system.contact")}
						</button>
						<Button
							variant="outline"
							onClick={() => setDraft({ s1: {} })}>
							{t("system.resetAll")}
						</Button>
					</div>
					<div className="flex gap-2">
						<Button
							variant="outline"
							onClick={onClose}>
							{t("cancel")}
						</Button>
						<Button
							className="bg-[#005522] text-white hover:bg-[#005522]"
							onClick={() => onApply(draft)}>
							{t("system.apply")}
						</Button>
					</div>
				</footer>
			</aside>
		</div>
	);
}
