"use client";

import type { AttachmentSlot } from "@/hooks/useAgentAttachments";
import { cn } from "@/lib/utils";
import {
	AlertCircle,
	CheckCircle2,
	FileText,
	Loader2,
	X,
} from "lucide-react";

interface AttachmentChipProps {
	slot: AttachmentSlot;
	onRemove: () => void;
}

/** One attachment chip above the message input. Visual state tracks the
 *  BE lifecycle: `pending_scan` → spinner + "Skanner…", `ready` → green
 *  check, `rejected`/`failed`/`expired`/uploadError → red + reason. */
export function AttachmentChip({ slot, onRemove }: AttachmentChipProps) {
	const { filename, fileSizeBytes, attachment, uploadError } = slot;
	const status = uploadError ? "error" : (attachment?.status ?? "uploading");

	const palette = (() => {
		switch (status) {
			case "ready":
				return "border-[#005222] bg-[#F0FAF4] text-[#005222]";
			case "rejected":
			case "failed":
			case "expired":
			case "error":
				return "border-[#9B1C1C] bg-[#FEF5F5] text-[#9B1C1C]";
			default:
				return "border-[#8A8F8C] bg-[#F8F9F8] text-[#5A615D]";
		}
	})();

	const label = (() => {
		if (uploadError) return uploadError;
		switch (attachment?.status) {
			case "uploading":
				return "Laster opp…";
			case "pending_scan":
				return "Skanner…";
			case "ready":
				return formatBytes(fileSizeBytes);
			case "rejected":
				return "Avvist (virus funnet)";
			case "failed":
				return "Opplasting feilet";
			case "expired":
				return "Utløpt";
			default:
				return "Laster opp…";
		}
	})();

	const icon = (() => {
		switch (status) {
			case "ready":
				return <CheckCircle2 className="h-3.5 w-3.5" />;
			case "rejected":
			case "failed":
			case "expired":
			case "error":
				return <AlertCircle className="h-3.5 w-3.5" />;
			case "pending_scan":
			case "uploading":
				return <Loader2 className="h-3.5 w-3.5 animate-spin" />;
			default:
				return <FileText className="h-3.5 w-3.5" />;
		}
	})();

	return (
		<div
			className={cn(
				"inline-flex max-w-xs items-center gap-1.5 rounded-md border px-2 py-1 text-xs",
				palette,
			)}>
			{icon}
			<span
				className="truncate font-medium"
				title={filename}>
				{filename}
			</span>
			<span className="shrink-0 text-[10px] opacity-80">{label}</span>
			<button
				type="button"
				onClick={onRemove}
				aria-label={`Fjern ${filename}`}
				className="ml-0.5 rounded-sm hover:bg-black/10">
				<X
					className="h-3 w-3"
					strokeWidth={3}
				/>
			</button>
		</div>
	);
}

function formatBytes(bytes: number): string {
	if (bytes < 1024) return `${bytes} B`;
	if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
	return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
