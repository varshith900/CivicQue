export type UserRole = "resident" | "coordinator" | "worker";

export type IssueCategory =
  | "overflowing_bin"
  | "illegal_dumping"
  | "missed_collection"
  | "street_litter"
  | "poor_segregation"
  | "drainage_waste";

export type IssueStatus =
  | "reported"
  | "assigned"
  | "in_progress"
  | "pending_verification"
  | "resolved";

export type IssuePriority = "low" | "medium" | "high" | "urgent";

export type AiRecommendation =
  | "Likely Resolved"
  | "Needs Human Review"
  | "Likely Not Resolved";

export interface AiVerificationResult {
  issue_type_match: boolean;
  before_image_condition: string;
  after_image_condition: string;
  visible_improvement: boolean;
  remaining_problem: string;
  confidence_score: number;
  recommendation: AiRecommendation;
  analyzed_at?: string;
  model?: string;
}

export interface ActivityEvent {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
}

export interface SanitationIssue {
  id: string;
  title: string;
  description: string;
  category: IssueCategory;
  status: IssueStatus;
  priority: IssuePriority;
  ward: string;
  address: string;
  landmark?: string;
  latitude: number;
  longitude: number;
  reportedBy: string;
  reportedById?: string;
  reportedByName?: string;
  reportedByUid?: string;
  assignedTo?: string;
  assignedToId?: string;
  assignedToName?: string;
  identityMigrationStatus?: "mapped" | "unmapped_legacy";
  assignedAt?: string;
  upvotes: number;
  legacyUpvotes?: number;
  verifiedUpvotes?: number;
  upvotedByCurrentUser?: boolean;
  beforePhotoUrl: string;
  afterPhotoUrl?: string;
  completionNote?: string;
  proofSubmittedAt?: string;
  rejectionReason?: string;
  closedAt?: string;
  aiVerification?: AiVerificationResult;
  aiVerificationError?: string;
  slaDeadline: string;
  approachingSla?: boolean;
  createdAt: string;
  updatedAt: string;
  activityHistory: ActivityEvent[];
}

export interface FieldWorker {
  id: string;
  name: string;
  ward: string;
  activeTasks: number;
}

export interface SlaConfig {
  id: string;
  priority: IssuePriority;
  category: IssueCategory | null;
  durationHours: number;
}

export interface AppNotification {
  id: string;
  userId: string;
  issueId?: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export const CATEGORY_LABELS: Record<IssueCategory, string> = {
  overflowing_bin: "Overflowing Garbage Bin",
  illegal_dumping: "Illegal Dumping",
  missed_collection: "Missed Garbage Collection",
  street_litter: "Street Litter",
  poor_segregation: "Poor Waste Segregation",
  drainage_waste: "Drainage-related Waste",
};

export const STATUS_LABELS: Record<IssueStatus, string> = {
  reported: "Reported",
  assigned: "Assigned",
  in_progress: "In Progress",
  pending_verification: "Pending Verification",
  resolved: "Resolved",
};

export const PRIORITY_LABELS: Record<IssuePriority, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  urgent: "Urgent",
};
