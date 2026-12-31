"use client";

import { useCallback, useEffect, useState } from "react";

import { ConversationList } from "@/components/agent/conversation-list";
import { MessageInput } from "@/components/agent/message-input";
import { MessageList } from "@/components/agent/message-list";
import { useAgentChat } from "@/hooks/useAgentChat";
import { cn } from "@/lib/utils";
import {
	deleteAgentConversation,
	listAgentConversations,
} from "@/services/agent.service";
import type { AgentConversation } from "@/types/agent.types";

interface AiAgentProps {
	/** Hide the left conversation list and shrink the layout. Used by the
	 *  floating-button drawer where there's no room for the sidebar. */
	compact?: boolean;
}

/**
 * Admin-only AI assistant tab. Gate at the parent (profile/page.tsx) via
 * USER_ROLES.ADMIN — this component assumes the caller already allowed it.
 *
 * BE contract: 30011-TESS-APIproxy-ts `src/features/agent/`. Endpoints:
 *   POST   /agent/conversation            SSE — send message (auto-creates
 *                                              conversation when id is null)
 *   GET    /agent/conversations           list
 *   GET    /agent/conversations/:id       history
 *   PATCH  /agent/conversations/:id       rename / keep
 *   DELETE /agent/conversations/:id       soft delete
 */

export function AiAgent({ compact = false }: AiAgentProps = {}) {
	const [conversations, setConversations] = useState<AgentConversation[]>([]);
	const [isLoadingConversations, setIsLoadingConversations] = useState(false);
	const [sidebarError, setSidebarError] = useState<string | null>(null);

	const chat = useAgentChat();

	const refreshConversations = useCallback(async () => {
		if (compact) return; // No sidebar → no need to fetch.
		setIsLoadingConversations(true);
		setSidebarError(null);
		try {
			const list = await listAgentConversations();
			setConversations(list);
		} catch (e) {
			const message = e instanceof Error ? e.message : String(e);
			setSidebarError(message);
		} finally {
			setIsLoadingConversations(false);
		}
	}, [compact]);

	useEffect(() => {
		void refreshConversations();
	}, [refreshConversations]);

	// After BE emits its `conversation` event on first send, the chat hook sets
	// `conversationId`. Pull the fresh list so the new chat shows up in the
	// sidebar without a manual refresh.
	const activeId = chat.conversationId;
	useEffect(() => {
		if (activeId && !conversations.some((c) => c.conversationId === activeId)) {
			void refreshConversations();
		}
	}, [activeId, conversations, refreshConversations]);

	const handleSelect = useCallback(
		async (id: number) => {
			try {
				await chat.loadConversation(id);
			} catch (e) {
				console.error("Failed to load conversation", e);
			}
		},
		[chat],
	);

	const handleNew = useCallback(() => {
		chat.reset();
	}, [chat]);

	const handleDelete = useCallback(
		async (id: number) => {
			try {
				await deleteAgentConversation(id);
				if (chat.conversationId === id) chat.reset();
				setConversations((prev) =>
					prev.filter((c) => c.conversationId !== id),
				);
			} catch (e) {
				console.error("Failed to delete conversation", e);
			}
		},
		[chat],
	);

	return (
		<div
			className={cn(
				"flex overflow-hidden bg-white",
				compact
					? "h-full"
					: "h-[calc(100vh-200px)] min-h-[500px] rounded-md border border-[#C1C4C2]",
			)}>
			{!compact && (
				<ConversationList
					conversations={conversations}
					activeId={chat.conversationId}
					isLoading={isLoadingConversations}
					onSelect={handleSelect}
					onNew={handleNew}
					onDelete={handleDelete}
				/>
			)}

			<div className="flex min-w-0 flex-1 flex-col">
				{sidebarError && !compact && (
					<div className="border-b border-red-200 bg-red-50 px-4 py-2 text-xs text-red-700">
						Kunne ikke laste samtaler: {sidebarError}
					</div>
				)}
				<div className="min-h-0 flex-1">
					<MessageList
						timeline={chat.timeline}
						datasets={chat.datasets}
						isStreaming={chat.isStreaming}
						onConfirmAction={(itemId, actionId) =>
							void chat.confirmAction(itemId, actionId)
						}
						onCancelAction={(itemId, actionId) =>
							void chat.cancelAction(itemId, actionId)
						}
					/>
				</div>
				<MessageInput
					onSend={(content, attachmentIds) =>
						void chat.sendMessage(content, attachmentIds)
					}
					onStop={chat.stop}
					isStreaming={chat.isStreaming}
				/>
			</div>
		</div>
	);
}
