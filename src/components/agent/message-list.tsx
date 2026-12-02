"use client";

import { useEffect, useRef } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ChatTimelineItem } from "@/types/agent.types";
import {
	AlertTriangle,
	Check,
	Loader2,
	Sparkles,
	Wrench,
	XCircle,
} from "lucide-react";

import { ChartMessage } from "./chart-message";

interface MessageListProps {
	timeline: ChatTimelineItem[];
	datasets: Record<number, Record<string, unknown>[]>;
	isStreaming: boolean;
	onConfirmAction?: (confirmItemId: string, actionId: number) => void;
	onCancelAction?: (confirmItemId: string, actionId: number) => void;
}

export function MessageList({
	timeline,
	datasets,
	isStreaming,
	onConfirmAction,
	onCancelAction,
}: MessageListProps) {
	const scrollRef = useRef<HTMLDivElement | null>(null);

	// Keep the thread pinned to the bottom as new events arrive. Uses a
	// fingerprint of the timeline shape so we don't re-scroll on unrelated
	// re-renders.
	const fingerprint = timeline
		.map((item) => `${item.kind}:${item.id}:${"text" in item ? item.text.length : 0}`)
		.join("|");
	useEffect(() => {
		const el = scrollRef.current;
		if (!el) return;
		el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
	}, [fingerprint]);

	if (timeline.length === 0) {
		return (
			<div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center text-[#5A615D]">
				<Sparkles className="h-8 w-8 text-[#009640]" />
				<p className="text-sm">
					Still et spørsmål om bestillinger, varer eller statistikk.
				</p>
			</div>
		);
	}

	return (
		<div
			ref={scrollRef}
			className="flex h-full flex-col gap-4 overflow-y-auto p-6">
			{timeline.map((item) => {
				switch (item.kind) {
					case "user-text":
						return (
							<div
								key={item.id}
								className="flex justify-end">
								<div className="max-w-[80%] rounded-2xl rounded-br-sm bg-[#009640] px-4 py-2 text-sm whitespace-pre-wrap text-white">
									{item.text}
								</div>
							</div>
						);

					case "assistant-text":
						return (
							<div
								key={item.id}
								className="flex justify-start">
								<div
									className={cn(
										"max-w-[85%] rounded-2xl rounded-bl-sm bg-[#F0FCF2] px-4 py-2 text-sm whitespace-pre-wrap text-[#0F1912]",
										item.streaming && "after:ml-1 after:animate-pulse after:content-['▍']",
									)}>
									{item.text}
								</div>
							</div>
						);

					case "tool":
						return (
							<div
								key={item.id}
								className="flex justify-start">
								<div className="inline-flex items-center gap-2 rounded-full border border-[#C1C4C2] bg-white px-3 py-1 text-xs text-[#5A615D]">
									{item.status === "running" ? (
										<Loader2 className="h-3 w-3 animate-spin" />
									) : item.status === "done" ? (
										<Check className="h-3 w-3 text-[#009640]" />
									) : (
										<XCircle className="h-3 w-3 text-red-600" />
									)}
									<Wrench className="h-3 w-3" />
									<span className="font-medium">{item.tool}</span>
								</div>
							</div>
						);

					case "chart":
						return (
							<div
								key={item.id}
								className="flex justify-start">
								<div className="w-full max-w-[85%]">
									<ChartMessage
										title={item.title}
										spec={item.spec}
										rows={datasets[item.datasetId]}
									/>
								</div>
							</div>
						);

					case "confirm": {
						const resolution = item.resolution ?? "pending";
						const isPending = resolution === "pending" || resolution === "error";
						const isBusy =
							resolution === "confirming" || resolution === "cancelling";
						return (
							<div
								key={item.id}
								className="flex justify-start">
								<div className="w-full max-w-[85%] rounded-md border border-[#C1C4C2] bg-[#FFF8E1] p-4 text-sm">
									<div className="mb-2 flex items-center gap-2 font-semibold text-[#0F1912]">
										<AlertTriangle className="h-4 w-4 text-[#B45309]" />
										Bekreftelse kreves: {item.tool}
									</div>
									<pre className="overflow-x-auto rounded bg-white p-2 text-xs text-[#0F1912]">
										{JSON.stringify(item.preview, null, 2)}
									</pre>
									<p className="mt-2 text-xs text-[#5A615D]">
										Utløper {new Date(item.expiresAt).toLocaleString("nb-NO")}
									</p>

									{resolution === "confirmed" && (
										<div className="mt-3 inline-flex items-center gap-1 rounded-md bg-[#DCF7E0] px-2 py-1 text-xs font-medium text-[#005222]">
											<Check className="h-3 w-3" />
											Godkjent
										</div>
									)}
									{resolution === "cancelled" && (
										<div className="mt-3 inline-flex items-center gap-1 rounded-md bg-gray-100 px-2 py-1 text-xs font-medium text-[#5A615D]">
											<XCircle className="h-3 w-3" />
											Avbrutt
										</div>
									)}
									{isPending && (
										<div className="mt-3 flex items-center gap-2">
											<Button
												type="button"
												variant="default"
												size="sm"
												disabled={!onConfirmAction}
												onClick={() =>
													onConfirmAction?.(item.id, item.actionId)
												}>
												Godkjenn
											</Button>
											<Button
												type="button"
												variant="outline"
												size="sm"
												disabled={!onCancelAction}
												onClick={() =>
													onCancelAction?.(item.id, item.actionId)
												}>
												Avbryt
											</Button>
											{resolution === "error" && item.errorMessage && (
												<span className="text-xs text-red-700">
													{item.errorMessage}
												</span>
											)}
										</div>
									)}
									{isBusy && (
										<div className="mt-3 inline-flex items-center gap-2 text-xs text-[#5A615D]">
											<Loader2 className="h-3 w-3 animate-spin" />
											{resolution === "confirming" ? "Godkjenner…" : "Avbryter…"}
										</div>
									)}
								</div>
							</div>
						);
					}

					case "error":
						return (
							<div
								key={item.id}
								className="flex justify-start">
								<div className="inline-flex items-center gap-2 rounded-md border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-700">
									<AlertTriangle className="h-3 w-3" />
									{item.message}
								</div>
							</div>
						);
				}
			})}
			{isStreaming &&
				!timeline.some(
					(i) => i.kind === "assistant-text" && i.streaming,
				) && (
					<div className="flex justify-start">
						<div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-sm bg-[#F0FCF2] px-4 py-2 text-sm text-[#5A615D]">
							<Loader2 className="h-3 w-3 animate-spin" />
							Tenker...
						</div>
					</div>
				)}
		</div>
	);
}
