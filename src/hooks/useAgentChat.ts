"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import {
	cancelAgentAction,
	confirmAgentAction,
	getAgentConversation,
	streamAgentMessage,
} from "@/services/agent.service";
import type {
	AgentMessage,
	AgentSseEvent,
	ChatTimelineItem,
} from "@/types/agent.types";

/**
 * Chat state machine for the AI agent.
 *
 * Owns:
 *   - The timeline (what MessageList renders).
 *   - A dataset cache keyed by datasetId so ChartMessage can resolve the
 *     rows that go into its vega-lite spec.
 *   - The current conversation id (auto-adopts BE's new id on first `conversation` SSE event).
 *   - An AbortController so the Stop button can tear down the stream.
 */

interface UseAgentChatOptions {
	initialConversationId?: number | null;
}

interface UseAgentChatResult {
	conversationId: number | null;
	timeline: ChatTimelineItem[];
	datasets: Record<number, Record<string, unknown>[]>;
	isStreaming: boolean;
	error: string | null;
	sendMessage: (content: string, attachmentIds?: number[]) => Promise<void>;
	stop: () => void;
	loadConversation: (id: number) => Promise<void>;
	reset: () => void;
	confirmAction: (confirmItemId: string, actionId: number) => Promise<void>;
	cancelAction: (confirmItemId: string, actionId: number) => Promise<void>;
}

function nextId(prefix: string): string {
	return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

/** Collapse BE's conversation payload into the FE timeline. BE already
 *  flattens its raw storage into `{text, charts, tools}` per message and
 *  embeds `data.values` in each chart's spec — so replay is self-contained:
 *  no dataset cache lookup needed, every chart ships its own rows. */
function historyToTimeline(messages: AgentMessage[]): ChatTimelineItem[] {
	const out: ChatTimelineItem[] = [];
	messages.forEach((msg, msgIdx) => {
		const text = (msg.text ?? "").trim();
		if (text) {
			out.push(
				msg.role === "user"
					? { kind: "user-text", id: `h-${msgIdx}-text`, text }
					: { kind: "assistant-text", id: `h-${msgIdx}-text`, text },
			);
		}
		(msg.tools ?? []).forEach((tool, toolIdx) => {
			out.push({
				kind: "tool",
				id: `h-${msgIdx}-tool-${toolIdx}`,
				tool,
				status: "done",
			});
		});
		(msg.charts ?? []).forEach((chart, chartIdx) => {
			out.push({
				kind: "chart",
				id: `h-${msgIdx}-chart-${chartIdx}`,
				datasetId: chart.datasetId,
				title: chart.title,
				spec: chart.spec,
			});
		});
	});
	return out;
}

export function useAgentChat(
	options: UseAgentChatOptions = {},
): UseAgentChatResult {
	const [conversationId, setConversationId] = useState<number | null>(
		options.initialConversationId ?? null,
	);
	const [timeline, setTimeline] = useState<ChatTimelineItem[]>([]);
	const [datasets, setDatasets] = useState<
		Record<number, Record<string, unknown>[]>
	>({});
	const [isStreaming, setIsStreaming] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const abortRef = useRef<AbortController | null>(null);
	/** Id of the assistant-text bubble currently receiving `text` deltas.
	 *  A new bubble is created on first `text` event per turn, then re-used
	 *  for subsequent deltas. Reset on `done` / `error` or the next send. */
	const streamingBubbleIdRef = useRef<string | null>(null);

	const applyEvent = useCallback((event: AgentSseEvent) => {
		switch (event.event) {
			case "conversation":
				setConversationId(event.data.conversationId);
				break;

			case "text": {
				const delta = event.data.delta ?? "";
				if (!delta) return;
				setTimeline((prev) => {
					if (streamingBubbleIdRef.current) {
						return prev.map((item) =>
							item.kind === "assistant-text" &&
							item.id === streamingBubbleIdRef.current
								? { ...item, text: item.text + delta, streaming: true }
								: item,
						);
					}
					const id = nextId("assistant");
					streamingBubbleIdRef.current = id;
					return [
						...prev,
						{ kind: "assistant-text", id, text: delta, streaming: true },
					];
				});
				break;
			}

			case "dataset":
				setDatasets((prev) => ({
					...prev,
					[event.data.datasetId]: event.data.rows ?? [],
				}));
				break;

			case "toolCall": {
				const chart = event.data.ui?.chart;
				// Close the currently-streaming text bubble whenever a tool fires,
				// so the chart renders cleanly on its own line below.
				streamingBubbleIdRef.current = null;
				setTimeline((prev) => {
					const finalised = prev.map((item) =>
						item.kind === "assistant-text" && item.streaming
							? { ...item, streaming: false }
							: item,
					);
					if (chart) {
						return [
							...finalised,
							{
								kind: "chart",
								id: nextId("chart"),
								datasetId: chart.datasetId,
								title: chart.title,
								spec: chart.spec,
							},
						];
					}
					return [
						...finalised,
						{
							kind: "tool",
							id: nextId("tool"),
							tool: event.data.tool,
							status: event.data.status,
						},
					];
				});
				break;
			}

			case "confirmRequired":
				streamingBubbleIdRef.current = null;
				setTimeline((prev) => [
					...prev,
					{
						kind: "confirm",
						id: nextId("confirm"),
						actionId: event.data.actionId,
						tool: event.data.tool,
						preview: event.data.preview,
						expiresAt: event.data.expiresAt,
						resolution: "pending",
					},
				]);
				break;

			case "error":
				streamingBubbleIdRef.current = null;
				setError(event.data.message);
				setTimeline((prev) => [
					...prev,
					{ kind: "error", id: nextId("error"), message: event.data.message },
				]);
				break;

			case "done":
				setTimeline((prev) =>
					prev.map((item) =>
						item.kind === "assistant-text" && item.streaming
							? { ...item, streaming: false }
							: item,
					),
				);
				streamingBubbleIdRef.current = null;
				break;
		}
	}, []);

	const sendMessage = useCallback(
		async (content: string, attachmentIds?: number[]) => {
			const trimmed = content.trim();
			if (!trimmed || isStreaming) return;

			const userBubbleId = nextId("user");
			setTimeline((prev) => [
				...prev,
				{ kind: "user-text", id: userBubbleId, text: trimmed },
			]);
			setError(null);
			streamingBubbleIdRef.current = null;
			setIsStreaming(true);

			const controller = new AbortController();
			abortRef.current = controller;

			try {
				await streamAgentMessage({
					content: trimmed,
					conversationId,
					clientMessageId: userBubbleId,
					attachmentIds,
					signal: controller.signal,
					onEvent: applyEvent,
				});
			} catch (e) {
				if (controller.signal.aborted) return;
				const message = e instanceof Error ? e.message : String(e);
				setError(message);
				setTimeline((prev) => [
					...prev,
					{ kind: "error", id: nextId("error"), message },
				]);
			} finally {
				streamingBubbleIdRef.current = null;
				setIsStreaming(false);
				abortRef.current = null;
			}
		},
		[applyEvent, conversationId, isStreaming],
	);

	const stop = useCallback(() => {
		abortRef.current?.abort();
	}, []);

	const loadConversation = useCallback(async (id: number) => {
		const { conversation, messages } = await getAgentConversation(id);
		setConversationId(conversation.conversationId);
		setTimeline(historyToTimeline(messages));
		setDatasets({});
		setError(null);
	}, []);

	/** Shared confirm/cancel runner — differs only in which service call it
	 *  makes and which resolution state it transitions through. Updates the
	 *  specific confirm timeline item in-place so multiple confirmations in
	 *  the same thread don't step on each other. */
	const runActionResolution = useCallback(
		async (
			confirmItemId: string,
			actionId: number,
			mode: "confirm" | "cancel",
		) => {
			const pendingState = mode === "confirm" ? "confirming" : "cancelling";
			const doneState = mode === "confirm" ? "confirmed" : "cancelled";

			setTimeline((prev) =>
				prev.map((item) =>
					item.kind === "confirm" && item.id === confirmItemId
						? { ...item, resolution: pendingState, errorMessage: undefined }
						: item,
				),
			);

			try {
				if (mode === "confirm") await confirmAgentAction(actionId);
				else await cancelAgentAction(actionId);
				setTimeline((prev) =>
					prev.map((item) =>
						item.kind === "confirm" && item.id === confirmItemId
							? { ...item, resolution: doneState }
							: item,
					),
				);
			} catch (e) {
				const message = e instanceof Error ? e.message : String(e);
				setTimeline((prev) =>
					prev.map((item) =>
						item.kind === "confirm" && item.id === confirmItemId
							? { ...item, resolution: "error", errorMessage: message }
							: item,
					),
				);
			}
		},
		[],
	);

	const confirmAction = useCallback(
		(confirmItemId: string, actionId: number) =>
			runActionResolution(confirmItemId, actionId, "confirm"),
		[runActionResolution],
	);

	const cancelAction = useCallback(
		(confirmItemId: string, actionId: number) =>
			runActionResolution(confirmItemId, actionId, "cancel"),
		[runActionResolution],
	);

	const reset = useCallback(() => {
		abortRef.current?.abort();
		setConversationId(null);
		setTimeline([]);
		setDatasets({});
		setError(null);
		setIsStreaming(false);
		streamingBubbleIdRef.current = null;
	}, []);

	useEffect(() => {
		return () => {
			abortRef.current?.abort();
		};
	}, []);

	return {
		conversationId,
		timeline,
		datasets,
		isStreaming,
		error,
		sendMessage,
		stop,
		loadConversation,
		reset,
		confirmAction,
		cancelAction,
	};
}
