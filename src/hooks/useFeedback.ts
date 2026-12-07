// hooks/useFeedback.ts

import { useState } from "react";

import { SUPPORT_EMAIL_RECIPIENT } from "@/lib/email-templates";
import type { FeedbackOrigin } from "@/lib/feedback-origin";
import axiosClient from "@/services/axiosClient";

export type FeedbackType = "Ris" | "Ros" | "Forslag" | "Checkout" | "FAQ";

export interface FeedbackEmailOptions {
	subject?: string;
	htmlBody?: string;
}

export interface SubmitFeedbackOptions {
	emailOptions?: FeedbackEmailOptions;
	/** Images the user attached to the feedback. Multer on BE accepts up to
	 *  20 MB per file. Forwarded through `/sendgrid/sendEmail` as
	 *  `attachments` multipart entries at their original quality — no
	 *  client-side compression so the engineer reading the ticket can
	 *  actually see what the user saw. */
	attachments?: File[];
	/** Where the user triggered the feedback from. Shipped in the
	 *  `/feedback/:type` payload for metrics and embedded in the support
	 *  email so triage can route faster. */
	origin?: FeedbackOrigin;
}

export function useFeedback(): {
	success: boolean;
	submitFeedback: (
		type: FeedbackType,
		message: string,
		options?: SubmitFeedbackOptions | FeedbackEmailOptions,
	) => Promise<void>;
	loading: boolean;
	error: string | null;
} {
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [success, setSuccess] = useState(false);

	const submitFeedback = async (
		type: FeedbackType,
		message: string,
		options?: SubmitFeedbackOptions | FeedbackEmailOptions,
	) => {
		setLoading(true);
		setError(null);
		setSuccess(false);

		// Back-compat: existing callers pass a flat FeedbackEmailOptions
		// (`subject`, `htmlBody`). New callers pass the wider
		// SubmitFeedbackOptions with `emailOptions` nested. Accept both so
		// we don't have to churn every call site in this PR.
		const normalised: SubmitFeedbackOptions | undefined = options
			? "emailOptions" in options ||
				"attachments" in options ||
				"origin" in options
				? (options as SubmitFeedbackOptions)
				: { emailOptions: options as FeedbackEmailOptions }
			: undefined;

		const emailOptions = normalised?.emailOptions;
		const attachments = normalised?.attachments ?? [];
		const origin = normalised?.origin;

		try {
			await axiosClient.post(`/feedback/${type}`, {
				message,
				...(origin
					? {
							origin: {
								code: origin.code,
								label: origin.label,
								path: origin.path,
							},
						}
					: {}),
			});

			const formData = new FormData();
			formData.append("toEmail", SUPPORT_EMAIL_RECIPIENT);
			formData.append(
				"subject",
				emailOptions?.subject ?? `Tilbakemelding: ${type}`,
			);
			if (emailOptions?.htmlBody) {
				formData.append("htmlBody", emailOptions.htmlBody);
			} else {
				formData.append("plainTextBody", message);
			}
			formData.append("category", "Feedback");

			// BE multer field name is `attachments` (array). One append per file.
			for (const file of attachments) {
				formData.append("attachments", file, file.name);
			}

			await axiosClient.post("/sendgrid/sendEmail", formData);

			setSuccess(true);
		} catch (err: any) {
			setError(err?.response?.data?.message || "Something went wrong");
		} finally {
			setLoading(false);
		}
	};

	return { submitFeedback, loading, error, success };
}
