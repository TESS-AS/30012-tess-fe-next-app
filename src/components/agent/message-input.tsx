"use client";

import { useState, type KeyboardEvent } from "react";

import { Button } from "@/components/ui/button";
import { Square } from "lucide-react";

interface MessageInputProps {
	onSend: (content: string) => void;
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

	const canSend = !disabled && !isStreaming && value.trim().length > 0;

	const handleSend = () => {
		if (!canSend) return;
		onSend(value);
		setValue("");
	};

	const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
		// Enter sends; Shift+Enter inserts a newline.
		if (e.key === "Enter" && !e.shiftKey) {
			e.preventDefault();
			handleSend();
		}
	};

	return (
		<div className="border-t border-[#E8EAE9] bg-white p-4">
			<div className="flex gap-2">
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
		</div>
	);
}
