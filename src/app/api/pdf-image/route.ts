import { NextRequest, NextResponse } from "next/server";

/** Hosts allowed for PDF image embedding (avoids open proxy). */
const ALLOWED_HOSTS = new Set(["media.bluestonepim.com"]);

/**
 * Proxies product images for client-side PDF generation.
 * Browser fetch of Bluestone media often fails CORS in @react-pdf/renderer;
 * this route fetches server-side and returns the bytes.
 */
export async function GET(request: NextRequest) {
	const raw = request.nextUrl.searchParams.get("url");
	if (!raw) {
		return NextResponse.json({ error: "Missing url" }, { status: 400 });
	}

	let target: URL;
	try {
		target = new URL(raw);
	} catch {
		return NextResponse.json({ error: "Invalid url" }, { status: 400 });
	}

	if (target.protocol !== "https:" && target.protocol !== "http:") {
		return NextResponse.json({ error: "Unsupported protocol" }, { status: 400 });
	}

	if (!ALLOWED_HOSTS.has(target.hostname)) {
		return NextResponse.json({ error: "Host not allowed" }, { status: 403 });
	}

	try {
		const upstream = await fetch(target.toString(), {
			headers: { Accept: "image/*,*/*" },
			next: { revalidate: 3600 },
		});
		if (!upstream.ok) {
			return NextResponse.json(
				{ error: `Upstream ${upstream.status}` },
				{ status: 502 },
			);
		}

		const contentType = upstream.headers.get("content-type") || "image/jpeg";
		const buffer = await upstream.arrayBuffer();
		return new NextResponse(buffer, {
			status: 200,
			headers: {
				"Content-Type": contentType,
				"Cache-Control": "public, max-age=3600",
			},
		});
	} catch (error) {
		console.error("pdf-image proxy failed", error);
		return NextResponse.json({ error: "Fetch failed" }, { status: 502 });
	}
}
