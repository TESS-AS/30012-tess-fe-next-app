"use client";

/** 4648 – Kontakt oss message form. Pre-filled from the profile for logged-in
 *  users. "Hva gjelder det?" routes the message to the right inbox (BE). */
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useProfile } from "@/contexts/ProfileContext";
import { Link } from "@/i18n/navigation";
import { submitContactForm } from "@/services/legal.service";
import type { ContactTopic } from "@/types/legal.types";
import { CheckCircle2, Loader2 } from "lucide-react";

const TOPICS: Array<{ value: ContactTopic; label: string }> = [
	{ value: "bestilling", label: "Bestilling eller levering" },
	{ value: "tilbud", label: "Tilbud" },
	{ value: "teknisk", label: "Tekniske spørsmål" },
	{ value: "ehandel", label: "E-handel og innlogging" },
	{ value: "bli-kunde", label: "Bli kunde" },
	{ value: "annet", label: "Annet" },
];

const INTERESTS = [
	{
		key: "spare" as const,
		label: "Hvordan jeg kan spare 20–25 %",
	},
	{
		key: "beredskap" as const,
		label: "Beredskapsløsninger",
	},
	{
		key: "industriensMarkedsplass" as const,
		label: "Invitasjon til Industriens Markedsplass (IM)",
	},
];

export function ContactForm() {
	const { profile } = useProfile();

	const [name, setName] = useState("");
	const [company, setCompany] = useState("");
	const [email, setEmail] = useState("");
	const [phone, setPhone] = useState("");
	const [topic, setTopic] = useState<ContactTopic | "">("bestilling");
	const [message, setMessage] = useState("");
	const [interests, setInterests] = useState({
		spare: false,
		beredskap: false,
		industriensMarkedsplass: false,
	});
	const [isSending, setIsSending] = useState(false);
	const [sent, setSent] = useState(false);
	const [error, setError] = useState(false);

	useEffect(() => {
		if (!profile) return;
		setName((v) => v || `${profile.firstName} ${profile.lastName}`.trim());
		setCompany((v) => v || profile.defaultCompanyName || "");
		setEmail((v) => v || profile.email || "");
		setPhone((v) => v || profile.phoneNumber || "");
	}, [profile]);

	const canSend =
		name.trim() && email.trim() && topic && message.trim() && !isSending;

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		if (!canSend || !topic) return;
		setIsSending(true);
		setError(false);
		try {
			await submitContactForm({
				name: name.trim(),
				company: company.trim(),
				email: email.trim(),
				phone: phone.trim() || undefined,
				topic,
				message: message.trim(),
				interests,
			});
			setSent(true);
		} catch (err) {
			console.error("Contact form failed", err);
			setError(true);
		} finally {
			setIsSending(false);
		}
	};

	if (sent) {
		return (
			<div className="flex items-start gap-3 rounded-lg bg-[#E6F5EC] p-4 text-sm text-[#0F1912]">
				<CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#009640]" />
				<div>
					<p className="font-medium">Takk for henvendelsen!</p>
					<p>Vi har mottatt meldingen din og svarer så snart vi kan.</p>
				</div>
			</div>
		);
	}

	return (
		<form
			onSubmit={handleSubmit}
			className="space-y-5 rounded-lg border border-[#E5E7E6] bg-white p-5 md:p-6">
			{profile && (
				<p className="text-sm text-[#5A615D]">
					Du er logget inn, så vi har fylt ut det vi vet. Vi svarer innen
					kort tid.
				</p>
			)}

			<div className="grid gap-4 sm:grid-cols-2">
				<div className="space-y-1.5">
					<Label htmlFor="c-name">Navn *</Label>
					<Input
						id="c-name"
						value={name}
						onChange={(e) => setName(e.target.value)}
						required
					/>
				</div>
				<div className="space-y-1.5">
					<Label htmlFor="c-company">Firma</Label>
					<Input
						id="c-company"
						value={company}
						onChange={(e) => setCompany(e.target.value)}
					/>
				</div>
				<div className="space-y-1.5">
					<Label htmlFor="c-email">E-post *</Label>
					<Input
						id="c-email"
						type="email"
						value={email}
						onChange={(e) => setEmail(e.target.value)}
						required
					/>
				</div>
				<div className="space-y-1.5">
					<Label htmlFor="c-phone">Telefon</Label>
					<Input
						id="c-phone"
						value={phone}
						onChange={(e) => setPhone(e.target.value)}
						placeholder="Valgfritt"
					/>
				</div>
			</div>

			<div className="space-y-1.5">
				<Label htmlFor="c-topic">Hva gjelder det? *</Label>
				<Select
					value={topic}
					onValueChange={(v) => setTopic(v as ContactTopic)}>
					<SelectTrigger id="c-topic">
						<SelectValue placeholder="Velg tema" />
					</SelectTrigger>
					<SelectContent>
						{TOPICS.map((t) => (
							<SelectItem
								key={t.value}
								value={t.value}>
								{t.label}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
			</div>

			<div className="space-y-1.5">
				<Label htmlFor="c-message">Melding *</Label>
				<Textarea
					id="c-message"
					rows={5}
					value={message}
					onChange={(e) => setMessage(e.target.value)}
					placeholder="Skriv meldingen din her."
					required
				/>
			</div>

			<fieldset className="space-y-2">
				<legend className="text-sm font-medium text-[#0F1912]">
					Jeg vil også gjerne vite mer om
				</legend>
				{INTERESTS.map((item) => (
					<label
						key={item.key}
						className="flex cursor-pointer items-center gap-2 text-sm text-[#3A423D]">
						<Checkbox
							checked={interests[item.key]}
							onCheckedChange={(c) =>
								setInterests((prev) => ({ ...prev, [item.key]: c === true }))
							}
						/>
						{item.label}
					</label>
				))}
			</fieldset>

			{error && (
				<p className="text-sm text-red-700">
					Kunne ikke sende meldingen. Prøv igjen, eller ring sentralbordet.
				</p>
			)}

			<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
				<p className="text-sm text-[#5A615D]">
					Ved innsending godtar du vår{" "}
					<Link
						href="/personvern"
						className="text-[#00692D] underline-offset-2 hover:underline">
						personvernerklæring
					</Link>
					.
				</p>
				<Button
					type="submit"
					variant="greenSolid"
					disabled={!canSend}
					className="shrink-0">
					{isSending ? (
						<Loader2 className="h-4 w-4 animate-spin" />
					) : (
						"Send melding"
					)}
				</Button>
			</div>
		</form>
	);
}
