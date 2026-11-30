"use client";

import { useMemo } from "react";

import { VegaEmbed } from "react-vega";

interface ChartMessageProps {
	title: string | null;
	spec: Record<string, unknown>;
	rows: Record<string, unknown>[] | undefined;
}

/**
 * Renders a vega-lite chart from a BE-sanitised spec + the dataset rows
 * (looked up from the useAgentChat `datasets` map by datasetId).
 *
 * BE strips every `data` / `url` / `loader` field from the spec before it
 * leaves the server — we re-inject the rows here as `data.values`. This
 * boundary is why the chart can be trusted even though vega-lite can in
 * theory reference remote URLs.
 *
 * `VegaEmbed` auto-detects the spec flavour from `$schema` — BE's prepareSpec
 * sets it to vega-lite v5, so we don't have to pass a mode flag.
 */
export function ChartMessage({ title, spec, rows }: ChartMessageProps) {
	const resolvedSpec = useMemo(
		() => ({
			...spec,
			data: { values: rows ?? [] },
			width: "container",
		}),
		[spec, rows],
	) as Record<string, unknown>;

	if (!rows || rows.length === 0) {
		return (
			<div className="rounded-md border border-[#E8EAE9] bg-[#F8F9F8] p-4 text-sm text-[#5A615D]">
				Ingen data å vise i grafen.
			</div>
		);
	}

	return (
		<div className="w-full rounded-md border border-[#E8EAE9] bg-white p-4">
			{title && (
				<h4 className="mb-3 text-sm font-semibold text-[#0F1912]">{title}</h4>
			)}
			<VegaEmbed
				spec={resolvedSpec as never}
				options={{ actions: false, renderer: "svg" }}
			/>
		</div>
	);
}
