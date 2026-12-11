import { ReactNode } from "react";

import { HelpBreadcrumb } from "@/components/legal/help-breadcrumb";
import { HelpSidebar } from "@/components/legal/help-sidebar";

/** 4648 – Shared layout for the footer/help pages. Keeps the normal app
 *  header and footer (from the parent layout) and adds the "Hjelp og vilkår"
 *  sidebar. Stacks on mobile. */
export default function HelpLayout({ children }: { children: ReactNode }) {
	return (
		<div className="container mx-auto px-4 py-8 lg:px-0">
			<HelpBreadcrumb />
			<div className="grid grid-cols-1 gap-6 md:grid-cols-12 md:gap-10">
				<aside className="md:col-span-3">
					<div className="md:sticky md:top-6">
						<p className="mb-2 hidden px-1 text-xs font-medium tracking-wide text-[#5A615D] uppercase md:block">
							Hjelp og vilkår
						</p>
						<HelpSidebar />
					</div>
				</aside>
				<div className="min-w-0 md:col-span-9">{children}</div>
			</div>
		</div>
	);
}
