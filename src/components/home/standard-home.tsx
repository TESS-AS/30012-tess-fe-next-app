import MainCategorySection from "@/components/categories/main-categories";
import { CustomerWebPromo } from "@/components/customer-web-promo";
import { HomeBannerWithCategories } from "@/components/home/home-banner-with-categories";
import { WelcomeSection } from "@/components/home/welcome-section";
import { Quote } from "@/components/quote";

/** Everything that was in app/[locale]/page.tsx before the agreement
 *  landing routing was added. Pulled out so the home-router can swap it
 *  for AgreementLanding without changing what unauth/non-agreement users
 *  see today. */
export function StandardHome() {
	return (
		<div className="mt-[-20px] flex flex-col gap-8 md:gap-16">
			<MainCategorySection />
			<WelcomeSection />
			<div className="flex flex-col">
				<Quote />
				<HomeBannerWithCategories />
			</div>
			<CustomerWebPromo />
		</div>
	);
}
