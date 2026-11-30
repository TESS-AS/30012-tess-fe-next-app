"use client";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { AgentConversation } from "@/types/agent.types";
import { MessageSquare, Plus, Trash2 } from "lucide-react";

interface ConversationListProps {
	conversations: AgentConversation[];
	activeId: number | null;
	isLoading: boolean;
	onSelect: (id: number) => void;
	onNew: () => void;
	onDelete?: (id: number) => void;
}

export function ConversationList({
	conversations,
	activeId,
	isLoading,
	onSelect,
	onNew,
	onDelete,
}: ConversationListProps) {
	return (
		<div className="flex h-full w-[280px] flex-col border-r border-[#E8EAE9] bg-[#F8F9F8]">
			<div className="p-3">
				<Button
					type="button"
					variant="default"
					size="sm"
					onClick={onNew}
					className="w-full">
					<Plus className="h-4 w-4" />
					Ny samtale
				</Button>
			</div>

			<div className="flex-1 overflow-y-auto px-2 pb-3">
				{isLoading ? (
					<div className="space-y-2 px-1">
						{[0, 1, 2, 3].map((i) => (
							<Skeleton
								key={i}
								className="h-10 w-full rounded-md"
							/>
						))}
					</div>
				) : conversations.length === 0 ? (
					<p className="px-2 py-3 text-xs text-[#5A615D]">
						Ingen samtaler ennå.
					</p>
				) : (
					<ul className="space-y-1">
						{conversations.map((c) => {
							const isActive = c.conversationId === activeId;
							return (
								<li key={c.conversationId}>
									<div
										className={cn(
											"group flex items-center gap-2 rounded-md px-2 py-2 text-sm transition-colors",
											isActive
												? "bg-[#DCF7E0] text-[#005222]"
												: "text-[#0F1912] hover:bg-white",
										)}>
										<button
											type="button"
											onClick={() => onSelect(c.conversationId)}
											className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left">
											<MessageSquare className="h-4 w-4 shrink-0" />
											<span className="truncate">
												{c.title || `Samtale #${c.conversationId}`}
											</span>
										</button>
										{onDelete && (
											<button
												type="button"
												onClick={(e) => {
													e.stopPropagation();
													onDelete(c.conversationId);
												}}
												aria-label="Slett samtale"
												className="shrink-0 rounded p-1 text-[#5A615D] opacity-0 transition-opacity hover:bg-white hover:text-red-600 group-hover:opacity-100">
												<Trash2 className="h-3.5 w-3.5" />
											</button>
										)}
									</div>
								</li>
							);
						})}
					</ul>
				)}
			</div>
		</div>
	);
}
