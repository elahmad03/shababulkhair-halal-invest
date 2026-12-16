export type EmergencyStatus =
  | "PENDING"
  | "APPROVED"
  | "TRANSFERRED"
  | "COMPLETED"
  | "REJECTED";

export interface SavedBankAccount {
  id: string;
  bankName: string;
  accountNumber: string;
  accountName: string;
  isDefault: boolean;
}

export interface EmergencyFundingSummary {
  spendableKobo: string;
  cycleLockedKobo: string;
  maxEmergencyKobo: string;
  hasPendingRequest: boolean;
  savedBankAccounts: SavedBankAccount[];
}

export interface MemberEmergencyRequest {
  id: string;
  amountKobo: string;
  reason: string;
  status: EmergencyStatus;
  bankAccount: {
    id: string;
    bankName: string;
    accountNumber: string;
    accountName: string;
  };
  adminNote: string | null;
  rejectionReason: string | null;
  requestedAt: string;
  processedAt: string | null;
}

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface MyEmergencyRequestsResponse {
  data: MemberEmergencyRequest[];
  summary: EmergencyFundingSummary;
  pagination: PaginationMeta;
}

export interface CreateEmergencyRequestPayload {
  amountKobo: number;
  reason: string;
  bankAccountId?: string;
  bankName?: string;
  accountNumber?: string;
  accountName?: string;
}

export interface AdminEmergencyRecord {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  userPhone: string | null;
  amountKobo: string;
  reason: string;
  bankName: string;
  accountNumber: string;
  accountName: string;
  status: EmergencyStatus;
  adminNote: string | null;
  rejectionReason: string | null;
  approvedByName: string | null;
  requestedAt: string;
  processedAt: string | null;
}

export interface AdminEmergencyCounts {
  PENDING: number;
  APPROVED: number;
  TRANSFERRED: number;
  COMPLETED: number;
  REJECTED: number;
}

export interface ListAdminEmergencyRequest {
  status?: EmergencyStatus | "PROCESSED";
  page?: number;
  limit?: number;
}

export interface ListAdminEmergencyResponse {
  data: AdminEmergencyRecord[];
  counts: AdminEmergencyCounts;
  pagination: PaginationMeta;
}

export interface ResolveEmergencyRequestPayload {
  status: "APPROVED" | "TRANSFERRED" | "COMPLETED" | "REJECTED";
  adminNotes?: string;
  rejectionReason?: string;
}

export interface ResolveEmergencyResponse {
  requestId: string;
  status: string;
}
