import { baseURL } from "@/lib/axiosConfig";
import type {
	AgentConversation,
	AgentMessage,
	AgentSseEvent,
	PostAgentMessagePayload,
} from "@/types/agent.types";

import axiosClient from "./axiosClient";

/**
 * Agent chat service.
 *
 * `/agent/conversation` is an SSE endpoint — we hand-roll fetch() +
 * ReadableStream since native EventSource can't carry our auth cookie across
 * the same contract that axios uses (credentials: include). The CRUD
 * endpoints go through the normal axios client.
 *
 * BE contract: 30011-TESS-APIproxy-ts `src/features/agent/`.
 */

export interface StreamAgentMessageOptions {
	content: string;
	conversationId?: number | null;
	clientMessageId?: string | null;
	/** IDs of `ready` attachments uploaded via POST /agent/attachments.
	 *  Forwarded to BE verbatim; BE wiring on the send-message controller
	 *  is the pending piece — the FE sends this now so the flow is
	 *  end-to-end the moment BE picks it up. */
	attachmentIds?: number[];
	onEvent: (event: AgentSseEvent) => void;
	signal?: AbortSignal;
}

/** Parse SSE on-the-fly from a UTF-8 chunk stream. Yields one event per
 *  `\n\n`-terminated frame; a frame has an optional `event: NAME` line and
 *  one or more `data: …` lines (comment lines starting with `:` are skipped,
 *  which also covers BE's 15s keep-alive pings). */
async function* parseSseStream(
	stream: ReadableStream<Uint8Array>,
): AsyncGenerator<{ name: string; data: string }> {
	const reader = stream.getReader();
	const decoder = new TextDecoder("utf-8");
	let buffer = "";

	try {
		while (true) {
			const { value, done } = await reader.read();
			if (done) break;
			buffer += decoder.decode(value, { stream: true });

			let sep: number;
			while ((sep = buffer.indexOf("\n\n")) !== -1) {
				const frame = buffer.slice(0, sep);
				buffer = buffer.slice(sep + 2);

				let name = "message";
				const dataLines: string[] = [];
				for (const line of frame.split("\n")) {
					if (!line || line.startsWith(":")) continue;
					if (line.startsWith("event:")) name = line.slice(6).trim();
					else if (line.startsWith("data:")) dataLines.push(line.slice(5).trim());
				}
				if (dataLines.length > 0) yield { name, data: dataLines.join("\n") };
			}
		}
	} finally {
		reader.releaseLock();
	}
}

export async function streamAgentMessage({
	content,
	conversationId = null,
	clientMessageId = null,
	attachmentIds,
	onEvent,
	signal,
}: StreamAgentMessageOptions): Promise<void> {
	const body: PostAgentMessagePayload = {
		content,
		conversationId,
		clientMessageId,
		...(attachmentIds && attachmentIds.length > 0
			? { attachmentIds }
			: {}),
	};

	const response = await fetch(`${baseURL}/agent/conversation`, {
		method: "POST",
		credentials: "include",
		headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
		body: JSON.stringify(body),
		signal,
	});

	if (!response.ok) {
		// BE uses 401/403/404/400 for pre-stream validation (see controller).
		const detail = await response.text().catch(() => "");
		throw new Error(
			`Agent stream failed: ${response.status}${detail ? ` — ${detail}` : ""}`,
		);
	}
	if (!response.body) throw new Error("Agent stream returned no body");

	for await (const frame of parseSseStream(response.body)) {
		let parsed: unknown;
		try {
			parsed = JSON.parse(frame.data);
		} catch {
			// Malformed data line — skip rather than crash the whole stream.
			continue;
		}
		onEvent({ event: frame.name, data: parsed } as AgentSseEvent);
	}
}

export async function listAgentConversations(): Promise<AgentConversation[]> {
	const { data } = await axiosClient.get<{ conversations: AgentConversation[] }>(
		"/agent/conversations",
	);
	return data.conversations ?? [];
}

export async function getAgentConversation(
	conversationId: number,
): Promise<{ conversation: AgentConversation; messages: AgentMessage[] }> {
	const { data } = await axiosClient.get<{
		conversation: AgentConversation;
		messages: AgentMessage[];
	}>(`/agent/conversations/${conversationId}`);
	return data;
}

export async function patchAgentConversation(
	conversationId: number,
	payload: { title?: string | null; keep?: boolean },
): Promise<AgentConversation> {
	const { data } = await axiosClient.patch<{ conversation: AgentConversation }>(
		`/agent/conversations/${conversationId}`,
		payload,
	);
	return data.conversation;
}

export async function deleteAgentConversation(
	conversationId: number,
): Promise<void> {
	await axiosClient.delete(`/agent/conversations/${conversationId}`);
}

/** Approve a write-tool action the model proposed via a `confirmRequired`
 *  SSE event. BE has the full args + context cached in the
 *  `agent_pending_action` row keyed by `actionId` (5-min TTL from issue). */
export async function confirmAgentAction(actionId: number): Promise<void> {
	await axiosClient.post(`/agent/actions/${actionId}/confirm`);
}

/** Reject a proposed write-tool action. BE drops the pending row and the
 *  model is informed on the next turn. */
export async function cancelAgentAction(actionId: number): Promise<void> {
	await axiosClient.post(`/agent/actions/${actionId}/cancel`);
}
