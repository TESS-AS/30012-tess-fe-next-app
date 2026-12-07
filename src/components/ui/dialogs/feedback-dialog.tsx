"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
	DialogClose,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useFeedback } from "@/hooks/useFeedback";
import { useGetProfileData } from "@/hooks/useGetProfileData";
import {
	buildUserFeedbackEmailHtml,
	buildUserFeedbackEmailSubject,
} from "@/lib/email-templates";
import { getFeedbackOrigin } from "@/lib/feedback-origin";
import { cn } from "@/lib/utils";
import { ImageIcon, X } from "lucide-react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { toast } from "react-toastify";

interface FeedbackDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
}

const ACCEPTED_TYPES =
	"image/svg+xml,image/png,image/jpeg,image/gif,image/webp";
// BE multer limit is 20 MB per file. Soft-cap total payload at 60 MB so a
// user attaching 5x 20 MB phone shots doesn't hit the request-size wall
// silently — we surface a clear toast before they try to send.
const MAX_FILE_BYTES = 20 * 1024 * 1024;
const MAX_TOTAL_BYTES = 60 * 1024 * 1024;

interface AttachmentPreview {
	file: File;
	previewUrl: string;
	key: string;
}

function formatBytes(bytes: number): string {
	if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
	if (bytes >= 1024) return `${(bytes / 1024).toFixed(0)} KB`;
	return `${bytes} B`;
}

export function FeedbackDialog({ open, onOpenChange }: FeedbackDialogProps) {
	const [selectedType, setSelectedType] = React.useState<
		"Ris" | "Ros" | "Forslag" | null
	>(null);
	const [message, setMessage] = React.useState("");
	const [attachments, setAttachments] = React.useState<AttachmentPreview[]>([]);
	const fileInputRef = React.useRef<HTMLInputElement | null>(null);
	const pathname = usePathname();

	const { submitFeedback, loading } = useFeedback();
	const { data: profile } = useGetProfileData();

	// Clean up object URLs on unmount / dialog close so the browser doesn't
	// hold onto the file data longer than needed.
	React.useEffect(() => {
		return () => {
			attachments.forEach((a) => URL.revokeObjectURL(a.previewUrl));
		};
		// Intentionally once per mount; per-remove cleanup happens inline.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	const resetForm = () => {
		setSelectedType(null);
		setMessage("");
		attachments.forEach((a) => URL.revokeObjectURL(a.previewUrl));
		setAttachments([]);
		if (fileInputRef.current) fileInputRef.current.value = "";
	};

	const handleFilesPicked = (fileList: FileList | null) => {
		if (!fileList || fileList.length === 0) return;
		const picked = Array.from(fileList);

		// Reject non-images outright. HEIC on some browsers reports an
		// empty type — allow those through on filename extension.
		const valid: File[] = [];
		const rejected: { name: string; reason: string }[] = [];
		for (const file of picked) {
			const isImage =
				file.type.startsWith("image/") ||
				/\.(svg|png|jpe?g|gif|webp)$/i.test(file.name);
			if (!isImage) {
				rejected.push({ name: file.name, reason: "ikke et bildeformat" });
				continue;
			}
			if (file.size > MAX_FILE_BYTES) {
				rejected.push({
					name: file.name,
					reason: `større enn ${formatBytes(MAX_FILE_BYTES)}`,
				});
				continue;
			}
			valid.push(file);
		}

		const currentTotal = attachments.reduce((sum, a) => sum + a.file.size, 0);
		const addedTotal = valid.reduce((sum, f) => sum + f.size, 0);
		if (currentTotal + addedTotal > MAX_TOTAL_BYTES) {
			toast.error(
				`Totalstørrelsen overskrider ${formatBytes(MAX_TOTAL_BYTES)}. Fjern noen bilder først.`,
			);
			return;
		}

		if (rejected.length > 0) {
			toast.error(
				`Hoppet over: ${rejected.map((r) => `${r.name} (${r.reason})`).join(", ")}`,
			);
		}

		setAttachments((prev) => [
			...prev,
			...valid.map((file) => ({
				file,
				previewUrl: URL.createObjectURL(file),
				key: `${file.name}-${file.size}-${file.lastModified}-${Math.random().toString(36).slice(2, 7)}`,
			})),
		]);

		if (fileInputRef.current) fileInputRef.current.value = "";
	};

	const removeAttachment = (key: string) => {
		setAttachments((prev) => {
			const next: AttachmentPreview[] = [];
			for (const a of prev) {
				if (a.key === key) URL.revokeObjectURL(a.previewUrl);
				else next.push(a);
			}
			return next;
		});
	};

	const handleSubmit = async () => {
		if (!selectedType || !message.trim()) return;

		const trimmedMessage = message.trim();
		const userName = profile
			? `${profile.firstName ?? ""} ${profile.lastName ?? ""}`.trim() ||
				"Ukjent bruker"
			: "Ukjent bruker";
		const userEmail = profile?.email ?? "Ikke tilgjengelig";
		const origin = getFeedbackOrigin(pathname);
		const files = attachments.map((a) => a.file);

		const htmlBody = buildUserFeedbackEmailHtml({
			userName,
			userEmail,
			userId: profile?.userId,
			feedbackType: selectedType,
			message: trimmedMessage,
			originLabel: origin.label,
			originPath: origin.path,
			attachmentCount: files.length,
		});

		try {
			await submitFeedback(selectedType, trimmedMessage, {
				emailOptions: {
					subject: `${buildUserFeedbackEmailSubject(selectedType)} — ${origin.label}`,
					htmlBody,
				},
				attachments: files,
				origin,
			});
			toast.success("Tilbakemelding sendt!");
			resetForm();
			onOpenChange(false);
		} catch (err: any) {
			toast.error("Noe gikk galt. Prøv igjen senere.");
		}
	};

	return (
		<Dialog
			open={open}
			onOpenChange={(next) => {
				if (!next) resetForm();
				onOpenChange(next);
			}}>
			<DialogContent className="max-w-md rounded-2xl px-6 pt-4 pb-6">
				<DialogHeader>
					<DialogTitle className="text-lg font-semibold">
						Gi oss tilbakemelding
					</DialogTitle>
					<DialogClose className="text-muted-foreground" />
				</DialogHeader>

				<div className="relative h-[150px] w-full overflow-hidden rounded-md">
					<Image
						src="/images/feedback.png"
						alt="Feedback banner"
						fill
						sizes="(max-width: 448px) 100vw, 448px"
						className="object-cover grayscale"
						loading="eager"
					/>
				</div>

				<div className="text-muted-foreground space-y-1 pt-4 text-sm">
					<p>
						<strong>Ris</strong> viser hvor vi kan forbedre oss.
					</p>
					<p>
						<strong>Ros</strong> hjelper oss å fortsette med det som fungerer.
					</p>
					<p>
						<strong>Forslag</strong> gir oss nye ideer.
					</p>
				</div>

				<div className="space-y-2 pt-4">
					<p className="text-sm font-medium text-black">Type tilbakemelding</p>

					<div className="inline-flex w-full overflow-hidden rounded-md border text-sm font-medium">
						{(["Ris", "Ros", "Forslag"] as const).map((type) => (
							<button
								key={type}
								onClick={() => setSelectedType(type)}
								className={cn(
									"w-full py-2 text-center transition-colors",
									"border-r last:border-r-0",
									selectedType === type
										? "bg-gray-100 font-semibold"
										: "bg-white hover:bg-gray-50",
									"focus:outline-none",
								)}
								type="button">
								{type}
							</button>
						))}
					</div>
				</div>

				<div className="pt-4">
					<p className="mb-2 text-sm font-medium text-black">
						Din tilbakemelding
					</p>
					<Textarea
						placeholder="Skriv så konkret du kan"
						value={message}
						onChange={(e) => setMessage(e.target.value)}
						className="resize-none text-sm"
						rows={4}
					/>
				</div>

				{/* Image attachments — split-pill picker + filename list below.
				    No thumbnails per design; the file name + size is enough for
				    the user to confirm the right file. The actual images ship
				    at original quality in the multipart body so support sees
				    exactly what the user attached. */}
				<div className="pt-4">
					<p className="mb-2 text-sm font-medium text-black">
						Legg til vedlegg
					</p>
					<input
						ref={fileInputRef}
						type="file"
						multiple
						accept={ACCEPTED_TYPES}
						className="hidden"
						onChange={(e) => handleFilesPicked(e.target.files)}
					/>
					<div className="flex items-stretch overflow-hidden rounded-md border border-[#C1C4C2]">
						<button
							type="button"
							onClick={() => fileInputRef.current?.click()}
							className="shrink-0 bg-[#003D1A] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#005522]">
							Velg fil
						</button>
						<div className="flex flex-1 items-center bg-white px-4 text-sm text-[#5A615D]">
							{attachments.length === 0
								? "Ingen fil valgt"
								: `${attachments.length} ${attachments.length === 1 ? "fil lastet opp" : "filer lastet opp"}`}
						</div>
					</div>
					<p className="mt-2 text-xs text-[#5A615D]">
						SVG, PNG, JPG, GIF eller WebP
					</p>

					{attachments.length > 0 && (
						<ul className="mt-3 space-y-2">
							{attachments.map((a) => (
								<li
									key={a.key}
									className="flex items-center justify-between gap-3">
									<div className="flex min-w-0 items-center gap-3">
										<ImageIcon className="h-6 w-6 shrink-0 text-[#5A615D]" />
										<div className="min-w-0">
											<p className="truncate text-sm font-medium text-[#0F1912]">
												{a.file.name}
											</p>
											<p className="text-xs text-[#5A615D]">
												{formatBytes(a.file.size)}
											</p>
										</div>
									</div>
									<button
										type="button"
										onClick={() => removeAttachment(a.key)}
										aria-label={`Fjern ${a.file.name}`}
										className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#1F2937] text-white transition-opacity hover:opacity-80">
										<X className="h-4 w-4" />
									</button>
								</li>
							))}
						</ul>
					)}
				</div>

				<Button
					disabled={!selectedType || !message.trim() || loading}
					className="mt-6 w-full border-0 bg-[#005522] text-white shadow-xs hover:bg-[#003D1A]"
					onClick={handleSubmit}>
					{loading ? "Sender..." : "Send tilbakemelding"}
				</Button>
			</DialogContent>
		</Dialog>
	);
}
