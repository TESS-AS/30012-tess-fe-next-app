/**
 * Shapes for the AI agent chat (BE endpoints under /agent/*).
 *
 * The streaming endpoint `POST /agent/conversation` emits named SSE events;
 * the non-streaming CRUD endpoints return plain JSON. BE source lives in
 * 30011-TESS-APIproxy-ts `src/features/agent/`.
 */

export type AgentRole = "user" | "assistant";

/** Claude-style content block, as stored in `agent_message.content`. */
export type AgentContentBlock =
	| { type: "text"; text: string }
	| { type: "tool_use"; id: string; name: string; input: unknown }
	| {
			type: "tool_result";
			tool_use_id: string;
			content: string | unknown;
			is_error?: boolean;
	  };

export interface AgentConversation {
	conversationId: number;
	userId: number;
	title: string | null;
	keep?: boolean;
	createdAt: string;
	updatedAt: string;
}

export interface AgentMessage {
	messageId: number;
	conversationId: number;
	role: AgentRole;
	content: AgentContentBlock[];
	createdAt: string;
}

/** Vega-lite chart spec shipped by the `render_chart` tool via a toolCall
 *  event's `ui.chart`. BE strips remote loaders + AJV-validates against the
 *  vega-lite v5 schema before emitting, so the FE can trust the shape. */
export interface AgentChart {
	kind: "vega-lite";
	datasetId: number;
	title: string | null;
	spec: Record<string, unknown>;
}

/** Discriminated union of SSE events from `POST /agent/conversation`. See
 *  `postAgentMessageController.ts` + `postAgentMessageModel.ts` in BE. */
export type AgentSseEvent =
	| { event: "conversation"; data: { conversationId: number } }
	| { event: "text"; data: { delta: string } }
	| {
			event: "toolCall";
			data: {
				tool: string;
				status: "running" | "done" | "failed";
				ui?: { chart?: AgentChart; [k: string]: unknown };
			};
	  }
	| {
			event: "dataset";
			data: {
				datasetId: number;
				rows: Record<string, unknown>[];
				[k: string]: unknown;
			};
	  }
	| {
			event: "confirmRequired";
			data: {
				actionId: number;
				tool: string;
				preview: Record<string, unknown>;
				expiresAt: string;
			};
	  }
	| { event: "error"; data: { message: string } }
	| {
			event: "done";
			data: { stopReason: "end_turn" | "awaitingConfirmation" };
	  };

/** FE-side chat timeline item — what the message list actually renders. We
 *  derive these from a mix of live SSE events and the stored history on
 *  conversation load. */
export type ChatTimelineItem =
	| { kind: "user-text"; id: string; text: string }
	| {
			kind: "assistant-text";
			id: string;
			text: string;
			streaming?: boolean;
	  }
	| {
			kind: "tool";
			id: string;
			tool: string;
			status: "running" | "done" | "failed";
	  }
	| {
			kind: "chart";
			id: string;
			datasetId: number;
			title: string | null;
			spec: Record<string, unknown>;
	  }
	| {
			kind: "confirm";
			id: string;
			actionId: number;
			tool: string;
			preview: Record<string, unknown>;
			expiresAt: string;
	  }
	| { kind: "error"; id: string; message: string };

export interface PostAgentMessagePayload {
	content: string;
	conversationId?: number | null;
	clientMessageId?: string | null;
}
