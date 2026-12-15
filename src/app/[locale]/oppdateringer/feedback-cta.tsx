"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { FeedbackDialog } from "@/components/ui/dialogs/feedback-dialog";

/** Bottom-of-page feedback prompt on /oppdateringer. Keeps its own
 *  open/close state so the page itself can stay a server component. */
export function FeedbackCta() {
	const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);

	return (
		<>
			<div className="mt-16 flex flex-wrap items-center justify-between gap-4 border-t border-[#E5E7E6] pt-6">
				<div className="min-w-0">
					<h2 className="text-base font-semibold text-[#0F1912]">
						Har du forslag som gjør arbeidsdagen din enklere?
					</h2>
					<p className="mt-1 text-sm text-[#5A615D]">
						Vi leser alle tilbakemeldingene og bruker dem når vi planlegger.
					</p>
				</div>
				<Button
					variant="greenSolid"
					size="lg"
					onClick={() => setIsFeedbackOpen(true)}>
					Gi tilbakemelding
				</Button>
			</div>

			<FeedbackDialog
				open={isFeedbackOpen}
				onOpenChange={setIsFeedbackOpen}
			/>
		</>
	);
}
