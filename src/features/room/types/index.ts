// ── Room Types — matching real API response ──

export type RoomType = "OneToOne" | "Group";
export type LanguageType = "Chinese" | "English" | "Japanese" | "Vietnamese" | null;
export type RequiredLevel =
  | "HSK1"
  | "HSK2"
  | "HSK3"
  | "HSK4"
  | "HSK5"
  | "HSK6"
  | "A1"
  | "A2"
  | "B1"
  | "B2"
  | "C1"
  | "C2"
  | "Beginner"
  | "Intermediate"
  | "Advanced"
  | "N1"
  | "N2"
  | "N3"
  | "N4"
  | "N5"
  | "VNS1"
  | "VNS2"
  | "VNS3"
  | "VNS4"
  | "VNS5"
  | "VNS6"
  | "Native";
export type RoomCategory =
  | "Other"
  | "Knowledge"
  | "Culture"
  | "Lifestyle"
  | "Growth";
export type RoomPrivacy = "Public" | "Private";
export type RoomTopic =
  | "Other"
  | "History"
  | "Science"
  | "Philosophy"
  | "Psychology"
  | "Politics"
  | "Space"
  | "Movies"
  | "Music"
  | "Art"
  | "Fashion"
  | "Culture"
  | "Books"
  | "Travel"
  | "Food"
  | "Nature"
  | "Relationships"
  | "Sports"
  | "Finance"
  | "Startups"
  | "Productivity";

export type RoomTopicsTranslation = Record<RoomTopic, string>;
export type LanguageTypesTranslation = Record<NonNullable<LanguageType>, string>;
export type RequiredLevelsTranslation = Record<RequiredLevel, string>;
export type RoomCategoriesTranslation = Record<RoomCategory, string>;

/** Matches GET /api/rooms response item */
export interface Room {
  roomId: number;
  name: string;
  creatorId: number;
  createDate: string;
  status: number; // 1 = active
  roomType: RoomType;
  maxParticipants: number | null;
  languageType: LanguageType;
  requiredLevel: RequiredLevel;
  topic: RoomTopic[];
  description: string | null;
  categories: string; // JSON string e.g. "[\"Culture\"]"
  duration: number | null;
  currentParticipantCount: number;
  thumbnailUrl: string | null;
  privacy: RoomPrivacy;
  hasPassword: boolean;
}

/** Pagination metadata from API */
export interface AdditionalData {
  currentPage: number;
  pageSize: number;
  totalPages: number;
  totalCount: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
}

/** UI-friendly pagination shape used by the Pagination component */
export interface PaginationMeta {
  page: number;
  pageSize: number;
  totalPages: number;
  totalItems: number;
}

/** GET /api/rooms response shape */
export interface GetRoomsResponse {
  data: Room[];
  additionalData: AdditionalData;
}

export interface RoomStatisticsDto {
  totalRooms: number;
  activeRooms: number;
  oneToOneRooms: number;
  groupRooms: number;
}

export type RoomSortBy = "Name" | "CreateDate" | "Status";
export type RoomSortOrder = "Asc" | "Desc";

/** Matches GET /Admin/rooms query parameters */
export interface RoomFilters {
  roomName: string;
  hostName: string;
  roomTypes: number[];
  statuses: number[];
  createdFrom: string;
  createdTo: string;
  sortBy: RoomSortBy | "";
  sortOrder: RoomSortOrder;
}

export interface CreateRoomPayload {
  name: string;
  roomType: RoomType;
  languageType: LanguageType;
  requiredLevel: RequiredLevel | "";
  topics: RoomTopic[];
  description: string;
  privacy: RoomPrivacy;
  password: string;
  thumbnail: File | null;
}

export interface EditRoomPayload {
  name: string;
  privacy: RoomPrivacy;
  requiredLevel: RequiredLevel | "";
  topics: RoomTopic[];
  password: string;
  description: string;
}

export type ViewMode = "grid" | "table";
