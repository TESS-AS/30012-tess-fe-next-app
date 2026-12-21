export interface CartLine {
	userId?: number;
	cartLine?: number;
	productNumber: string;
	itemName?: string;
	productName?: string;
	itemNumber: string;
	quantity: number;
	multiple?: string;
	warehouseNumber: string;
	companyNumber: string;
	price?: number;
	mediaId?: Array<Media>;
	variants?: Array<{
		contentUnit: string;
		itemId: number;
		itemNumber: string;
		parentProdNumber: string;
		unspsc: string | null;
	}>;
}

export interface CartKitItem {
	hexagonId: string;
	assetId: number;
	cartLine: number;
	warehouseNumber?: string;
	ecom?: number | boolean;
	ecomEligible?: boolean;
	services?: Record<
		string,
		{
			itemNumber?: string;
			quantity?: number;
			imageUrl?: string;
			mediaId?: Media[];
		}
	>;
	hose: {
		itemName: string;
		itemNumber: string;
		dimension: string;
		lengthMm: number;
		originalLengthMm?: number;
		lengthFtIn: string;
		itemDescription: string;
		genericHoseName: string;
		quantity: number;
		imageUrl?: string;
		mediaId?: Media[];
		ecom?: number | boolean;
		ecomEligible?: boolean;
	};
	ferrule1: HoseComponent;
	ferrule2: HoseComponent;
	insert1: HoseComponent;
	insert2: HoseComponent;
	additionals?: Record<string, CartKitOptionalPart | string | null | undefined>;
	/** Guards added via PATCH /cart/updateLine (spiralGuard / sleeveGuard / wrapGuard). */
	protection?: Record<string, CartKitOptionalPart | string | null | undefined>;
	s1?: {
		s1Id?: number;
		s1Code?: string;
		s1Name?: string;
	} | null;
	s2?: {
		s2Id?: number;
		s2Code?: string;
		s2Name?: string;
	} | null;
	work?: {
		workName?: string;
		workCode?: string;
	} | null;
}

export interface CartKitOptionalPart {
	name?: string;
	itemNumber?: string;
	itemId?: number;
	quantity?: number;
	imageUrl?: string;
	mediaId?: Media[];
}

export interface CartKitResponse {
	cart: CartLine[];
	cartKit: CartKitItem[];
}

export interface HoseComponent {
	name: string;
	itemNumber: string;
	itemId: number;
	quantity: number;
	imageUrl?: string;
	mediaId?: Media[];
}

export interface Media {
	filename: string;
	picture_type: string;
	thumbnail_url: string;
	url: string;
}

export interface CartResponse {
	message: string;
	data: CartLine[];
}

export interface ArchiveCart {
	cartLine: number;
	price: number;
}

export interface ArchiveCartResponse {
	currentPage: number;
	totalPages: number;
	data: {
		userId: number;
		date: string;
		cart: CartLine[];
	}[];
}

export interface WarehouseBatch {
	warehouseNumber: string;
	warehouseName: string;
	cartItemCount: number;
	inStockCount: number;
	allInStock: boolean;
	items: Array<{
		itemNumber: string;
		inStock: boolean;
	}>;
}
