"use client";

import { useEffect, useState } from "react";

import { USER_ROLES } from "@/constants/userRoles";
import { useGetProfileData } from "@/hooks/useGetProfileData";
import { cn } from "@/lib/utils";
import { Sparkles, X } from "lucide-react";
import dynamic from "next/dynamic";

// Lazy-load the actual agent panel + its vega dependencies. The float button
// renders everywhere on the platform, but only admins can click it and even
// then we don't want to ship ~300 KB of vega to idle sessions. SSR off because
// vega needs DOM APIs.
const AiAgent = dynamic(
	() =>
		import("@/app/[locale]/profile/(components)/ai-agent").then(
			(m) => m.AiAgent,
		),
	{ ssr: false },
);

/**
 * Platform-wide floating AI-assistant launcher.
 *
 * Mount once in the root layout. Renders a fixed bottom-right pill button
 * (admin-only); clicking it slides out a right-aligned drawer with the
 * compact chat. Closes on backdrop click or Esc.
 */
export function FloatingAgentButton() {
	const { data: profile } = useGetProfileData();
	const [isOpen, setIsOpen] = useState(false);

	useEffect(() => {
		if (!isOpen) return;
		const onKey = (e: KeyboardEvent) => {
			if (e.key === "Escape") setIsOpen(false);
		};
		document.addEventListener("keydown", onKey);
		return () => document.removeEventListener("keydown", onKey);
	}, [isOpen]);

	// Admin-only. Hide for everyone else, including unauthenticated.
	if (profile?.role !== USER_ROLES.ADMIN) return null;

	return (
		<>
			<button
				type="button"
				onClick={() => setIsOpen((v) => !v)}
				aria-label={isOpen ? "Lukk AI-assistent" : "Åpne AI-assistent"}
				aria-expanded={isOpen}
				className={cn(
					"fixed right-6 bottom-6 z-[60] inline-flex h-14 w-14 cursor-pointer items-center justify-center rounded-full bg-[#009640] text-white shadow-lg transition-transform hover:bg-[#005222] hover:shadow-xl active:scale-95",
					isOpen && "scale-95",
				)}>
				{isOpen ? (
					<X className="h-6 w-6" />
				) : (
					<Sparkles className="h-6 w-6" />
				)}
			</button>

			{isOpen && (
				<>
					<div
						onClick={() => setIsOpen(false)}
						aria-hidden="true"
						className="animate-in fade-in-0 fixed inset-0 z-[55] bg-black/30 duration-200"
					/>
					<div
						role="dialog"
						aria-label="AI-assistent"
						className="animate-in slide-in-from-right fixed top-0 right-0 bottom-0 z-[56] flex w-full max-w-[480px] flex-col border-l border-[#C1C4C2] bg-white shadow-2xl duration-300">
						<div className="flex shrink-0 items-center justify-between border-b border-[#E8EAE9] bg-white px-4 py-3">
							<div className="flex items-center gap-2">
								<Sparkles className="h-4 w-4 text-[#009640]" />
								<h2 className="text-sm font-semibold text-[#0F1912]">
									AI-assistent
								</h2>
							</div>
							<button
								type="button"
								onClick={() => setIsOpen(false)}
								aria-label="Lukk"
								className="cursor-pointer rounded-md p-1 text-[#5A615D] hover:bg-[#F0FCF2] hover:text-[#005222]">
								<X className="h-4 w-4" />
							</button>
						</div>
						<div className="min-h-0 flex-1">
							<AiAgent compact />
						</div>
					</div>
				</>
			)}
		</>
	);
}
