"use client";
import { HOSE_HANDBOOK_URL } from "@/constants/links";
import { Link } from "@/i18n/navigation";
import { ExternalLink, Linkedin, Mail, Phone } from "lucide-react";
import Image from "next/image";

type FooterLinkItem = { label: string; href: string; external?: boolean };

const footerLinks: Record<string, FooterLinkItem[]> = {
	// 4648: footer pages now live inside Tessix.
	hjelp: [
		{ label: "Kontakt oss", href: "/kontakt-oss" },
		{ label: "Vanlige spørsmål", href: "/faq" },
		{ label: "Kjøpsbetingelser(e-handel)", href: "/kjopsbetingelser" },
		{
			label: "Slangehåndbok",
			href: HOSE_HANDBOOK_URL,
			external: true,
		},
		{
			label: "Salgs- og leveringsbetingelser",
			href: "/salgs-leveringsbetingelser",
		},
		{ label: "Personvernerklæring", href: "/personvern" },
	],
	// 4648: service links open tess.no in a new tab with a clear external icon
	// (one solution for all four – see ticket).
	tjenester: [
		{ label: "Slangekontroll THM", href: "https://www.tess.no/thm", external: true },
		{
			label: "Integrerte forsyningsløsninger",
			href: "https://www.tess.no/forsyningslosninger",
			external: true,
		},
		{ label: "Mobilservice", href: "https://www.tess.no/mobilservice", external: true },
		{ label: "Slangevakt 02018", href: "https://www.tess.no/slangevakt", external: true },
	],
	detteErTess: [
		{ label: "Om oss", href: "https://www.tess.no/om-oss", external: true },
		{ label: "Bærekraft", href: "https://www.tess.no/barekraft", external: true },
		{
			label: "Sertifiseringer",
			href: "https://www.tess.no/sertifiseringer",
			external: true,
		},
		{ label: "Jobb og karriere", href: "https://www.tess.no/karriere", external: true },
	],
};

function FooterLink({ link }: { link: FooterLinkItem }) {
	const className =
		"inline-flex items-center gap-1.5 text-base font-light text-[#C1C4C2] transition-colors hover:text-white";
	if (link.external) {
		return (
			<a
				href={link.href}
				target="_blank"
				rel="noopener noreferrer"
				className={className}>
				{link.label}
				<ExternalLink className="h-3.5 w-3.5" />
			</a>
		);
	}
	return (
		<Link
			href={link.href}
			className={className}>
			{link.label}
		</Link>
	);
}

const socialLinks = [
	{
		name: "LinkedIn",
		href: "https://www.linkedin.com/company/tess/posts/?feedView=all",
		icon: Linkedin,
	} /*,
	{
		name: "Instagram",
		href: "https://instagram.com",
		icon: Instagram,
	},
	{
		name: "Facebook",
		href: "https://facebook.com",
		icon: Facebook,
	},*/,
];

/**
 * 4698 – In a PunchOut session the user must stay inside the catalog, so the
 * footer shows only the copyright line: no help, service, company or social
 * links (all of them leave TESSIX).
 */
export function Footer({ punchout = false }: { punchout?: boolean }) {
	return (
		<footer className="relative left-[calc(-50vw+50%)] w-[100vw] overflow-hidden bg-[#1A211C] text-white">
			<div className="relative container mx-auto px-4 py-10 sm:px-6 md:py-16 lg:px-0">
				{!punchout && (
					<div className="grid grid-cols-1 gap-8 sm:grid-cols-2 md:gap-12 lg:grid-cols-12">
						{/* Left Column - Logo and Company Info */}
						<div className="sm:col-span-2 lg:col-span-3">
							<div className="mb-6 flex items-center gap-3">
								<Link
									href="/"
									className="flex items-center gap-2">
									<Image
										src="/images/white-logo.svg"
										alt="Logo"
										width={190}
										height={190}
										loading="eager"
									/>
								</Link>
							</div>

							<p className="mb-6 text-base leading-relaxed font-light text-[#C1C4C2] md:mb-8">
								Din pålitelige partner innen teknisk utstyr og tjenester – siden
								1968.
							</p>

							<div className="mb-6 space-y-3 md:mb-8">
								<div className="flex items-center gap-3">
									<Mail className="h-4 w-4 shrink-0 text-green-500" />
									<span className="text-base font-light text-[#C1C4C2]">
										tess@tess.no
									</span>
								</div>
								<div className="flex items-center gap-3">
									<Phone className="h-4 w-4 shrink-0 text-green-500" />
									<span className="text-base font-light text-[#C1C4C2]">
										Hovedkontor 32 84 40 00
									</span>
								</div>
							</div>

							<div className="flex space-x-4">
								{socialLinks.map((item) => {
									const Icon = item.icon;
									return (
										<Link
											key={item.name}
											href={item.href}
											target="_blank"
											rel="noopener noreferrer"
											className="text-[#C1C4C2] transition-colors hover:text-white">
											<span className="sr-only">{item.name}</span>
											<Icon className="h-5 w-5" />
										</Link>
									);
								})}
							</div>
						</div>

						<div className="lg:col-span-3">
							<h3 className="mb-4 text-base font-semibold text-white md:mb-6">
								HJELP
							</h3>
							<ul className="space-y-3">
								{footerLinks.hjelp.map((link) => (
									<li key={link.href}>
										<FooterLink link={link} />
									</li>
								))}
							</ul>
						</div>

						{/* TJENESTER Column */}
						<div className="lg:col-span-3">
							<h3 className="mb-4 text-base font-semibold text-white md:mb-6">
								TJENESTER
							</h3>
							<ul className="space-y-3">
								{footerLinks.tjenester.map((link) => (
									<li key={link.href}>
										<FooterLink link={link} />
									</li>
								))}
							</ul>
						</div>

						{/* DETTE ER TESS Column */}
						<div className="lg:col-span-3">
							<h3 className="mb-4 text-base font-semibold text-white md:mb-6">
								DETTE ER TESS
							</h3>
							<ul className="space-y-3">
								{footerLinks.detteErTess.map((link) => (
									<li key={link.href}>
										<FooterLink link={link} />
									</li>
								))}
							</ul>
						</div>
					</div>
				)}

				<div
					className={
						punchout
							? "pb-8"
							: "mt-10 border-t border-gray-600 pt-6 pb-8 md:mt-16 md:pt-8 md:pb-12"
					}>
					<div className="text-center">
						<p className="text-base text-[#C1C4C2]">
							© TESS AS {new Date().getFullYear()}
						</p>
					</div>
				</div>
			</div>
			<div className="pointer-events-none absolute inset-x-0 bottom-0">
				<div className="container mx-auto flex justify-end px-4 pr-5 sm:px-6 sm:pr-8 lg:px-0 lg:pr-4">
					<div className="flex gap-3 sm:gap-5">
						<div className="h-5 w-9 origin-bottom-left -skew-x-[30deg] bg-[#009640] sm:h-9 sm:w-14"></div>
						<div className="h-5 w-9 origin-bottom-left -skew-x-[30deg] bg-[#009640] sm:h-9 sm:w-14"></div>
						<div className="h-5 w-9 origin-bottom-left -skew-x-[30deg] bg-[#009640] sm:h-9 sm:w-14"></div>
					</div>
				</div>
			</div>
		</footer>
	);
}
