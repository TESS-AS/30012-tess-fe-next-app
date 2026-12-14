"use client";

import { useState, type ReactNode } from "react";

import {
	Sheet,
	SheetContent,
	SheetHeader,
	SheetTitle,
	SheetTrigger,
} from "@/components/ui/sheet";
import { buildDatasheet } from "@/lib/product-datasheet";
import { ExternalLink, FileText, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "react-toastify";

interface ProductDocumentsDrawerProps {
	columnAttributes: Record<string, any> | null | undefined;
	selectedItemNumber?: string;
	firstItemNumber?: string;
	locale: string;
	name: string;
	productNumber?: string;
	imageUrl?: string;
	application?: string;
	gtin?: string | null;
	variants?: Array<{ itemNumber?: string }>;
	profile?: { defaultCustomerNumber?: string; defaultCompanyNumber?: string; defaultWarehouseNumber?: string } | null;
	isSapCustomer?: boolean;
	/** Optional custom trigger; must accept click via asChild (e.g. Button). */
	trigger?: ReactNode;
}

export function ProductDocumentsDrawer({
	columnAttributes,
	selectedItemNumber,
	firstItemNumber,
	locale,
	name,
	imageUrl,
	application,
	gtin,
	trigger,
	variants = [],
	isSapCustomer,
}: ProductDocumentsDrawerProps) {
	const t = useTranslations("Product");
	const [open, setOpen] = useState(false);
	const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);

	const currentItemNumber =
		selectedItemNumber?.toString() || firstItemNumber?.toString() || "";
	const hasSDS =
		selectedItemNumber && columnAttributes
			? columnAttributes[selectedItemNumber]?.SDS === "True" ||
				columnAttributes[selectedItemNumber]?.SDS === "true"
			: false;
	const ecoonlineUrl = currentItemNumber
		? `https://app.ecoonline.com/ecosuite/applic/shoplink/shoplink.php?msdsCid=1000435&applicationID=9&msdsLang=1&viewForm=pdf&msdsEr=${currentItemNumber}`
		: "";

	const handleDownloadPdf = async () => {
		if (!columnAttributes || !selectedItemNumber) {
			toast(t("noDataAvailable"), {
				type: "warning",
				position: "bottom-right",
				autoClose: 2000,
			});
			return;
		}

		setIsGeneratingPdf(true);

		try {
			const pdfData = buildDatasheet({
				columnAttributes,
				selectedItemNumber:
					selectedItemNumber?.toString() || firstItemNumber?.toString() || "",
				variants,
				locale,
				name,
				gtin: gtin ?? null,
				application,
				isSapCustomer: Boolean(isSapCustomer),
			});

			const { generateProductPdf } = await import("@/utils/generateProductPdf");
			await generateProductPdf({ ...pdfData, imageUrl, locale });

			toast(
				locale === "no" ? "PDF generert vellykket" : "PDF generated successfully",
				{ type: "success", position: "bottom-right", autoClose: 2000 },
			);
		} catch (error) {
			console.error("Feil ved generering av PDF:", error);
			toast(
				locale === "no" ? "Feil ved generering av PDF" : "Error generating PDF",
				{ type: "error", position: "bottom-right", autoClose: 2000 },
			);
		} finally {
			setIsGeneratingPdf(false);
		}
	};

	const docCount = 1 + (hasSDS && ecoonlineUrl ? 1 : 0);

	return (
		<Sheet open={open} onOpenChange={setOpen}>
			<SheetTrigger asChild>
				{trigger ?? (
					<button
						type="button"
						className="h-auto w-full rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-normal text-black hover:bg-gray-50">
						{locale === "no"
							? `Dokumentasjon (${docCount})`
							: `Documentation (${docCount})`}
					</button>
				)}
			</SheetTrigger>
			<SheetContent
				side="right"
				className="w-full overflow-y-auto sm:max-w-md">
				<SheetHeader>
					<SheetTitle>
						{locale === "no"
							? "Produktinformasjon og dokumenter"
							: "Product information and documents"}
					</SheetTitle>
				</SheetHeader>
				<div className="space-y-4 px-4 pb-6">
					<button
						type="button"
						onClick={handleDownloadPdf}
						disabled={isGeneratingPdf || !columnAttributes}
						className="flex cursor-pointer items-center gap-3 text-left disabled:cursor-not-allowed disabled:opacity-50">
						{isGeneratingPdf ? (
							<Loader2 className="h-5 w-5 animate-spin text-black" />
						) : (
							<FileText className="h-5 w-5 text-black" />
						)}
						<span className="text-sm font-normal text-green-700">
							{locale === "no" ? "Last ned PDF" : "Download PDF"}
						</span>
					</button>

					{hasSDS && ecoonlineUrl && (
						<button
							type="button"
							onClick={() => window.open(ecoonlineUrl, "_blank")}
							className="flex cursor-pointer items-center gap-3 text-left">
							<ExternalLink className="h-5 w-5 text-black" />
							<span className="text-sm font-light text-green-700">
								{locale === "no"
									? "Sikkerhetsdatablad (Ecoonline)"
									: "Safety Data Sheet (Ecoonline)"}
							</span>
						</button>
					)}
				</div>
			</SheetContent>
		</Sheet>
	);
}
