"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import {
	getAgentConversation,
	streamAgentMessage,
} from "@/services/agent.service";
import type {
	AgentContentBlock,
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
	sendMessage: (content: string) => Promise<void>;
	stop: () => void;
	loadConversation: (id: number) => Promise<void>;
	reset: () => void;
}

function nextId(prefix: string): string {
	return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

/** Collapse a stored content-block array into a FE timeline. Mirrors the
 *  live-stream reducer so loading an old conversation produces visually the
 *  same chat the user saw originally. Keeps chart replay opt-in — the stored
 *  `tool_result` text summary is enough for v1; wiring the chart requires us
 *  to re-fetch datasets BE no longer necessarily has (30-day TTL on
 *  agent_dataset). */
function historyToTimeline(
	messages: { role: "user" | "assistant"; content: AgentContentBlock[] }[],
): ChatTimelineItem[] {
	const out: ChatTimelineItem[] = [];
	messages.forEach((msg, msgIdx) => {
		msg.content.forEach((block, blockIdx) => {
			const baseId = `history-${msgIdx}-${blockIdx}`;
			if (block.type === "text") {
				out.push(
					msg.role === "user"
						? { kind: "user-text", id: baseId, text: block.text }
						: { kind: "assistant-text", id: baseId, text: block.text },
				);
			} else if (block.type === "tool_use") {
				out.push({
					kind: "tool",
					id: baseId,
					tool: block.name,
					status: "done",
				});
			}
			// tool_result blocks aren't shown — the next assistant text usually
			// summarises them anyway.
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
		async (content: string) => {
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
	};
}
