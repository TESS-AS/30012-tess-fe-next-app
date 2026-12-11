"use client";

/** 4648 – Breadcrumb for Hjelp og vilkår pages (above the sidebar + content). */
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { usePathname } from "@/i18n/navigation";

const LABELS: Record<string, string> = {
	"/kontakt-oss": "Kontakt oss",
	"/faq": "Vanlige spørsmål",
	"/kjopsbetingelser": "Kjøpsbetingelser (e-handel)",
	"/salgs-leveringsbetingelser": "Salgs- og leveringsbetingelser",
	"/personvern": "Personvernerklæring",
};

export function HelpBreadcrumb() {
	const pathname = usePathname();
	const match = Object.entries(LABELS).find(
		([href]) => pathname === href || pathname.endsWith(href),
	);
	if (!match) return null;
	const [href, label] = match;

	return (
		<Breadcrumb
			showHome={false}
			className="mb-6"
			items={[
				{ href: "/", label: "Hjem" },
				{ href, label, current: true },
			]}
		/>
	);
}
