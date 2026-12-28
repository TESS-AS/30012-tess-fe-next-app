"use client";

import { useEffect, useRef, useState } from "react";

import {
	DATE_OPS,
	NUMBER_OPS,
	OP_SHORT,
	TEXT_OPS,
	type ColumnFilter,
	type FilterOp,
} from "@/lib/all-hoses";
import { cn } from "@/lib/utils";
import { Search, X } from "lucide-react";
import { useTranslations } from "next-intl";

const EMPTY: ColumnFilter = { op: "contains", value: "" };

export function HoseColumnFilter({
	kind,
	value,
	onChange,
}: {
	kind: "text" | "number" | "date";
	value: ColumnFilter | undefined;
	onChange: (next: ColumnFilter | undefined) => void;
}) {
	const t = useTranslations("AllHoses");
	const filter = value ?? EMPTY;
	const [open, setOpen] = useState(false);
	const [active, setActive] = useState(0);
	const rootRef = useRef<HTMLDivElement>(null);
	const menuRef = useRef<HTMLDivElement>(null);
	const ops = kind === "date" ? DATE_OPS : kind === "number" ? NUMBER_OPS : TEXT_OPS;
	const disabled = filter.op === "empty" || filter.op === "notEmpty";

	useEffect(() => {
		if (open) menuRef.current?.focus();
	}, [open]);

	useEffect(() => {
		if (!open) return;
		const onDoc = (e: MouseEvent) => {
			if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
		};
		const onScroll = () => setOpen(false);
		document.addEventListener("mousedown", onDoc);
		window.addEventListener("scroll", onScroll, true);
		return () => {
			document.removeEventListener("mousedown", onDoc);
			window.removeEventListener("scroll", onScroll, true);
		};
	}, [open]);

	const applyOp = (op: FilterOp) => {
		const next: ColumnFilter = {
			op,
			value: op === "empty" || op === "notEmpty" ? "" : filter.value,
			valueTo: op === "between" ? filter.valueTo : undefined,
		};
		onChange(
			next.op === "contains" && !next.value ? undefined : next,
		);
		setOpen(false);
	};

	const setValue = (nextValue: string, which: "value" | "valueTo" = "value") => {
		const next = { ...filter, [which]: nextValue };
		if (
			next.op === "contains" &&
			!next.value &&
			!next.valueTo
		) {
			onChange(undefined);
			return;
		}
		onChange(next);
	};

	return (
		<div
			ref={rootRef}
			className="relative flex h-8 items-center gap-1">
			<button
				type="button"
				aria-haspopup="listbox"
				aria-expanded={open}
				onClick={() => {
					setActive(Math.max(0, ops.indexOf(filter.op)));
					setOpen((v) => !v);
				}}
				onKeyDown={(e) => {
					if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") {
						e.preventDefault();
						setOpen(true);
					}
				}}
				className="inline-flex h-7 min-w-8 items-center justify-center rounded border border-[#C1C4C2] bg-white px-1 text-[11px] font-semibold text-[#0F1912]">
				{OP_SHORT[filter.op]}
			</button>
			<div className="relative min-w-0 flex-1">
				<Search className="pointer-events-none absolute top-1/2 left-1.5 h-3.5 w-3.5 -translate-y-1/2 text-[#5A615D]" />
				<input
					value={filter.value}
					disabled={disabled}
					type={kind === "date" && (filter.op === "before" || filter.op === "after" || filter.op === "between") ? "date" : "text"}
					onChange={(e) => setValue(e.target.value)}
					className="h-7 w-full rounded border border-[#C1C4C2] bg-white pr-6 pl-6 text-xs text-[#0F1912] outline-none disabled:bg-[#F8F9F8]"
				/>
				{filter.value && !disabled ? (
					<button
						type="button"
						aria-label={t("clearField")}
						onClick={() => setValue("")}
						className="absolute top-1/2 right-1 -translate-y-1/2 text-[#5A615D]">
						<X className="h-3 w-3" />
					</button>
				) : null}
			</div>
			{filter.op === "between" ? (
				<input
					type="date"
					value={filter.valueTo ?? ""}
					onChange={(e) => setValue(e.target.value, "valueTo")}
					className="h-7 w-[108px] rounded border border-[#C1C4C2] bg-white px-1 text-xs"
				/>
			) : null}
			{open ? (
				<div
					ref={menuRef}
					role="listbox"
					tabIndex={-1}
					className="absolute top-8 left-0 z-30 w-52 rounded-md border border-[#E8EAE9] bg-white py-1 shadow-lg"
					onKeyDown={(e) => {
						if (e.key === "Escape") {
							e.preventDefault();
							setOpen(false);
						}
						if (e.key === "ArrowDown") {
							e.preventDefault();
							setActive((i) => Math.min(ops.length - 1, i + 1));
						}
						if (e.key === "ArrowUp") {
							e.preventDefault();
							setActive((i) => Math.max(0, i - 1));
						}
						if (e.key === "Enter") {
							e.preventDefault();
							applyOp(ops[active]);
						}
					}}>
					<p className="px-3 py-1 text-xs font-semibold text-[#5A615D]">
						{t("selectFilter")}
					</p>
					{ops.map((op, i) => (
						<button
							key={op}
							type="button"
							role="option"
							aria-selected={filter.op === op}
							onMouseEnter={() => setActive(i)}
							onClick={() => applyOp(op)}
							className={cn(
								"flex w-full items-center justify-between px-3 py-1.5 text-left text-sm text-[#0F1912]",
								(filter.op === op || active === i) && "bg-[#DCF7E0]",
							)}>
							<span className="flex items-center gap-2">
								<span className="w-6 text-center text-xs font-semibold">
									{OP_SHORT[op]}
								</span>
								{t(`ops.${op}`)}
							</span>
							{filter.op === op ? <span>✓</span> : null}
						</button>
					))}
				</div>
			) : null}
		</div>
	);
}
