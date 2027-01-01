"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import {
	AGENT_ATTACHMENT_MAX_BYTES,
	deleteAgentAttachment,
	getAgentAttachment,
	uploadAgentAttachment,
} from "@/services/agent-attachments.service";
import type { AgentAttachment, AgentAttachmentStatus } from "@/types/agent.types";

/** How often we re-ask BE for the current attachment's scanning status
 *  while it's still `pending_scan` or `uploading`. 2s matches the pace
 *  the Defender swagger example implies without flooding BE. */
const POLL_INTERVAL_MS = 2000;

/** Transient statuses the hook keeps polling for. Terminal statuses
 *  (ready / rejected / failed / expired) stop the loop. */
const PENDING_STATUSES: AgentAttachmentStatus[] = ["uploading", "pending_scan"];

/** One upload-attempt entry the UI renders as a chip. We keep rejected +
 *  failed entries around so the user sees why the file didn't attach. */
export interface AttachmentSlot {
	/** Local id — filename + timestamp — used until BE assigns `attachmentId`
	 *  (and for failed uploads that never got one). */
	localId: string;
	filename: string;
	fileSizeBytes: number;
	/** `undefined` while the initial POST is in flight. */
	attachment?: AgentAttachment;
	/** Set when the POST itself failed (network / 4xx / 413 / 415 / 429). */
	uploadError?: string;
}

export interface UseAgentAttachmentsResult {
	slots: AttachmentSlot[];
	/** IDs of attachments the send-message call should include — only
	 *  `ready`-status entries qualify. */
	readyIds: number[];
	/** Any upload or BE 4xx/5xx issue with at least one chip. */
	hasBlockingError: boolean;
	addFiles: (files: FileList | File[]) => void;
	remove: (localId: string) => Promise<void>;
	/** Clears everything from local state WITHOUT calling DELETE. Use after
	 *  a successful send — BE now owns the attachment lifecycle for that
	 *  message, calling DELETE would 400 (already associated). */
	clear: () => void;
}

/** Manages the attachment chips in the message input: upload → poll for
 *  Defender scan → ready / rejected. Delete removes before the message
 *  is sent; after a successful send the caller invokes `clear()`. */
export function useAgentAttachments(): UseAgentAttachmentsResult {
	const [slots, setSlots] = useState<AttachmentSlot[]>([]);
	const pollTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

	const stopPolling = useCallback((attachmentId: string) => {
		const t = pollTimers.current.get(attachmentId);
		if (t) {
			clearTimeout(t);
			pollTimers.current.delete(attachmentId);
		}
	}, []);

	const schedulePoll = useCallback(
		(attachmentId: string) => {
			stopPolling(attachmentId);
			const timer = setTimeout(async () => {
				const fresh = await getAgentAttachment(attachmentId);
				if (!fresh) {
					// 404 → treat as expired/deleted so the chip surfaces the state.
					setSlots((prev) =>
						prev.map((s) =>
							s.attachment?.attachmentId === attachmentId
								? {
										...s,
										attachment: s.attachment
											? { ...s.attachment, status: "expired" }
											: undefined,
									}
								: s,
						),
					);
					return;
				}
				setSlots((prev) =>
					prev.map((s) =>
						s.attachment?.attachmentId === attachmentId
							? { ...s, attachment: fresh }
							: s,
					),
				);
				if (PENDING_STATUSES.includes(fresh.status)) {
					schedulePoll(attachmentId);
				}
			}, POLL_INTERVAL_MS);
			pollTimers.current.set(attachmentId, timer);
		},
		[stopPolling],
	);

	// Clean up any outstanding poll timers on unmount.
	useEffect(() => {
		const timers = pollTimers.current;
		return () => {
			timers.forEach((t) => clearTimeout(t));
			timers.clear();
		};
	}, []);

	const addFiles = useCallback(
		(input: FileList | File[]) => {
			const files = Array.from(input);
			for (const file of files) {
				const localId = `${file.name}-${Date.now()}-${Math.random()
					.toString(36)
					.slice(2, 8)}`;
				if (file.size > AGENT_ATTACHMENT_MAX_BYTES) {
					// Fail fast locally — BE would return 413 anyway and this
					// saves a round-trip + keeps the error message readable.
					setSlots((prev) => [
						...prev,
						{
							localId,
							filename: file.name,
							fileSizeBytes: file.size,
							uploadError: "Filen er større enn 10 MiB.",
						},
					]);
					continue;
				}
				setSlots((prev) => [
					...prev,
					{ localId, filename: file.name, fileSizeBytes: file.size },
				]);
				void (async () => {
					try {
						const attachment = await uploadAgentAttachment(file);
						setSlots((prev) =>
							prev.map((s) =>
								s.localId === localId ? { ...s, attachment } : s,
							),
						);
						if (PENDING_STATUSES.includes(attachment.status)) {
							schedulePoll(attachment.attachmentId);
						}
					} catch (e) {
						const message = e instanceof Error ? e.message : String(e);
						setSlots((prev) =>
							prev.map((s) =>
								s.localId === localId ? { ...s, uploadError: message } : s,
							),
						);
					}
				})();
			}
		},
		[schedulePoll],
	);

	const remove = useCallback(
		async (localId: string) => {
			const target = slots.find((s) => s.localId === localId);
			if (target?.attachment?.attachmentId) {
				stopPolling(target.attachment.attachmentId);
				await deleteAgentAttachment(target.attachment.attachmentId);
			}
			setSlots((prev) => prev.filter((s) => s.localId !== localId));
		},
		[slots, stopPolling],
	);

	const clear = useCallback(() => {
		pollTimers.current.forEach((t) => clearTimeout(t));
		pollTimers.current.clear();
		setSlots([]);
	}, []);

	const readyIds = slots
		.map((s) => s.attachment)
		.filter((a): a is AgentAttachment => a?.status === "ready")
		.map((a) => Number(a.attachmentId));

	const hasBlockingError = slots.some(
		(s) =>
			s.uploadError ||
			s.attachment?.status === "rejected" ||
			s.attachment?.status === "failed" ||
			s.attachment?.status === "expired",
	);

	return { slots, readyIds, hasBlockingError, addFiles, remove, clear };
}
