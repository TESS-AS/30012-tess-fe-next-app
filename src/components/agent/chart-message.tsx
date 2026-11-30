"use client";

import { useMemo } from "react";

import { VegaEmbed } from "react-vega";

interface ChartMessageProps {
	title: string | null;
	spec: Record<string, unknown>;
	rows: Record<string, unknown>[] | undefined;
}

/**
 * Renders a vega-lite chart from a BE-sanitised spec.
 *
 * Two data sources, in order:
 *   1. If the spec already carries `data.values` (history replay — BE embeds
 *      the dataset in each chart on `GET /agent/conversations/:id`), use it
 *      as-is. The chart is self-contained; no cache lookup needed.
 *   2. Otherwise (live stream — the SSE `render_chart` tool strips `data`
 *      from the spec and ships rows separately in a `dataset` event), look
 *      up the rows in the useAgentChat `datasets` map by `datasetId` and
 *      inject as `data.values`.
 *
 * `VegaEmbed` auto-detects the spec flavour from `$schema` — BE's prepareSpec
 * sets it to vega-lite v5, so we don't have to pass a mode flag.
 */
export function ChartMessage({ title, spec, rows }: ChartMessageProps) {
	const resolvedSpec = useMemo(() => {
		const existingData = (spec as { data?: { values?: unknown[] } }).data;
		const hasEmbeddedRows =
			!!existingData &&
			Array.isArray(existingData.values) &&
			existingData.values.length > 0;
		return {
			...spec,
			width: "container",
			// Only override data when the spec didn't bring its own. This keeps
			// live-stream specs (empty / absent data) working via the rows prop,
			// and history-replay specs (data.values embedded by BE) untouched.
			...(hasEmbeddedRows ? {} : { data: { values: rows ?? [] } }),
		} as Record<string, unknown>;
	}, [spec, rows]);

	const specHasRows = Array.isArray(
		(resolvedSpec as { data?: { values?: unknown[] } }).data?.values,
	) &&
		((resolvedSpec as { data: { values: unknown[] } }).data.values.length > 0);
	if (!specHasRows) {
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
