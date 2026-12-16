"use client";

/** 4648 – "Hjelp og vilkår" side menu. Same style as the e-handel sidebar;
 *  stacks on mobile. */
import { HOSE_HANDBOOK_URL } from "@/constants/links";
import { Link, usePathname } from "@/i18n/navigation";
import { ExternalLink } from "lucide-react";

interface HelpNavItem {
	label: string;
	href: string;
	external?: boolean;
}

const HELP_NAV: HelpNavItem[] = [
	{ label: "Kontakt oss", href: "/kontakt-oss" },
	{ label: "Vanlige spørsmål", href: "/faq" },
	{ label: "Kjøpsbetingelser (e-handel)", href: "/kjopsbetingelser" },
	{ label: "Salgs- og leveringsbetingelser", href: "/salgs-leveringsbetingelser" },
	{ label: "Personvernerklæring", href: "/personvern" },
	{
		label: "Slangehåndbok",
		href: HOSE_HANDBOOK_URL,
		external: true,
	},
];

export function HelpSidebar() {
	const pathname = usePathname();

	return (
		<nav
			aria-label="Hjelp og vilkår"
			className="rounded-lg border border-[#E5E7E6] bg-white p-2">
			<ul className="flex flex-row gap-1 overflow-x-auto md:flex-col md:overflow-visible">
				{HELP_NAV.map((item) => {
					if (item.external) {
						return (
							<li
								key={item.href}
								className="shrink-0">
								<a
									href={item.href}
									target="_blank"
									rel="noopener noreferrer"
									className="flex items-center gap-1.5 rounded-md px-3 py-2.5 text-sm whitespace-nowrap text-[#0F1912] hover:bg-[#F3F4F3]">
									{item.label}
									<ExternalLink className="h-3.5 w-3.5 text-[#5A615D]" />
								</a>
							</li>
						);
					}
					const active =
						pathname === item.href || pathname.endsWith(item.href);
					return (
						<li
							key={item.href}
							className="shrink-0">
							<Link
								href={item.href}
								aria-current={active ? "page" : undefined}
								className={`block rounded-md px-3 py-2.5 text-sm whitespace-nowrap ${
									active
										? "bg-[#DCF7E0] font-medium text-[#1C6D2C]"
										: "text-[#0F1912] hover:bg-[#F3F4F3]"
								}`}>
								{item.label}
							</Link>
						</li>
					);
				})}
			</ul>
		</nav>
	);
}
