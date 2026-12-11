"use client";

/** 4648 – "Finn ditt servicesenter": search TESS service centres by postcode
 *  or place name. Results come from a proposed BE endpoint. */
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useProfile } from "@/contexts/ProfileContext";
import { searchServiceCentres } from "@/services/legal.service";
import type { ServiceCentre } from "@/types/legal.types";
import { Loader2, MapPin, Phone } from "lucide-react";

export function ServiceCentreFinder() {
	const { profile } = useProfile();
	const [query, setQuery] = useState("");
	const [results, setResults] = useState<ServiceCentre[] | null>(null);
	const [isLoading, setIsLoading] = useState(false);
	const [error, setError] = useState(false);

	const defaultWarehouse = profile?.defaultWarehosueName?.trim();

	const handleSearch = async (e: React.FormEvent) => {
		e.preventDefault();
		const q = query.trim();
		if (q.length < 2) {
			setError(true);
			setResults(null);
			return;
		}
		setError(false);
		setIsLoading(true);
		try {
			setResults(await searchServiceCentres(q));
		} catch (err) {
			console.error("Service centre search failed", err);
			setResults([]);
		} finally {
			setIsLoading(false);
		}
	};

	return (
		<div className="space-y-4">
			{defaultWarehouse && (
				<p className="text-sm text-[#5A615D]">
					Ditt standardlager er{" "}
					<span className="font-medium text-[#0F1912]">{defaultWarehouse}</span>
					.
				</p>
			)}

			<form
				onSubmit={handleSearch}
				className="flex flex-col gap-2 sm:flex-row">
				<Input
					placeholder="Postnummer eller sted"
					className="flex-1"
					value={query}
					onChange={(e) => setQuery(e.target.value)}
				/>
				<Button
					type="submit"
					variant="outlineGreen"
					disabled={isLoading}
					className="shrink-0">
					{isLoading ? (
						<Loader2 className="h-4 w-4 animate-spin" />
					) : (
						"Vis nærmeste"
					)}
				</Button>
			</form>

			{error && (
				<p className="text-sm text-red-700">
					Skriv inn postnummer eller sted (minst 2 tegn).
				</p>
			)}

			{results && results.length === 0 && !isLoading && (
				<p className="text-sm text-[#5A615D]">
					Fant ingen servicesenter. Ring sentralbordet på 32 84 40 00, så
					hjelper vi deg.
				</p>
			)}

			{results && results.length > 0 && (
				<ul className="space-y-3">
					{results.map((c) => (
						<li
							key={c.id}
							className="rounded-lg border border-[#E5E7E6] p-4">
							<p className="font-medium text-[#0F1912]">
								{c.name}
								{typeof c.distanceKm === "number" && (
									<span className="ml-2 text-xs font-normal text-[#5A615D]">
										{c.distanceKm.toFixed(1)} km
									</span>
								)}
							</p>
							<p className="mt-1 flex items-start gap-1.5 text-sm text-[#3A423D]">
								<MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#5A615D]" />
								<span>
									{c.address}, {c.postalCode} {c.city}
								</span>
							</p>
							{c.phone && (
								<p className="mt-1 flex items-center gap-1.5 text-sm text-[#3A423D]">
									<Phone className="h-4 w-4 shrink-0 text-[#5A615D]" />
									<a
										href={`tel:${c.phone.replace(/\s/g, "")}`}
										className="hover:underline">
										{c.phone}
									</a>
								</p>
							)}
						</li>
					))}
				</ul>
			)}
		</div>
	);
}
