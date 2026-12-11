"use client";

import { InfoPage } from "@/components/info-page";
import { useAppContext } from "@/lib/appContext";
import { useTranslations } from "next-intl";

import { useFaqCategories } from "./hooks";

export default function FaqPage() {
	const t = useTranslations("Faq");
	const { setIsAuthOpen } = useAppContext();
	const categories = useFaqCategories(() => setIsAuthOpen(true));

	return <InfoPage title={t("title")} categories={categories} withFeedback />;
}
