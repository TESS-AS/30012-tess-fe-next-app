"use client";

import { CountdownStrip } from "@/components/home/countdown-strip/countdown-strip";
import { Button } from "@/components/ui/button";
import { useGetProfileData } from "@/hooks/useGetProfileData";
import { useAppContext } from "@/lib/appContext";
import Image from "next/image";
import { useTranslations } from "next-intl";

/** Visitor landing hero. Logged-in users see the agreement landing (if
 *  their customer is on the allowlist) or the standard home — this
 *  component auto-hides for them.
 *
 *  Visual pattern mirrors the agreement landing hero: full-bleed image
 *  (`saldi.png` — TESS workshop) behind a left-aligned welcome overlay +
 *  Logg inn / Opprett ny brukerkonto buttons. Matches the "Forside, ikke
 *  innlogget" frame from the PBI 4486/4735 Figma. */
export function WelcomeSection() {
	const t = useTranslations("Home.welcome");
	const { setIsAuthOpen } = useAppContext();
	const { data: profile } = useGetProfileData();

	if (profile) {
		return null;
	}

	return (
		<>
		<section
			aria-labelledby="visitor-welcome-heading"
			className="relative right-1/2 left-1/2 -mx-[50vw] h-[480px] w-screen overflow-hidden md:h-[600px] lg:h-[680px]">
			<Image
				src="/images/TESS_bg.webp"
				alt=""
				fill
				priority
				sizes="100vw"
				className="object-cover"
			/>
			<div
				aria-hidden
				className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/40 to-transparent"
			/>
			<div className="container relative mx-auto flex h-full flex-col justify-center px-4 lg:pl-0">
				<h1
					id="visitor-welcome-heading"
					className="max-w-4xl text-4xl font-semibold text-white md:text-5xl lg:text-6xl">
					{t("title")}
				</h1>
				<p className="mt-3 max-w-xl text-base text-white/90 md:text-lg">
					{t("developing")} {t("intro")}
				</p>

				<div className="mt-6 flex flex-wrap items-center gap-3">
					<Button
						variant="greenSolid"
						size="lg"
						onClick={() => setIsAuthOpen(true)}>
						{t("logIn")}
					</Button>
					<Button
						variant="outlineWhite"
						size="lg"
						onClick={() => setIsAuthOpen(true)}>
						{t("createAccount")}
					</Button>
				</div>

				<CountdownStrip className="absolute right-4 bottom-10 left-4 z-10 lg:right-0 lg:bottom-12 lg:left-0" />
			</div>
		</section>
		</>
	);
}
