"use client";

import { ReactNode, useEffect, useState } from "react";

import ProductDetailsModal from "@/app/[locale]/profile/(components)/product-details-modal";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Link } from "@/i18n/navigation";
import {
	CART_KIT_PROTECTION_KEYS,
	getCartKitExtras,
	getCartKitPartEntries,
	readCartKitImageUrl,
} from "@/lib/cart-kit";
import type { CartKitItem, HoseComponent } from "@/types/carts.types";
import { formatNorwegianCurrency } from "@/utils/formatCurrency";
import {
	ChevronDown,
	ChevronUp,
	CircleAlert,
	CircleCheck,
	Info,
	Link2,
	Pencil,
	Plus,
	Trash2,
	X,
} from "lucide-react";
import Image from "next/image";
import { useTranslations } from "next-intl";

type LineTotal = (itemNumber: string, quantity: number) => number;

export type HoseProtectionKind =
	| "spiralProtection"
	| "protectionSleeve"
	| "heatFireProtection";

const PROTECTION_KINDS: HoseProtectionKind[] = [
	"spiralProtection",
	"protectionSleeve",
	"heatFireProtection",
];

const PROTECTION_FIELD_BY_KIND: Record<
	HoseProtectionKind,
	(typeof CART_KIT_PROTECTION_KEYS)[number]
> = {
	spiralProtection: "spiralGuard",
	protectionSleeve: "sleeveGuard",
	heatFireProtection: "wrapGuard",
};

const PROTECTION_KIND_BY_FIELD: Record<
	(typeof CART_KIT_PROTECTION_KEYS)[number],
	HoseProtectionKind
> = {
	spiralGuard: "spiralProtection",
	sleeveGuard: "protectionSleeve",
	wrapGuard: "heatFireProtection",
};

function ItemNumberButton({
	itemNumber,
	onOpen,
}: {
	itemNumber: string;
	onOpen: (itemNumber: string) => void;
}) {
	return (
		<button
			type="button"
			onClick={(event) => {
				event.stopPropagation();
				onOpen(itemNumber);
			}}
			className="cursor-pointer text-[#003D1A] underline-offset-2 hover:underline">
			{itemNumber}
		</button>
	);
}

type CartKitRowProps = {
	kit: CartKitItem;
	expanded: boolean;
	onToggle: () => void;
	onRemove: (event: React.MouseEvent) => void;
	removing: boolean;
	kitTotal: number;
	lineTotal: LineTotal;
	priceInputSlot?: (itemNumber: string) => ReactNode;
	warehouseName?: string;
	inStock?: boolean;
	notOrderable?: boolean;
	onLengthChange?: (hoseLengthMm: number) => void | Promise<void>;
	/** 4705: add protection to the assembled hose (spiral, sleeve, heat/fire). */
	onAddProtection?: (kind: HoseProtectionKind) => Promise<void>;
};

type PartLine = {
	key: string;
	name: string;
	itemNumber: string;
	quantity: number;
	note?: string;
	imageUrl?: string;
};

function hasItemNumber(
	part: Partial<HoseComponent> | null | undefined,
): part is HoseComponent {
	return (
		!!part &&
		typeof part.itemNumber === "string" &&
		part.itemNumber.trim().length > 0
	);
}

function groupParts(
	parts: Array<HoseComponent | null | undefined>,
	keyPrefix: string,
): PartLine[] {
	const grouped = new Map<string, PartLine>();
	for (const part of parts) {
		if (!hasItemNumber(part)) continue;
		const itemNumber = part.itemNumber.trim();
		const quantity =
			Number.isFinite(Number(part.quantity)) && Number(part.quantity) > 0
				? Number(part.quantity)
				: 1;
		const imageUrl = readCartKitImageUrl(part);
		const existing = grouped.get(itemNumber);
		if (existing) {
			existing.quantity += quantity;
			existing.imageUrl ??= imageUrl;
			continue;
		}
		grouped.set(itemNumber, {
			key: `${keyPrefix}-${itemNumber}`,
			name: part.name?.trim() || itemNumber,
			itemNumber,
			quantity,
			imageUrl,
		});
	}
	return [...grouped.values()];
}

const SERVICE_NAME_KEYS = {
	pressingItem: "serviceNames.pressingItem",
	jetCleanItem: "serviceNames.jetCleanItem",
	pressureTestItem: "serviceNames.pressureTestItem",
	electricControl: "serviceNames.electricControl",
	pinPrickItem: "serviceNames.pinPrickItem",
	hoseProtection: "serviceNames.hoseProtection",
	spiralGuard: "serviceNames.spiralGuard",
	welding: "serviceNames.welding",
	marking: "serviceNames.marking",
	finalInspection: "serviceNames.finalInspection",
} as const;

function serviceName(
	t: (
		key: (typeof SERVICE_NAME_KEYS)[keyof typeof SERVICE_NAME_KEYS],
	) => string,
	key: string,
) {
	const messageKey = SERVICE_NAME_KEYS[key as keyof typeof SERVICE_NAME_KEYS];
	return messageKey ? t(messageKey) : "";
}

function readOriginalLengthMm(
	hose: CartKitItem["hose"] | undefined,
): number | undefined {
	if (!hose) return undefined;
	const record = hose as Record<string, unknown>;
	for (const key of [
		"originalLengthMm",
		"previousLengthMm",
		"lengthMmFrom",
		"oldLengthMm",
	]) {
		const value = Number(record[key]);
		if (Number.isFinite(value) && value > 0) return value;
	}
	return undefined;
}

function formatQuantity(quantity: number) {
	return new Intl.NumberFormat("nb-NO", {
		maximumFractionDigits: 2,
	}).format(quantity);
}

function Section({
	title,
	open,
	onToggle,
	children,
}: {
	title: string;
	open: boolean;
	onToggle: () => void;
	children?: ReactNode;
}) {
	return (
		<div className="border-t border-[#E8EAE9]">
			<button
				type="button"
				onClick={onToggle}
				className="flex w-full items-center justify-between px-4 py-3 text-left text-sm font-semibold text-[#0F1912]">
				{title}
				{open ? (
					<ChevronUp className="h-4 w-4 text-[#5A615D]" />
				) : (
					<ChevronDown className="h-4 w-4 text-[#5A615D]" />
				)}
			</button>
			{open ? <div className="space-y-3 px-4 pb-4">{children}</div> : null}
		</div>
	);
}

function PartCard({
	label,
	line,
	price,
	priceInputSlot,
	seeDetailsLabel,
	nameLabel,
	itemNumberLabel,
	detailsHref,
	extra,
	onOpenProduct,
}: {
	label?: string;
	line: PartLine;
	price: number;
	priceInputSlot?: ReactNode;
	seeDetailsLabel?: string;
	nameLabel: string;
	itemNumberLabel: string;
	detailsHref?: string;
	extra?: ReactNode;
	onOpenProduct?: (itemNumber: string) => void;
}) {
	return (
		<div className="space-y-2">
			{label ? (
				<p className="text-xs font-medium text-[#5A615D]">{label}</p>
			) : null}
			<div className="space-y-3 rounded-md border border-[#E8EAE9] bg-[#FAFBFA] p-3">
				<div className="flex flex-col gap-3 sm:flex-row sm:items-center">
					<div className="relative h-14 w-14 shrink-0 overflow-hidden rounded border border-[#E8EAE9] bg-white">
						{line.imageUrl ? (
							<Image
								src={line.imageUrl}
								alt=""
								fill
								sizes="56px"
								className="object-contain"
							/>
						) : null}
					</div>
					<div className="min-w-0 flex-1">
						<p className="text-sm text-[#0F1912]">
							<span className="text-[#5A615D]">{nameLabel}: </span>
							<span className="font-semibold">{line.name}</span>
						</p>
						<p className="mt-0.5 text-xs text-[#5A615D]">
							{itemNumberLabel}:{" "}
							{onOpenProduct ? (
								<ItemNumberButton
									itemNumber={line.itemNumber}
									onOpen={onOpenProduct}
								/>
							) : (
								line.itemNumber
							)}
						</p>
						{line.note ? (
							<p className="mt-1 text-xs text-[#5A615D]">{line.note}</p>
						) : null}
					</div>
					<div className="flex shrink-0 items-center gap-3">
						{seeDetailsLabel && detailsHref ? (
							<Link
								href={detailsHref}
								className="rounded-md border border-[#D5D9D7] bg-white px-3 py-1.5 text-xs text-[#0F1912] hover:border-[#009640]">
								{seeDetailsLabel}
							</Link>
						) : null}
						{priceInputSlot}
						<div
							className={`flex items-center ${
								(seeDetailsLabel && detailsHref) || priceInputSlot
									? "border-l border-[#E8EAE9] pl-3"
									: ""
							}`}>
							<span className="w-14 shrink-0 text-sm whitespace-nowrap text-[#5A615D] tabular-nums">
								{formatQuantity(line.quantity)}x
							</span>
							<span className="w-28 shrink-0 text-sm font-semibold whitespace-nowrap text-[#0F1912] tabular-nums">
								{formatNorwegianCurrency(price)}
							</span>
						</div>
					</div>
				</div>
				{extra}
			</div>
		</div>
	);
}

function ExtraEquipmentCard({
	line,
	price,
	seeDetailsLabel,
	editLabel,
	removeLabel,
	detailsHref,
	itemNumberLabel,
	onEdit,
	onRemove,
	onOpenProduct,
}: {
	line: PartLine;
	price: number;
	seeDetailsLabel: string;
	editLabel: string;
	removeLabel: string;
	detailsHref: string;
	itemNumberLabel: string;
	onEdit?: () => void;
	onRemove?: () => void;
	onOpenProduct?: (itemNumber: string) => void;
}) {
	return (
		<div className="flex flex-col gap-3 rounded-md border border-[#E8EAE9] bg-[#FAFBFA] p-3 sm:flex-row sm:items-center">
			<div className="relative h-14 w-14 shrink-0 overflow-hidden rounded border border-[#E8EAE9] bg-white">
				{line.imageUrl ? (
					<Image
						src={line.imageUrl}
						alt=""
						fill
						sizes="56px"
						className="object-contain"
					/>
				) : null}
			</div>
			<div className="min-w-0 flex-1">
				<p className="text-sm font-semibold text-[#0F1912]">{line.name}</p>
				<p className="mt-0.5 text-xs text-[#5A615D]">
					{itemNumberLabel}:{" "}
					{onOpenProduct ? (
						<ItemNumberButton
							itemNumber={line.itemNumber}
							onOpen={onOpenProduct}
						/>
					) : (
						line.itemNumber
					)}
				</p>
				{line.note ? (
					<ul className="mt-1 list-disc pl-4 text-xs text-[#5A615D]">
						<li>{line.note}</li>
					</ul>
				) : null}
			</div>
			<div className="flex shrink-0 items-center gap-2">
				<Link
					href={detailsHref}
					className="rounded-md border border-[#D5D9D7] bg-white px-3 py-1.5 text-xs text-[#0F1912] hover:border-[#009640]">
					{seeDetailsLabel}
				</Link>
				{/* 4705: only show edit/remove when the cart can handle them */}
				{onEdit ? (
					<button
						type="button"
						aria-label={editLabel}
						onClick={onEdit}
						className="flex h-8 w-8 items-center justify-center rounded-md border border-[#D5D9D7] bg-white text-[#0F1912]">
						<Pencil className="h-3.5 w-3.5" />
					</button>
				) : null}
				{onRemove ? (
					<button
						type="button"
						aria-label={removeLabel}
						onClick={onRemove}
						className="flex h-8 w-8 items-center justify-center rounded-md border border-[#D5D9D7] bg-white text-[#0F1912]">
						<Trash2 className="h-3.5 w-3.5" />
					</button>
				) : null}
				<div className="flex items-center border-l border-[#E8EAE9] pl-3">
					<span className="w-14 shrink-0 text-sm whitespace-nowrap text-[#5A615D] tabular-nums">
						{formatQuantity(line.quantity)}x
					</span>
					<span className="w-28 shrink-0 text-sm font-semibold whitespace-nowrap text-[#0F1912] tabular-nums">
						{formatNorwegianCurrency(price)}
					</span>
				</div>
			</div>
		</div>
	);
}

export function CartKitRow({
	kit,
	expanded,
	onToggle,
	onRemove,
	removing,
	kitTotal,
	lineTotal,
	priceInputSlot,
	warehouseName,
	inStock,
	notOrderable = false,
	onLengthChange,
	onAddProtection,
}: CartKitRowProps) {
	const t = useTranslations("Cart.kit");
	const tCart = useTranslations("Cart");
	const tOptions = useTranslations("HoseConfigurator.step2.options");
	const [addingProtection, setAddingProtection] = useState(false);
	const addProtection = async (kind: HoseProtectionKind) => {
		if (!onAddProtection || addingProtection) return;
		setAddingProtection(true);
		try {
			await onAddProtection(kind);
		} finally {
			setAddingProtection(false);
		}
	};
	const [selected, setSelected] = useState(false);
	const [mainOpen, setMainOpen] = useState(true);
	const [extrasOpen, setExtrasOpen] = useState(true);
	const [servicesOpen, setServicesOpen] = useState(false);
	const [lengthChangeDismissed, setLengthChangeDismissed] = useState(false);
	const [sessionOriginalLengthMm, setSessionOriginalLengthMm] = useState<
		number | undefined
	>(() => readOriginalLengthMm(kit.hose));
	const [draftLength, setDraftLength] = useState(() =>
		kit.hose?.lengthMm != null && kit.hose.lengthMm > 0
			? String(kit.hose.lengthMm)
			: "",
	);
	const [isSavingLength, setIsSavingLength] = useState(false);
	const [productItemNumber, setProductItemNumber] = useState<string>();

	const ferrules = groupParts([kit.ferrule1, kit.ferrule2], "ferrule");
	const inserts = groupParts([kit.insert1, kit.insert2], "insert");
	const hoseLine: PartLine | null = hasItemNumber(kit.hose)
		? {
				key: "hose",
				name: kit.hose.itemName?.trim() || kit.hose.itemNumber,
				itemNumber: kit.hose.itemNumber.trim(),
				imageUrl: readCartKitImageUrl(kit.hose),
				quantity:
					Number.isFinite(Number(kit.hose.quantity)) &&
					Number(kit.hose.quantity) > 0
						? Number(kit.hose.quantity)
						: 1,
			}
		: null;

	const mainCount = (hoseLine ? 1 : 0) + ferrules.length + inserts.length;
	const extras = getCartKitExtras(kit).map((entry) => {
		const endMatch = entry.key.match(/End([12])$/i);
		const protectionKind =
			PROTECTION_KIND_BY_FIELD[
				entry.key as (typeof CART_KIT_PROTECTION_KEYS)[number]
			];
		return {
			key: entry.key,
			name: protectionKind
				? tOptions(protectionKind)
				: entry.name || entry.itemNumber,
			itemNumber: entry.itemNumber,
			quantity: entry.quantity,
			imageUrl: entry.imageUrl,
			note: endMatch ? t("endYes", { end: endMatch[1] }) : undefined,
		} satisfies PartLine;
	});
	const addedProtectionFields = new Set(
		getCartKitPartEntries(kit.protection).map((entry) => entry.key),
	);
	const remainingProtectionKinds = PROTECTION_KINDS.filter(
		(kind) => !addedProtectionFields.has(PROTECTION_FIELD_BY_KIND[kind]),
	);
	const services = getCartKitPartEntries(kit.services).map((entry) => ({
		key: entry.key,
		name: serviceName(t, entry.key) || entry.name || entry.itemNumber,
		itemNumber: entry.itemNumber,
		quantity: entry.quantity,
		imageUrl: entry.imageUrl,
	}));

	const lengthMm = kit.hose?.lengthMm;
	const apiOriginalLengthMm = readOriginalLengthMm(kit.hose);
	const originalLengthMm = apiOriginalLengthMm ?? sessionOriginalLengthMm;
	const displayLengthMm = Number(draftLength);
	const lengthWasChanged =
		Number.isFinite(displayLengthMm) &&
		displayLengthMm > 0 &&
		originalLengthMm != null &&
		originalLengthMm !== displayLengthMm;
	const title = kit.hose?.itemDescription?.trim()
		? kit.hose.itemDescription
		: [kit.hose?.itemNumber, lengthMm ? `${lengthMm} mm` : ""]
				.filter(Boolean)
				.join(" × ");

	useEffect(() => {
		if (apiOriginalLengthMm != null) {
			setSessionOriginalLengthMm(apiOriginalLengthMm);
		}
	}, [apiOriginalLengthMm]);

	useEffect(() => {
		if (lengthMm != null && lengthMm > 0) {
			setDraftLength(String(lengthMm));
		}
	}, [lengthMm]);

	const commitLengthChange = async () => {
		if (!onLengthChange || isSavingLength) return;
		const next = Number(draftLength);
		if (!Number.isFinite(next) || next <= 0) {
			if (lengthMm != null && lengthMm > 0) setDraftLength(String(lengthMm));
			return;
		}
		if (next === lengthMm) return;
		setIsSavingLength(true);
		try {
			await onLengthChange(next);
			setLengthChangeDismissed(false);
		} catch {
			if (lengthMm != null && lengthMm > 0) setDraftLength(String(lengthMm));
		} finally {
			setIsSavingLength(false);
		}
	};

	const hoseDetailsHref = `/profile?tab=hose-orders&hoseId=${encodeURIComponent(kit.hexagonId)}`;
	const partLabels = {
		seeDetailsLabel: t("seeDetails"),
		nameLabel: t("name"),
		itemNumberLabel: t("itemNumber"),
		detailsHref: hoseDetailsHref,
	};

	return (
		<div className="border-lightGray overflow-hidden rounded-md border">
			<div className="flex flex-col md:flex-row md:items-center md:justify-between">
				<div className="flex min-w-0 flex-1 items-stretch">
					<div className="flex items-center border-r border-[#E8EAE9] px-6 sm:px-8">
						<Checkbox
							checked={selected}
							onCheckedChange={(checked) => setSelected(checked === true)}
							aria-label={title || kit.hexagonId}
							className="mx-2.5 my-10"
						/>
					</div>
					<button
						type="button"
						aria-expanded={expanded}
						onClick={onToggle}
						className="flex min-w-0 flex-1 items-start gap-3 py-5 pl-5 text-left">
						{expanded ? (
							<ChevronUp className="h-4 w-4 shrink-0 self-center text-[#5A615D]" />
						) : (
							<ChevronDown className="h-4 w-4 shrink-0 self-center text-[#5A615D]" />
						)}
						<span className="min-w-0">
							<span className="block text-sm text-[#0F1912]">
								<span className="font-semibold">ID: {kit.hexagonId}</span>
								{title ? (
									<span className="ml-2 text-[#5A615D]">{title}</span>
								) : null}
							</span>
							{kit.s1?.s1Name || kit.s2?.s2Name ? (
								<span className="mt-1 block text-xs text-[#5A615D]">
									{[kit.s1?.s1Name, kit.s2?.s2Name].filter(Boolean).join(" · ")}
								</span>
							) : null}
							{warehouseName ? (
								<span
									className={`mt-1 flex items-center gap-1 text-xs ${
										inStock ? "text-[#009640]" : "text-[#5A615D]"
									}`}>
									{inStock ? (
										<CircleCheck className="h-3.5 w-3.5" />
									) : (
										<CircleAlert className="h-3.5 w-3.5 text-[#E3A008]" />
									)}
									{inStock
										? t("inStock", { warehouse: warehouseName })
										: t("outOfStock", { warehouse: warehouseName })}
								</span>
							) : null}
							{(lengthMm || extras.length > 0 || services.length > 0) && (
								<span className="mt-3 flex flex-wrap gap-2">
									{lengthMm ? (
										<span className="rounded-full bg-[#F3F4F3] px-2.5 py-1 text-xs text-[#0F1912]">
											{t("length", { length: formatQuantity(lengthMm) })}
										</span>
									) : null}
									{extras.length > 0 ? (
										<span className="rounded-full bg-[#F3F4F3] px-2.5 py-1 text-xs text-[#0F1912]">
											{t("extraEquipment", { count: extras.length })}
										</span>
									) : null}
									{services.length > 0 ? (
										<span className="rounded-full bg-[#F3F4F3] px-2.5 py-1 text-xs text-[#0F1912]">
											{t("services", { count: services.length })}
										</span>
									) : null}
								</span>
							)}
						</span>
					</button>
				</div>

				<div className="flex items-center justify-between gap-4 px-4 py-3 md:justify-end md:py-0 md:pr-6 md:pl-4">
					<span className="font-semibold whitespace-nowrap">
						{formatNorwegianCurrency(kitTotal)}
					</span>
					<Button
						className="w-4 p-0"
						size="icon"
						variant="ghost"
						onClick={onRemove}>
						{removing ? (
							<div className="border-t-primary h-4 w-4 animate-spin rounded-full border-2 border-gray-300" />
						) : (
							<Trash2 className="h-4 w-4 text-[#C81E1E]" />
						)}
					</Button>
				</div>
			</div>

			{notOrderable ? (
				<p className="border-t border-[#E8EAE9] px-4 py-2 text-sm text-[#5A615D] md:px-6">
					{tCart("hoseNotOrderable")}
				</p>
			) : null}

			{expanded ? (
				<div>
					<Section
						title={t("mainComponents", { count: mainCount })}
						open={mainOpen}
						onToggle={() => setMainOpen((open) => !open)}>
						{hoseLine ? (
							<PartCard
								label={t("hose")}
								line={hoseLine}
								price={lineTotal(hoseLine.itemNumber, hoseLine.quantity)}
								priceInputSlot={priceInputSlot?.(hoseLine.itemNumber)}
								{...partLabels}
								onOpenProduct={setProductItemNumber}
								extra={
									lengthMm != null || onLengthChange ? (
										<div className="flex flex-wrap items-center gap-3 border-t border-[#E8EAE9] pt-3">
											<span className="flex items-center gap-1.5 text-sm text-[#0F1912]">
												{t("changeLength")}
												<Info
													className="h-4 w-4 text-[#009640]"
													aria-hidden
												/>
											</span>
											<div className="flex items-center">
												<input
													inputMode="numeric"
													value={draftLength}
													disabled={isSavingLength || !onLengthChange}
													aria-label={t("changeLength")}
													onChange={(event) => {
														const nextValue = event.target.value.replace(
															/[^\d]/g,
															"",
														);
														const next = Number(nextValue);
														if (
															sessionOriginalLengthMm == null &&
															apiOriginalLengthMm == null &&
															lengthMm != null &&
															lengthMm > 0 &&
															Number.isFinite(next) &&
															next > 0 &&
															next !== lengthMm
														) {
															setSessionOriginalLengthMm(lengthMm);
														}
														setDraftLength(nextValue);
													}}
													onBlur={() => {
														void commitLengthChange();
													}}
													onKeyDown={(event) => {
														if (event.key === "Enter") {
															event.currentTarget.blur();
														}
													}}
													className="h-9 w-20 rounded-l-md border border-[#D5D9D7] bg-white px-3 text-sm text-[#0F1912] disabled:bg-[#F3F4F3]"
												/>
												<span className="flex h-9 items-center rounded-r-md border border-l-0 border-[#D5D9D7] bg-[#F3F4F3] px-3 text-sm text-[#5A615D]">
													{t("unitMm")}
												</span>
											</div>
											{!lengthChangeDismissed && lengthWasChanged ? (
												<span className="inline-flex items-center gap-1.5 rounded-md bg-[#EEF0FF] px-2.5 py-1 text-xs text-[#5B4DFF]">
													<Link2
														className="h-3.5 w-3.5"
														aria-hidden
													/>
													{t("lengthChanged", {
														from: formatQuantity(originalLengthMm ?? 0),
														to: formatQuantity(displayLengthMm),
													})}
													<button
														type="button"
														aria-label={t("dismissLengthChange")}
														onClick={() => setLengthChangeDismissed(true)}
														className="text-[#5B4DFF]">
														<X className="h-3.5 w-3.5" />
													</button>
												</span>
											) : null}
										</div>
									) : null
								}
							/>
						) : null}
						{ferrules.length > 0 ? (
							<div className="space-y-2">
								<p className="text-xs font-medium text-[#5A615D]">
									{t("ferrule")}
								</p>
								{ferrules.map((line) => (
									<PartCard
										key={line.key}
										line={line}
										price={lineTotal(line.itemNumber, line.quantity)}
										priceInputSlot={priceInputSlot?.(line.itemNumber)}
										{...partLabels}
										onOpenProduct={setProductItemNumber}
									/>
								))}
							</div>
						) : null}
						{inserts.length > 0 ? (
							<div className="space-y-2">
								<p className="text-xs font-medium text-[#5A615D]">
									{t("insert")}
								</p>
								{inserts.map((line) => (
									<PartCard
										key={line.key}
										line={line}
										price={lineTotal(line.itemNumber, line.quantity)}
										priceInputSlot={priceInputSlot?.(line.itemNumber)}
										{...partLabels}
										onOpenProduct={setProductItemNumber}
									/>
								))}
							</div>
						) : null}
					</Section>

					<Section
						title={t("extraEquipment", { count: extras.length })}
						open={extrasOpen}
						onToggle={() => setExtrasOpen((open) => !open)}>
						{extras.map((line) => (
							<ExtraEquipmentCard
								key={line.key}
								line={line}
								price={lineTotal(line.itemNumber, line.quantity)}
								seeDetailsLabel={t("seeDetails")}
								editLabel={t("editEquipment")}
								removeLabel={t("removeEquipment")}
								detailsHref={hoseDetailsHref}
								itemNumberLabel={t("itemNumber")}
								onOpenProduct={setProductItemNumber}
							/>
						))}
						{/* 4705: the button had no handler. It now opens the same
							protection choices as the hose configurator. */}
						{onAddProtection && remainingProtectionKinds.length > 0 ? (
							<DropdownMenu>
								<DropdownMenuTrigger asChild>
									<Button
										type="button"
										variant="outline"
										disabled={addingProtection}
										className="h-9 bg-white">
										<Plus className="mr-1 h-4 w-4" />
										{t("addProtection")}
									</Button>
								</DropdownMenuTrigger>
								<DropdownMenuContent align="start">
									{remainingProtectionKinds.map((kind) => (
										<DropdownMenuItem
											key={kind}
											onSelect={() => void addProtection(kind)}>
											{tOptions(kind)}
										</DropdownMenuItem>
									))}
								</DropdownMenuContent>
							</DropdownMenu>
						) : null}
					</Section>

					<Section
						title={t("services", { count: services.length })}
						open={servicesOpen}
						onToggle={() => setServicesOpen((open) => !open)}>
						{services.map((line) => (
							<PartCard
								key={line.key}
								line={line}
								price={lineTotal(line.itemNumber, line.quantity)}
								priceInputSlot={priceInputSlot?.(line.itemNumber)}
								nameLabel={partLabels.nameLabel}
								itemNumberLabel={partLabels.itemNumberLabel}
								onOpenProduct={setProductItemNumber}
							/>
						))}
					</Section>
				</div>
			) : null}
			<ProductDetailsModal
				isOpen={!!productItemNumber}
				onClose={() => setProductItemNumber(undefined)}
				hoseDetails={null}
				itemNumber={productItemNumber}
			/>
		</div>
	);
}
