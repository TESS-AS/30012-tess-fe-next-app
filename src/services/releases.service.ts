import axiosClient from "@/services/axiosClient";

/** Raw release entry as the BE `/releaseLog` service returns it. Two
 *  disjoint shapes — upcoming entries carry only `time_release` + the
 *  `upcoming: true` discriminator, past entries fill in the rest. */
export interface BeReleaseLogEntry {
	upcoming: boolean;
	time_release: string;
	/** Past-only fields — present when `upcoming === false`. */
	title?: string;
	releaseVersion?: string;
	features?: string[] | null;
	minors?: string[] | null;
}

export interface BeReleaseLogResponse {
	success: boolean;
	releases: BeReleaseLogEntry[];
	pagination: {
		page: number;
		pageSize: number;
		total: number;
		totalPages: number;
	};
}

export interface BeNextRelease {
	time_release: string;
	releaseVersion: string;
	title?: string;
}

export interface BeReleaseLogNextResponse {
	success: boolean;
	nextRelease: BeNextRelease | null;
}

export interface BeReleaseLogVersionsResponse {
	success: boolean;
	versions: string[];
}

/** GET /releaseLog — returns both upcoming and past releases.
 *  `pageSize` default of 50 covers "all realistically visible on the
 *  archive page" without paging; FE displays newest first. */
export async function getReleaseLog(
	page = 1,
	pageSize = 50,
): Promise<BeReleaseLogResponse | null> {
	try {
		const response = await axiosClient.get<BeReleaseLogResponse>(
			"/releaseLog",
			{ params: { page, pageSize } },
		);
		return response.data ?? null;
	} catch (error) {
		console.error("Error fetching /releaseLog:", error);
		return null;
	}
}

/** GET /releaseLog/next — the next upcoming release's version + date.
 *  Useful when `releaseLog` returns the upcoming entry without a
 *  `releaseVersion` (confirmed: the upcoming entry in the list is
 *  date-only, while this endpoint also carries the version label). */
export async function getNextRelease(): Promise<BeNextRelease | null> {
	try {
		const response = await axiosClient.get<BeReleaseLogNextResponse>(
			"/releaseLog/next",
		);
		return response.data?.nextRelease ?? null;
	} catch (error) {
		console.error("Error fetching /releaseLog/next:", error);
		return null;
	}
}
