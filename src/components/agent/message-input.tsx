"use client";

import { useRef, useState, type KeyboardEvent } from "react";

import { AttachmentChip } from "@/components/agent/attachment-chip";
import { Button } from "@/components/ui/button";
import { useAgentAttachments } from "@/hooks/useAgentAttachments";
import { AGENT_ATTACHMENT_ACCEPT } from "@/services/agent-attachments.service";
import { Paperclip, Square } from "lucide-react";

interface MessageInputProps {
	onSend: (content: string, attachmentIds?: number[]) => void;
	onStop: () => void;
	isStreaming: boolean;
	disabled?: boolean;
}

const MAX_CONTENT = 8000;

export function MessageInput({
	onSend,
	onStop,
	isStreaming,
	disabled,
}: MessageInputProps) {
	const [value, setValue] = useState("");
	const attachments = useAgentAttachments();
	const fileInputRef = useRef<HTMLInputElement>(null);

	// Disallow send while any attachment is still uploading/scanning —
	// otherwise the BE would see a `pending_scan` id and reject the turn.
	// An entry with an upload error is OK to send without it (the chip
	// just needs to be removed first, which we also enforce).
	const hasPending = attachments.slots.some(
		(s) => !s.uploadError && s.attachment?.status !== "ready",
	);
	const canSend =
		!disabled &&
		!isStreaming &&
		value.trim().length > 0 &&
		!hasPending &&
		!attachments.hasBlockingError;

	const handleSend = () => {
		if (!canSend) return;
		onSend(value, attachments.readyIds);
		setValue("");
		// After the stream kicks off, BE owns the attachment lifecycle for
		// that turn — delete calls would 400 (already associated), so just
		// clear state locally.
		attachments.clear();
	};

	const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
		// Enter sends; Shift+Enter inserts a newline.
		if (e.key === "Enter" && !e.shiftKey) {
			e.preventDefault();
			handleSend();
		}
	};

	const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
		if (e.target.files) {
			attachments.addFiles(e.target.files);
			// Reset so re-selecting the same filename still fires `change`.
			e.target.value = "";
		}
	};

	return (
		<div className="border-t border-[#E8EAE9] bg-white p-4">
			{attachments.slots.length > 0 && (
				<div className="mb-2 flex flex-wrap gap-2">
					{attachments.slots.map((slot) => (
						<AttachmentChip
							key={slot.localId}
							slot={slot}
							onRemove={() => void attachments.remove(slot.localId)}
						/>
					))}
				</div>
			)}
			<div className="flex gap-2">
				<input
					ref={fileInputRef}
					type="file"
					multiple
					accept={AGENT_ATTACHMENT_ACCEPT}
					className="hidden"
					onChange={handleFileChange}
				/>
				<Button
					type="button"
					variant="outline"
					size="sm"
					onClick={() => fileInputRef.current?.click()}
					disabled={disabled || isStreaming}
					aria-label="Legg til vedlegg"
					className="h-auto self-stretch border-[#C1C4C2] px-3">
					<Paperclip className="h-4 w-4" />
				</Button>
				<textarea
					value={value}
					onChange={(e) => setValue(e.target.value.slice(0, MAX_CONTENT))}
					onKeyDown={handleKeyDown}
					placeholder="Spør om bestillinger, varer eller statistikk..."
					disabled={disabled}
					rows={2}
					className="flex-1 resize-none rounded-md border border-[#8A8F8C] bg-[#F8F9F8] px-3 py-2 text-sm text-[#0F1912] placeholder:text-[#5A615D] focus:border-[#009640] focus:outline-none focus:ring-1 focus:ring-[#009640] disabled:cursor-not-allowed disabled:opacity-60"
				/>
				{isStreaming ? (
					<Button
						type="button"
						variant="outline"
						size="sm"
						onClick={onStop}
						className="h-auto self-stretch border-[#C1C4C2]">
						<Square className="h-4 w-4" />
						Stopp
					</Button>
				) : (
					<Button
						type="button"
						variant="default"
						size="sm"
						onClick={handleSend}
						disabled={!canSend}
						className="h-auto self-stretch">
						Send
					</Button>
				)}
			</div>
			{value.length > MAX_CONTENT * 0.9 && (
				<p className="mt-1 text-right text-xs text-[#5A615D]">
					{value.length} / {MAX_CONTENT}
				</p>
			)}
			{hasPending && (
				<p className="mt-1 text-xs text-[#5A615D]">
					Venter på virusskanning …
				</p>
			)}
		</div>
	);
}
