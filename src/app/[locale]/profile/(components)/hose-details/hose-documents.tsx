"use client";

import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import {
	type HoseDocument,
	uploadHoseDocument,
} from "@/services/assets.service";
import { Download, FileText, Printer, Upload } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "react-toastify";

import { formatDate } from "./hose-top-card";

/**
 * AB#4310 3.4 Hose details – certificates and documents, incl. upload.
 * Data comes from the proposed GET /asset/getHoseDocuments (BE needed).
 */
const DOC_TYPES = [
	"Certificate",
	"Drawing",
	"Inspection report",
	"Data sheet",
	"Photo",
	"Other",
];
const CERT_TYPES = [
	"Pressure test certificate",
	"Material certificate",
	"Declaration of conformity",
	"Other",
];
const ACCEPT = ".pdf,.jpg,.jpeg,.png,.docx,.xlsx";
const MAX_BYTES = 20 * 1024 * 1024;

export function CertificatesTable({
	items,
	onUpload,
}: {
	items: HoseDocument[];
	onUpload: () => void;
}) {
	const t = useTranslations("HoseRecord.docs");
	const sorted = [...items].sort((a, b) => b.date.localeCompare(a.date));
	return (
		<div className="space-y-3">
			<table className="w-full text-sm">
				<thead className="text-left text-[#5A615D]">
					<tr className="border-b border-[#E8EAE9]">
						<th className="py-2 font-medium">{t("certNo")}</th>
						<th className="py-2 font-medium">{t("type")}</th>
						<th className="py-2 font-medium">{t("description")}</th>
						<th className="py-2 font-medium">{t("date")}</th>
						<th className="py-2" />
					</tr>
				</thead>
				<tbody>
					{sorted.length === 0 && (
						<tr>
							<td
								colSpan={5}
								className="py-4 text-[#5A615D]">
								{t("noCertificates")}
							</td>
						</tr>
					)}
					{sorted.map((c, i) => (
						<tr
							key={c.documentId}
							className="border-b border-[#E8EAE9]">
							<td className="py-2">{c.certificateNumber ?? "—"}</td>
							<td className="py-2">{c.issuer ?? "—"}</td>
							<td className="py-2">
								<a
									href={c.url}
									target="_blank"
									rel="noreferrer"
									className="text-[#0B6B34] hover:underline">
									{c.name || c.type}
								</a>
								{i === 0 && (
									<span className="ml-2 rounded bg-[#DCF7E0] px-1.5 py-0.5 text-xs text-[#1C6D2C]">
										{t("latest")}
									</span>
								)}
							</td>
							<td className="py-2">{formatDate(c.date)}</td>
							<td className="py-2 text-right">
								<Button
									variant="ghost"
									size="sm"
									onClick={() => window.open(c.url, "_blank")}>
									<Printer /> {t("printCertificate")}
								</Button>
							</td>
						</tr>
					))}
				</tbody>
			</table>
			<Button
				variant="outline"
				className="border-[#C1C4C2]"
				onClick={onUpload}>
				<Upload /> {t("uploadCertificate")}
			</Button>
		</div>
	);
}

export function DocumentsTable({
	items,
	onUpload,
}: {
	items: HoseDocument[];
	onUpload: () => void;
}) {
	const t = useTranslations("HoseRecord.docs");
	return (
		<div className="space-y-3">
			<table className="w-full text-sm">
				<thead className="text-left text-[#5A615D]">
					<tr className="border-b border-[#E8EAE9]">
						<th className="py-2 font-medium">{t("document")}</th>
						<th className="py-2 font-medium">{t("type")}</th>
						<th className="py-2 font-medium">{t("date")}</th>
						<th className="py-2 font-medium">{t("addedBy")}</th>
						<th className="py-2" />
					</tr>
				</thead>
				<tbody>
					{items.length === 0 && (
						<tr>
							<td
								colSpan={5}
								className="py-4 text-[#5A615D]">
								{t("noDocuments")}
							</td>
						</tr>
					)}
					{items.map((d) => (
						<tr
							key={d.documentId}
							className="border-b border-[#E8EAE9]">
							<td className="py-2">
								<a
									href={d.url}
									target="_blank"
									rel="noreferrer"
									className="inline-flex items-center gap-1 text-[#0B6B34] hover:underline">
									<FileText className="h-4 w-4" />
									{d.name}
								</a>
							</td>
							<td className="py-2">{d.type}</td>
							<td className="py-2">{formatDate(d.date)}</td>
							<td className="py-2">{d.addedBy ?? "—"}</td>
							<td className="py-2 text-right">
								<Button
									variant="ghost"
									size="sm"
									asChild>
									<a
										href={d.url}
										download>
										<Download /> {t("download")}
									</a>
								</Button>
							</td>
						</tr>
					))}
				</tbody>
			</table>
			<Button
				variant="outline"
				className="border-[#C1C4C2]"
				onClick={onUpload}>
				<Upload /> {t("uploadDocument")}
			</Button>
		</div>
	);
}

export function UploadDialog({
	kind,
	hexagonId,
	open,
	onOpenChange,
	onUploaded,
}: {
	kind: HoseDocument["kind"];
	hexagonId: string;
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onUploaded: () => void;
}) {
	const t = useTranslations("HoseRecord.docs");
	const inputRef = useRef<HTMLInputElement>(null);
	const [files, setFiles] = useState<File[]>([]);
	const [type, setType] = useState("");
	const [certNo, setCertNo] = useState("");
	const [busy, setBusy] = useState(false);
	const isCert = kind === "certificate";

	const addFiles = (list: FileList | null) => {
		if (!list) return;
		const ok = Array.from(list).filter((f) => f.size <= MAX_BYTES);
		if (ok.length < list.length) toast.error(t("tooLarge"));
		setFiles(isCert ? ok.slice(0, 1) : [...files, ...ok]);
	};

	const reset = () => {
		setFiles([]);
		setType("");
		setCertNo("");
	};

	const canSubmit = files.length > 0 && !!type && (!isCert || !!certNo.trim());

	const submit = async () => {
		setBusy(true);
		try {
			await uploadHoseDocument(hexagonId, kind, files, {
				type,
				certificateNumber: isCert ? certNo.trim() : undefined,
			});
			toast.success(t("uploaded"));
			reset();
			onOpenChange(false);
			onUploaded();
		} catch {
			toast.error(t("uploadFailed"));
		} finally {
			setBusy(false);
		}
	};

	return (
		<Dialog
			open={open}
			onOpenChange={(o) => {
				if (!o) reset();
				onOpenChange(o);
			}}>
			<DialogContent className="max-w-[520px]">
				<DialogHeader>
					<DialogTitle>
						{isCert ? t("uploadCertificate") : t("uploadDocument")}
					</DialogTitle>
				</DialogHeader>
				<div
					onDragOver={(e) => e.preventDefault()}
					onDrop={(e) => {
						e.preventDefault();
						addFiles(e.dataTransfer.files);
					}}
					className="rounded-md border border-dashed border-[#C1C4C2] bg-[#F8F9F8] p-6 text-center text-sm">
					<p>
						{t("dropHint")}{" "}
						<button
							type="button"
							className="text-[#0B6B34] underline"
							onClick={() => inputRef.current?.click()}>
							{t("browse")}
						</button>
					</p>
					<p className="mt-1 text-xs text-[#5A615D]">{t("fileHint")}</p>
					<input
						ref={inputRef}
						type="file"
						hidden
						accept={ACCEPT}
						multiple={!isCert}
						onChange={(e) => addFiles(e.target.files)}
					/>
					{files.length > 0 && (
						<ul className="mt-3 text-left text-sm">
							{files.map((f) => (
								<li key={f.name}>{f.name}</li>
							))}
						</ul>
					)}
				</div>
				{isCert && (
					<label className="block text-sm">
						{t("certNo")} *
						<Input
							value={certNo}
							onChange={(e) => setCertNo(e.target.value)}
							className="mt-1"
						/>
					</label>
				)}
				<label className="block text-sm">
					{isCert ? t("certType") : t("docType")} *
					<Select
						value={type}
						onValueChange={setType}>
						<SelectTrigger className="mt-1">
							<SelectValue placeholder={t("choose")} />
						</SelectTrigger>
						<SelectContent>
							{(isCert ? CERT_TYPES : DOC_TYPES).map((o) => (
								<SelectItem
									key={o}
									value={o}>
									{o}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
				</label>
				<DialogFooter>
					<Button
						variant="outline"
						onClick={() => onOpenChange(false)}>
						{t("cancel")}
					</Button>
					<Button
						disabled={!canSubmit || busy}
						onClick={submit}
						className="bg-[#1C6D2C] text-white hover:bg-[#165A24]">
						{isCert ? t("uploadCertificate") : t("uploadDocument")}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
