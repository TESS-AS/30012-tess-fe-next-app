"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
	Tooltip,
	TooltipContent,
	TooltipProvider,
	TooltipTrigger,
} from "@/components/ui/tooltip";
import type { HoseDocument } from "@/services/assets.service";
import type { GetAssetsResponse, HoseHistoryItem } from "@/types/assets.types";
import { AlertCircle, ChevronDown, Lock } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { CertificatesTable, DocumentsTable } from "./hose-documents";
import { formatDate } from "./hose-top-card";
import {
	type FieldDef,
	type FieldValue,
	type Lang,
	RECORD_SECTIONS,
	type SectionKey,
	TABLE_SECTIONS,
	isEmpty,
	missingBySection,
	withCalculated,
} from "./record-config";

/**
 * AB#4310 3.1 Record view, 3.2 Edit mode, 3.4 Certificates and documents
 * (sections + tab), 3.5 History.
 */
export type RecordFilter = "all" | "required" | "missing";
type MainTab = "record" | "documents" | "history";

interface Props {
	details: GetAssetsResponse | undefined;
	values: Record<string, FieldValue>;
	history: HoseHistoryItem[];
	documents: HoseDocument[];
	isEditing: boolean;
	filter: RecordFilter;
	onFilterChange: (f: RecordFilter) => void;
	onStartEdit: (fieldKey?: string) => void;
	onCancelEdit: () => void;
	onSave: (changes: Record<string, FieldValue>) => Promise<void>;
	onUpload: (kind: HoseDocument["kind"]) => void;
	/** Set by the top card to scroll to a section. */
	sectionRefs: React.MutableRefObject<
		Partial<Record<SectionKey, HTMLElement | null>>
	>;
}

export function HoseRecord({
	details,
	values,
	history,
	documents,
	isEditing,
	filter,
	onFilterChange,
	onStartEdit,
	onCancelEdit,
	onSave,
	onUpload,
	sectionRefs,
}: Props) {
	const t = useTranslations("HoseRecord");
	const lang: Lang = useLocale() === "en" ? "en" : "no";
	const [tab, setTab] = useState<MainTab>("record");
	const [hideEmpty, setHideEmpty] = useState(false);
	const [collapsed, setCollapsed] = useState<Set<SectionKey>>(new Set());
	const [draft, setDraft] = useState<Record<string, FieldValue>>({});
	const [saving, setSaving] = useState(false);
	const [activeSection, setActiveSection] = useState<SectionKey>("identification");
	const tabRowRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		if (!isEditing) setDraft({});
	}, [isEditing]);

	const shown = useMemo(
		() => (isEditing ? withCalculated({ ...values, ...draft }) : values),
		[isEditing, values, draft],
	);
	const missing = useMemo(() => missingBySection(shown), [shown]);
	const missingTotal = Object.values(missing).reduce(
		(n, m) => n + (m?.length ?? 0),
		0,
	);

	const certificates = documents.filter((d) => d.kind === "certificate");
	const docs = documents.filter((d) => d.kind === "document");
	const sortedHistory = [...history].sort((a, b) => historyRank(b) - historyRank(a));

	const changes = Object.fromEntries(
		Object.entries(shown).filter(([k, v]) => (v ?? "") !== (values[k] ?? "")),
	);

	const visibleFields = (fields: FieldDef[]) =>
		fields.filter((f) => {
			if (filter === "required" && !f.required) return false;
			if (filter === "missing" && !(f.required && isEmpty(shown[f.key])))
				return false;
			if (hideEmpty && !isEditing && isEmpty(shown[f.key])) return false;
			return true;
		});

	const scrollTo = (key: SectionKey) => {
		setTab("record");
		setActiveSection(key);
		setCollapsed((c) => {
			const n = new Set(c);
			n.delete(key);
			return n;
		});
		requestAnimationFrame(() =>
			sectionRefs.current[key]?.scrollIntoView({
				behavior: "smooth",
				block: "start",
			}),
		);
	};

	const toggle = (key: SectionKey) =>
		setCollapsed((c) => {
			const n = new Set(c);
			if (n.has(key)) n.delete(key);
			else n.add(key);
			return n;
		});

	const allKeys: SectionKey[] = [
		...RECORD_SECTIONS.map((s) => s.key),
		...TABLE_SECTIONS.map((s) => s.key),
	];

	const save = async () => {
		setSaving(true);
		try {
			await onSave(changes);
			setDraft({});
		} finally {
			setSaving(false);
		}
	};

	const cancel = () => {
		setDraft({});
		onCancelEdit();
	};

	const renderValue = (f: FieldDef) => {
		const v = shown[f.key];
		if (f.type === "boolean") return isEmpty(v) ? "—" : v ? t("yes") : t("no");
		if (f.type === "date") return formatDate(v as string);
		if (
			(f.key === "inspectionInterval" || f.key === "replacementInterval") &&
			!isEmpty(v)
		)
			return t("months", { n: v as number });
		if (f.key === "holdingTime" && !isEmpty(v) && !/min/i.test(String(v)))
			return t("minutes", { n: String(v) });
		return isEmpty(v) ? "—" : String(v);
	};

	const fieldBadge = (f: FieldDef) => {
		if (f.key === "inspectedDate" && shown.approved === false)
			return { text: t("failed"), tone: "red" as const };
		if (f.key === "nextInspection" && isToday(shown.nextInspection))
			return { text: t("dueToday"), tone: "yellow" as const };
		if (f.key === "replacementDate") {
			const months = overdueMonths(shown.replacementDate);
			if (months > 0)
				return {
					text: t("monthsOverdue", { n: months }),
					tone: "red" as const,
				};
		}
		return null;
	};

	const renderField = (f: FieldDef) => {
		const v = shown[f.key];
		const isMissing = f.required && isEmpty(v);
		const editable = isEditing && !f.locked && !f.calc;
		const badge = fieldBadge(f);
		return (
			<div
				key={f.key}
				className="grid grid-cols-[40%_60%] items-start gap-2 border-b border-[#F0F1F0] py-2 text-sm">
				<span className="flex items-center gap-1 text-[#5A615D]">
					{f.label[lang]}
					{f.required && (
						<Tooltip>
							<TooltipTrigger className="text-[#C62828]">*</TooltipTrigger>
							<TooltipContent>{t("requiredTooltip")}</TooltipContent>
						</Tooltip>
					)}
				</span>
				<div>
					{editable ? (
						<>
							{f.type === "textarea" ? (
								<Textarea
									value={String(v ?? "")}
									onChange={(e) =>
										setDraft((d) => ({ ...d, [f.key]: e.target.value }))
									}
									className={isMissing ? "border-[#C62828]" : ""}
								/>
							) : f.type === "boolean" ? (
								<Switch
									checked={!!v}
									onCheckedChange={(c) =>
										setDraft((d) => ({ ...d, [f.key]: c }))
									}
								/>
							) : (
								<Input
									type={
										f.type === "number"
											? "number"
											: f.type === "date"
												? "date"
												: "text"
									}
									value={
										f.type === "date"
											? String(v ?? "").slice(0, 10)
											: String(v ?? "")
									}
									onChange={(e) =>
										setDraft((d) => ({
											...d,
											[f.key]:
												f.type === "number" && e.target.value !== ""
													? Number(e.target.value)
													: e.target.value,
										}))
									}
									className={`h-8 ${isMissing ? "border-[#C62828]" : ""}`}
								/>
							)}
							{isMissing && (
								<p className="mt-1 text-xs text-[#C62828]">
									{t("isRequired", { field: f.label[lang] })}
								</p>
							)}
						</>
					) : isEditing ? (
						<Tooltip>
							<TooltipTrigger asChild>
								<span className="flex min-h-8 items-center gap-1 rounded-md border border-[#E8EAE9] bg-[#F3F4F3] px-2 py-1 text-[#5A615D]">
									<Lock className="h-3 w-3" /> {renderValue(f)}
									{badge ? <FieldBadge {...badge} /> : null}
								</span>
							</TooltipTrigger>
							<TooltipContent>{t("systemField")}</TooltipContent>
						</Tooltip>
					) : (
						<Tooltip>
							<TooltipTrigger asChild>
								<button
									type="button"
									onClick={() => onStartEdit(f.key)}
									className={`flex min-h-8 w-full items-center gap-1 rounded-md border px-2 text-left ${
										isMissing
											? "border-[#C62828]"
											: "border-[#E8EAE9]"
									} ${f.locked || f.calc ? "bg-[#F3F4F3] text-[#5A615D]" : "bg-white hover:bg-[#F0FCF2]"}`}>
									{isMissing && (
										<AlertCircle className="h-4 w-4 shrink-0 text-[#C62828]" />
									)}
									<span className="min-w-0 flex-1 truncate">{renderValue(f)}</span>
									{badge ? <FieldBadge {...badge} /> : null}
									{f.hoseTypeDetails && details?.hoseData && (
										<HoseTypeDetails
											details={details}
											label={t("viewDetails")}
										/>
									)}
								</button>
							</TooltipTrigger>
							<TooltipContent>
								{isMissing
									? t("missingTooltip")
									: f.locked || f.calc
										? t("systemField")
										: t("clickToEdit")}
							</TooltipContent>
						</Tooltip>
					)}
				</div>
			</div>
		);
	};

	return (
		<TooltipProvider>
			<section className="rounded-md bg-white">
				{/* Main tabs */}
				<div className="flex gap-6 border-b border-[#E8EAE9] px-6">
					{(["record", "documents", "history"] as MainTab[]).map((k) => (
						<button
							key={k}
							type="button"
							onClick={() => setTab(k)}
							className={`-mb-px border-b-2 py-3 text-sm font-medium ${
								tab === k
									? "border-[#1C6D2C] text-[#1C6D2C]"
									: "border-transparent text-[#5A615D]"
							}`}>
							{k === "record"
								? t("tabs.record")
								: k === "documents"
									? t("tabs.documents", { n: docs.length })
									: t("tabs.history", { n: history.length })}
						</button>
					))}
				</div>

				{tab === "documents" && (
					<div className="px-6 py-5">
						<DocumentsTable
							items={docs}
							onUpload={() => onUpload("document")}
						/>
					</div>
				)}

				{tab === "history" && (
					<div className="px-6 py-5">
						<HistoryTable items={sortedHistory} />
					</div>
				)}

				{tab === "record" && (
					<div className="px-6 py-4">
						{/* Toolbar */}
						<div className="flex flex-wrap items-center gap-4 pb-3">
							<span className="text-sm text-[#5A615D]">{t("filter.placeholder")}</span>
							<Select
								value={filter}
								onValueChange={(v) => onFilterChange(v as RecordFilter)}>
								<SelectTrigger className="h-9 w-[200px]">
									<SelectValue placeholder={t("filter.placeholder")} />
								</SelectTrigger>
								<SelectContent>
									<SelectItem value="all">{t("filter.all")}</SelectItem>
									<SelectItem value="required">
										{t("filter.required")}
									</SelectItem>
									<SelectItem value="missing">
										{t("filter.missing", { n: missingTotal })}
									</SelectItem>
								</SelectContent>
							</Select>
							<label className="flex items-center gap-2 text-sm">
								<Switch
									checked={hideEmpty}
									onCheckedChange={setHideEmpty}
								/>
								{t("hideEmpty")}
							</label>
							<div className="ml-auto flex gap-3 text-sm">
								<button
									type="button"
									className="text-[#0B6B34] hover:underline"
									onClick={() => setCollapsed(new Set(allKeys))}>
									{t("collapseAll")}
								</button>
								<button
									type="button"
									className="text-[#0B6B34] hover:underline"
									onClick={() => setCollapsed(new Set())}>
									{t("expandAll")}
								</button>
							</div>
						</div>

						{/* Section tab row (scrolls horizontally) */}
						<div
							ref={tabRowRef}
							className="sticky top-0 z-10 -mx-6 mb-4 flex gap-2 overflow-x-auto border-y border-[#E8EAE9] bg-white px-6 py-2">
							{RECORD_SECTIONS.map((s) => (
								<button
									key={s.key}
									type="button"
									onClick={() => scrollTo(s.key)}
									className={`shrink-0 rounded-full px-3 py-1 text-sm hover:bg-[#F0FCF2] ${
										activeSection === s.key
											? "bg-[#1C6D2C] text-white hover:bg-[#1C6D2C]"
											: ""
									}`}>
									{s.label[lang]}
									{missing[s.key] && (
										<span className="ml-1 text-[#C62828]">
											({missing[s.key]!.length})
										</span>
									)}
								</button>
							))}
							{filter !== "missing" &&
								TABLE_SECTIONS.map((s) => (
									<button
										key={s.key}
										type="button"
										onClick={() => scrollTo(s.key)}
										className={`shrink-0 rounded-full px-3 py-1 text-sm hover:bg-[#F0FCF2] ${
											activeSection === s.key
												? "bg-[#1C6D2C] text-white hover:bg-[#1C6D2C]"
												: ""
										}`}>
										{s.label[lang]}
									</button>
								))}
						</div>

						{/* Sections */}
						<div className="space-y-3">
							{RECORD_SECTIONS.map((s) => {
								const fields = visibleFields(s.fields);
								if (!fields.length) return null;
								const open = !collapsed.has(s.key);
								const left = fields.filter((f) => f.column === "left");
								const right = fields.filter((f) => f.column === "right");
								return (
									<div
										key={s.key}
										ref={(el) => {
											sectionRefs.current[s.key] = el;
										}}
										className="scroll-mt-16 rounded-md border border-[#E8EAE9]">
										<SectionHeader
											title={s.label[lang]}
											missing={missing[s.key]?.length ?? 0}
											open={open}
											onToggle={() => toggle(s.key)}
											missingLabel={t("nMissing", {
												n: missing[s.key]?.length ?? 0,
											})}
										/>
										{open && (
											<div className="grid grid-cols-1 gap-x-10 px-4 pb-3 lg:grid-cols-2 lg:divide-x lg:divide-[#E8EAE9]">
												<div>{left.map(renderField)}</div>
												<div className="lg:pl-10">{right.map(renderField)}</div>
											</div>
										)}
									</div>
								);
							})}

							{filter !== "missing" && (
								<>
									<TableSection
										refCb={(el) => (sectionRefs.current.certificates = el)}
										title={TABLE_SECTIONS[0].label[lang]}
										open={!collapsed.has("certificates")}
										onToggle={() => toggle("certificates")}>
										<CertificatesTable
											items={certificates}
											onUpload={() => onUpload("certificate")}
										/>
									</TableSection>
									<TableSection
										refCb={(el) => (sectionRefs.current.documents = el)}
										title={TABLE_SECTIONS[1].label[lang]}
										open={!collapsed.has("documents")}
										onToggle={() => toggle("documents")}>
										<DocumentsTable
											items={docs}
											onUpload={() => onUpload("document")}
										/>
									</TableSection>
									<TableSection
										refCb={(el) => (sectionRefs.current.history = el)}
										title={TABLE_SECTIONS[2].label[lang]}
										open={!collapsed.has("history")}
										onToggle={() => toggle("history")}>
										<HistoryTable items={sortedHistory} />
									</TableSection>
								</>
							)}
						</div>

						{isEditing && (
							<div className="sticky bottom-0 mt-4 flex justify-end gap-3 border-t border-[#E8EAE9] bg-white py-3">
								<Button
									variant="outline"
									onClick={cancel}>
									{t("cancel")}
								</Button>
								<Tooltip>
									<TooltipTrigger asChild>
										<span>
											<Button
												disabled={saving || Object.keys(changes).length === 0}
												onClick={save}
												className="bg-[#1C6D2C] text-white hover:bg-[#165A24] disabled:bg-[#C1C4C2]">
												{t("saveChanges")}
											</Button>
										</span>
									</TooltipTrigger>
									{Object.keys(changes).length === 0 ? (
										<TooltipContent>{t("changeToSave")}</TooltipContent>
									) : null}
								</Tooltip>
							</div>
						)}
					</div>
				)}
			</section>
		</TooltipProvider>
	);
}

function SectionHeader({
	title,
	missing,
	open,
	onToggle,
	missingLabel,
}: {
	title: string;
	missing: number;
	open: boolean;
	onToggle: () => void;
	missingLabel: string;
}) {
	return (
		<button
			type="button"
			onClick={onToggle}
			className="flex w-full items-center justify-between px-4 py-3 text-left">
			<span className="font-semibold text-[#0F1912]">
				{title}
				{missing > 0 && (
					<span className="ml-2 text-sm font-normal text-[#C62828]">
						{missingLabel}
					</span>
				)}
			</span>
			<ChevronDown
				className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`}
			/>
		</button>
	);
}

function TableSection({
	title,
	open,
	onToggle,
	refCb,
	children,
}: {
	title: string;
	open: boolean;
	onToggle: () => void;
	refCb: (el: HTMLElement | null) => void;
	children: React.ReactNode;
}) {
	return (
		<div
			ref={refCb}
			className="scroll-mt-16 rounded-md border border-[#E8EAE9]">
			<SectionHeader
				title={title}
				missing={0}
				open={open}
				onToggle={onToggle}
				missingLabel=""
			/>
			{open && <div className="px-4 pb-4">{children}</div>}
		</div>
	);
}

/** WO type, status and completed date are not in /asset/getHoseHistory yet
 *  (BE needed); type falls back to the description. */
function woType(description: string) {
	const d = description.toLowerCase();
	if (d.includes("trykk") || d.includes("pressure")) return "Pressure test";
	if (d.includes("bytt") || d.includes("replace") || d.includes("utskift"))
		return "Hose replacement";
	if (d.includes("insp")) return "Inspection";
	return "—";
}

function historyRank(h: HoseHistoryItem) {
	const ext = h as HoseHistoryItem & {
		woStatus?: string;
		completedAt?: string;
	};
	if (ext.woStatus && /progress|pågår|in progress/i.test(ext.woStatus))
		return Number.MAX_SAFE_INTEGER;
	const done = Date.parse(ext.completedAt ?? "");
	if (!Number.isNaN(done)) return done;
	return h.workOrderNumber ?? 0;
}

function woNo(value: string | number) {
	const text = String(value ?? "");
	if (!text) return "—";
	return /^wo-/i.test(text) ? text : `WO-${text}`;
}

function isToday(value: FieldValue) {
	if (!value) return false;
	const d = new Date(String(value));
	if (Number.isNaN(d.getTime())) return false;
	const now = new Date();
	return (
		d.getFullYear() === now.getFullYear() &&
		d.getMonth() === now.getMonth() &&
		d.getDate() === now.getDate()
	);
}

function overdueMonths(value: FieldValue) {
	if (!value) return 0;
	const d = new Date(String(value));
	if (Number.isNaN(d.getTime()) || d.getTime() >= Date.now()) return 0;
	const now = new Date();
	return Math.max(
		1,
		(now.getFullYear() - d.getFullYear()) * 12 + (now.getMonth() - d.getMonth()),
	);
}

function FieldBadge({
	text,
	tone,
}: {
	text: string;
	tone: "red" | "yellow";
}) {
	return (
		<span
			className={`ml-auto shrink-0 rounded px-1.5 py-0.5 text-xs ${
				tone === "red"
					? "bg-[#FDECEC] text-[#C62828]"
					: "bg-[#FEF3C7] text-[#8A6D00]"
			}`}>
			{text}
		</span>
	);
}

function HistoryTable({ items }: { items: HoseHistoryItem[] }) {
	const t = useTranslations("HoseRecord.history");
	return (
		<div>
			<p className="mb-3 text-sm text-[#5A615D]">{t("intro")}</p>
			<table className="w-full text-sm">
				<thead className="text-left text-[#5A615D]">
					<tr className="border-b border-[#E8EAE9]">
						<th className="py-2 font-medium">{t("woNo")}</th>
						<th className="py-2 font-medium">{t("woDescription")}</th>
						<th className="py-2 font-medium">{t("woType")}</th>
						<th className="py-2 font-medium">{t("woStatus")}</th>
						<th className="py-2 font-medium">{t("completed")}</th>
					</tr>
				</thead>
				<tbody>
					{items.length === 0 && (
						<tr>
							<td
								colSpan={5}
								className="py-4 text-[#5A615D]">
								{t("empty")}
							</td>
						</tr>
					)}
					{items.map((h) => {
						const ext = h as HoseHistoryItem & {
							woType?: string;
							woStatus?: string;
							completedAt?: string;
						};
						const status = ext.woStatus;
						return (
							<tr
								key={h.workOrderId}
								className="border-b border-[#E8EAE9]">
								<td className="py-2">{woNo(h.workOrderNumber)}</td>
								<td className="py-2">{h.description || "—"}</td>
								<td className="py-2">
									{ext.woType ?? woType(h.description ?? "")}
								</td>
								<td className="py-2">
									{status ? (
										<span
											className={`rounded px-2 py-0.5 text-xs ${
												/complete|ferdig/i.test(status)
													? "bg-[#DCF7E0] text-[#1C6D2C]"
													: "bg-[#FEF3C7] text-[#8A6D00]"
											}`}>
											{/complete|ferdig/i.test(status)
												? t("completedStatus")
												: t("inProgress")}
										</span>
									) : (
										"—"
									)}
								</td>
								<td className="py-2">{formatDate(ext.completedAt)}</td>
							</tr>
						);
					})}
				</tbody>
			</table>
		</div>
	);
}

function HoseTypeDetails({
	details,
	label,
}: {
	details: GetAssetsResponse;
	label: string;
}) {
	const d = details.hoseData;
	const t = useTranslations("HoseRecord");
	return (
		<Tooltip>
			<TooltipTrigger asChild>
				<span
					className="ml-2 shrink-0 text-xs text-[#0B6B34] underline"
					onClick={(e) => e.stopPropagation()}>
					{label}
				</span>
			</TooltipTrigger>
			<TooltipContent>
				<div className="space-y-0.5 text-xs">
					<p>
						{t("hoseType.material")}:{" "}
						{details.hoseLine?.constructionType?.constructionType ?? "—"}
					</p>
					<p>
						{t("hoseType.dimension")}: {d.hoseDimension?.hoseDimension ?? "—"}
					</p>
					<p>
						{t("hoseType.type")}: {d.type?.typeName ?? "—"}
					</p>
					<p>
						{t("hoseType.maxPressure")}: {d.wpBar ? `${d.wpBar} bar` : "—"}
					</p>
				</div>
			</TooltipContent>
		</Tooltip>
	);
}
