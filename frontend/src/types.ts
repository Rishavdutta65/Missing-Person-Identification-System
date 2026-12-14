export type ModalType = 'signin' | 'register' | 'track' | null;

export type UserRole = 'authorized_user' | 'admin';

export interface ApprovedUser {
  user_id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  organization: string | null;
  designation: string | null;
  role: UserRole;
  approval_status: string;
}

export interface MissingCase {
  id: string;
  case_number: string;
  person_name: string;
  age: number | null;
  gender: string | null;
  last_seen_location: string | null;
  last_seen_at: string | null;
  description: string | null;
  condition_notes?: string | null;
  status: string;
  created_at: string;
  updated_at?: string;
  photo_url: string | null;
  has_embedding: boolean;
  embedding_model: string | null;
}

export type ReviewStatus = 'pending' | 'possible_match' | 'not_a_match' | 'escalated';

export interface InvestigationCandidate {
  result_id: string;
  rank: number;
  similarity_score: number;
  review_status: ReviewStatus;
  review_notes: string | null;
  reviewed_at: string | null;
  case_id: string;
  case_number: string;
  person_name: string;
  age: number | null;
  gender: string | null;
  last_seen_location: string | null;
  last_seen_at: string | null;
  description: string | null;
  case_status: string | null;
  reference_photo_url: string | null;
}

export interface InvestigationRecord {
  investigation_id: string;
  status: string;
  created_at: string;
  investigation_photo_url: string | null;
  match_found: boolean;
  threshold_used: number;
  checked_cases_count: number;
  highest_score_observed: number | null;
  advisory_notice: string;
  candidates: InvestigationCandidate[];
}

export interface AdminUserRecord {
  user_id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  organization: string | null;
  designation: string | null;
  role: UserRole;
  approval_status: 'pending' | 'approved' | 'rejected';
  created_at: string;
  id_proof_url: string | null;
}

export interface ArchivedCaseRecord {
  id: string;
  original_case_id: string;
  case_number: string;
  person_name: string;
  archive_reason: string | null;
  archived_by: string;
  archived_at: string;
  photo_url: string | null;
  case_snapshot: Record<string, unknown>;
}