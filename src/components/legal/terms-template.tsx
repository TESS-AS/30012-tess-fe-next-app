"use client";

/**
 * 4648 – Shared terms template for /personvern, /salgs-leveringsbetingelser
 * and /kjopsbetingelser. Renders title, "Sist oppdatert", "Last ned PDF",
 * a table of contents with anchor links, and the sections. Content comes from
 * getLegalContent() (BE/CMS, proposed) with a committed structural fallback.
 */
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { getLegalContent } from "@/services/legal.service";
import type { LegalSection, LegalSlug } from "@/types/legal.types";
import { useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";

/** Tiny markdown-lite: blank-line paragraphs and `- ` bullet lists. */
function SectionBody({ body }: { body: string }) {
	const blocks = body
		.split(/\n{2,}/)
		.map((b) => b.trim())
		.filter(Boolean);
	return (
		<>
			{blocks.map((block, i) => {
				const lines = block.split("\n");
				const isList = lines.every((l) => l.trim().startsWith("- "));
				if (isList) {
					return (
						<ul
							key={i}
							className="list-disc space-y-1 pl-5 text-[#3A423D]">
							{lines.map((l, j) => (
								<li key={j}>{l.trim().slice(2)}</li>
							))}
						</ul>
					);
				}
				// Soft-link "Kontakt oss" mentions in placeholder contact section.
				if (block.includes("Kontakt oss") && block.includes("Generelle")) {
					return (
						<p
							key={i}
							className="text-[#3A423D]">
							Generelle spørsmål:{" "}
							<Link
								href="/kontakt-oss"
								className="font-medium text-[#00692D] underline-offset-2 hover:underline">
								Kontakt oss
							</Link>
							.
						</p>
					);
				}
				return (
					<p
						key={i}
						className="text-[#3A423D]">
						{block}
					</p>
				);
			})}
		</>
	);
}

function formatDate(iso: string | null) {
	if (!iso) return null;
	const d = new Date(iso);
	if (Number.isNaN(d.getTime())) return null;
	return d.toLocaleDateString("nb-NO", {
		day: "numeric",
		month: "long",
		year: "numeric",
	});
}

export function TermsTemplate({ slug }: { slug: LegalSlug }) {
	const { data, isLoading } = useQuery({
		queryKey: ["legal-content", slug],
		queryFn: () => getLegalContent(slug),
		staleTime: 5 * 60 * 1000,
	});

	if (isLoading || !data) {
		return (
			<div className="space-y-4 rounded-lg border border-[#E5E7E6] bg-white p-6 md:p-8">
				<div className="h-8 w-64 animate-pulse rounded bg-[#EEF0EF]" />
				<div className="h-4 w-40 animate-pulse rounded bg-[#EEF0EF]" />
				<div className="h-64 w-full animate-pulse rounded bg-[#EEF0EF]" />
			</div>
		);
	}

	const updated = formatDate(data.lastUpdated);
	const metaParts = [
		updated ? `Sist oppdatert ${updated}` : "Sist oppdatert —",
		"Gjelder TESS AS og tessix.no",
	];

	return (
		<article className="space-y-8 rounded-lg border border-[#E5E7E6] bg-white p-6 md:p-8">
			<header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
				<div className="space-y-2">
					<h1 className="text-3xl font-semibold text-[#0F1912]">{data.title}</h1>
					<p className="text-sm text-[#5A615D]">{metaParts.join(" · ")}</p>
				</div>
				{data.pdfUrl ? (
					<Button
						asChild
						variant="outlineGreen"
						size="sm"
						className="shrink-0">
						<a
							href={data.pdfUrl}
							target="_blank"
							rel="noopener noreferrer">
							<Download className="mr-1.5 h-4 w-4" />
							Last ned PDF
						</a>
					</Button>
				) : (
					<Button
						variant="outlineGreen"
						size="sm"
						className="shrink-0"
						disabled>
						<Download className="mr-1.5 h-4 w-4" />
						Last ned PDF
					</Button>
				)}
			</header>

			{data.sections.length > 1 && (
				<nav
					aria-label="Innhold"
					className="rounded-lg bg-[#F3F4F3] p-4 md:p-5">
					<p className="mb-3 text-sm font-semibold text-[#0F1912]">Innhold</p>
					<ol className="grid gap-x-8 gap-y-1.5 sm:grid-cols-2">
						{data.sections.map((s: LegalSection, index) => (
							<li key={s.id}>
								<a
									href={`#${s.id}`}
									className="text-sm text-[#00692D] underline-offset-2 hover:underline">
									{index + 1}. {s.heading}
								</a>
							</li>
						))}
					</ol>
				</nav>
			)}

			<div className="space-y-10">
				{data.sections.map((s: LegalSection) => (
					<section
						key={s.id}
						id={s.id}
						className="scroll-mt-24 space-y-3">
						<h2 className="text-xl font-semibold text-[#0F1912]">{s.heading}</h2>
						<SectionBody body={s.body} />
					</section>
				))}
			</div>
		</article>
	);
}
