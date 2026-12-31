import type { AgentAttachment } from "@/types/agent.types";
import type { AxiosResponse } from "axios";

import axiosClient from "./axiosClient";

/** BE contract: 30011-TESS-APIproxy-ts `src/features/agent/agentSwagger.ts`
 *  (as of 2026-12-29). Per the swagger notes:
 *    - Only one file per request (multipart/form-data, field "file").
 *    - Supported MIME: xlsx, docx, pptx, pdf, csv, txt, json, png,
 *      jpg/jpeg, webp.
 *    - Max size 10 MiB (10,485,760 bytes).
 *    - Unattached files expire after 24 hours.
 *    - PunchOut users get 403. Rejected 403 responses leave the
 *      attachment in rejected/failed/expired terminal states. */

export const AGENT_ATTACHMENT_MAX_BYTES = 10 * 1024 * 1024;

/** MIME types the BE accepts, usable directly in <input accept>. */
export const AGENT_ATTACHMENT_ACCEPT = [
	".xlsx",
	".docx",
	".pptx",
	".pdf",
	".csv",
	".txt",
	".json",
	".png",
	".jpg",
	".jpeg",
	".webp",
].join(",");

interface AttachmentEnvelope {
	success: boolean;
	attachment: AgentAttachment;
}

/** POST /agent/attachments — upload a single file. Returns the created
 *  attachment metadata; status starts at `pending_scan` while Defender
 *  scans it. */
export async function uploadAgentAttachment(
	file: File,
	signal?: AbortSignal,
): Promise<AgentAttachment> {
	const form = new FormData();
	form.append("file", file);
	const response: AxiosResponse<AttachmentEnvelope> = await axiosClient.post(
		"/agent/attachments",
		form,
		{
			signal,
			// Let the browser fill in the multipart boundary. If we leave the
			// axios default Content-Type: application/json in place, BE's
			// multer parser 400s.
			headers: { "Content-Type": "multipart/form-data" },
		},
	);
	return response.data.attachment;
}

/** GET /agent/attachments/:attachmentId — poll for status transitions
 *  (pending_scan → ready | rejected | failed). Returns null on 404
 *  (attachment deleted, expired or belongs to another user — BE returns
 *  the same shape for all three per the swagger). */
export async function getAgentAttachment(
	attachmentId: string,
): Promise<AgentAttachment | null> {
	try {
		const response: AxiosResponse<AttachmentEnvelope> = await axiosClient.get(
			`/agent/attachments/${attachmentId}`,
		);
		return response.data.attachment;
	} catch (error) {
		console.error(`Error fetching /agent/attachments/${attachmentId}:`, error);
		return null;
	}
}

/** DELETE /agent/attachments/:attachmentId — soft-delete an attachment
 *  before it's been submitted with a message. Idempotent per swagger
 *  (repeated DELETEs return success). Resolves `true` on 2xx, `false`
 *  on any error so the caller can keep the chip visible with an error
 *  marker. */
export async function deleteAgentAttachment(
	attachmentId: string,
): Promise<boolean> {
	try {
		await axiosClient.delete(`/agent/attachments/${attachmentId}`);
		return true;
	} catch (error) {
		console.error(`Error deleting /agent/attachments/${attachmentId}:`, error);
		return false;
	}
}
