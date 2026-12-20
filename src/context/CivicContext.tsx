"use client";

import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
} from "react";
import { onAuthStateChanged } from "firebase/auth";
import {
  collection,
  collectionGroup,
  deleteField,
  doc,
  getDoc,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import {
  AppNotification,
  FieldWorker,
  IssueCategory,
  IssuePriority,
  IssueStatus,
  SanitationIssue,
  SlaConfig,
  UserRole,
} from "@/types/civic";
import { getFirebaseAuth, getFirebaseDb } from "@/lib/firebase/client";

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant?: "success" | "info" | "warning" | "error";
}

export interface NewIssueInput {
  title: string;
  description: string;
  category: IssueCategory;
  ward: string;
  address: string;
  landmark?: string;
  latitude: number;
  longitude: number;
  beforePhotoUrl: string;
}

export interface CurrentUserProfile {
  id: string;
  fullName: string;
  email: string;
  phone?: string;
  role: UserRole;
  wardId: string | null;
  wardName: string | null;
  address?: string;
  latitude?: number | null;
  longitude?: number | null;
}

export interface UserProfileUpdateInput {
  fullName?: string;
  phone?: string;
  wardName?: string;
  address?: string;
  latitude?: number | null;
  longitude?: number | null;
}

interface CivicContextValue {
  role: UserRole;
  setRole: (role: UserRole) => void;
  currentUser: CurrentUserProfile | null;
  isAuthLoading: boolean;
  issues: SanitationIssue[];
  workers: FieldWorker[];
  wards: string[];
  isIssuesLoading: boolean;
  issuesError: string | null;
  isWorkersLoading: boolean;
  isWardsLoading: boolean;
  slaConfigs: SlaConfig[];
  notifications: AppNotification[];
  toasts: ToastMessage[];
  upvotingIssueIds: Record<string, boolean>;
  addToast: (toast: Omit<ToastMessage, "id">) => void;
  dismissToast: (id: string) => void;
  toggleUpvote: (issueId: string) => void;
  submitIssue: (input: NewIssueInput) => SanitationIssue;
  assignWorker: (issueId: string, workerName: string, workerId?: string) => void;
  updateIssueStatus: (
    issueId: string,
    status: IssueStatus,
    actor: string,
    note?: string
  ) => void;
  rejectVerification: (issueId: string, reason?: string) => void;
  updateIssuePriority: (issueId: string, priority: IssuePriority) => void;
  updateSlaConfig: (
    priority: IssuePriority,
    durationHours: number,
    category?: IssueCategory | null
  ) => Promise<void>;
  markNotificationRead: (notificationId: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  submitCompletionProof: (
    issueId: string,
    afterPhotoUrl: string,
    completionNote: string
  ) => void;
  updateUserProfile: (updates: UserProfileUpdateInput) => Promise<void>;
}

const CivicContext = createContext<CivicContextValue | undefined>(undefined);

export function CivicProvider({ children }: { children: React.ReactNode }) {
  const [role, setRole] = useState<UserRole>("resident");
  const [currentUser, setCurrentUser] = useState<CurrentUserProfile | null>(
    null
  );
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(true);
  const [issues, setIssues] = useState<SanitationIssue[]>([]);
  const [workers, setWorkers] = useState<FieldWorker[]>([]);
  const [wards, setWards] = useState<string[]>([]);
  const [isIssuesLoading, setIsIssuesLoading] = useState<boolean>(true);
  const [issuesError, setIssuesError] = useState<string | null>(null);
  const [isWorkersLoading, setIsWorkersLoading] = useState<boolean>(false);
  const [isWardsLoading, setIsWardsLoading] = useState<boolean>(true);
  const [slaConfigs, setSlaConfigs] = useState<SlaConfig[]>([
    { id: "sla-urgent", priority: "urgent", category: null, durationHours: 2 },
    { id: "sla-high", priority: "high", category: null, durationHours: 6 },
    { id: "sla-medium", priority: "medium", category: null, durationHours: 12 },
    { id: "sla-low", priority: "low", category: null, durationHours: 24 },
  ]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [upvotingIssueIds, setUpvotingIssueIds] = useState<Record<string, boolean>>({});
  const [upvotedIssueIds, setUpvotedIssueIds] = useState<Set<string>>(new Set());

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    (toast: Omit<ToastMessage, "id">) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { ...toast, id }]);
      setTimeout(() => {
        dismissToast(id);
      }, 4000);
    },
    [dismissToast]
  );

  // Listen to Firebase Auth state and load user role from Firestore
  useEffect(() => {
    let unsubscribeAuth: (() => void) | undefined;
    let unsubscribeIssues: (() => void) | undefined;

    try {
      const auth = getFirebaseAuth();
      const db = getFirebaseDb();

      unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
        if (!user) {
          setCurrentUser(null);
          setIsAuthLoading(false);
          return;
        }

        let userRole: UserRole = "resident";
        let fullName = user.displayName || user.email || user.phoneNumber || "Citizen";
        let wardName: string | null = null;
        let phone = user.phoneNumber || "";
        let address = "";
        let latitude: number | null = null;
        let longitude: number | null = null;

        try {
          const snap = await getDoc(doc(db, "users", user.uid));
          if (snap.exists()) {
            const data = snap.data();
            userRole = (data.role as UserRole) ?? "resident";
            fullName = data.fullName || fullName;
            wardName = data.ward || null;
            phone = data.phone || phone;
            address = data.address || "";
            latitude = typeof data.latitude === "number" ? data.latitude : null;
            longitude = typeof data.longitude === "number" ? data.longitude : null;
          }
        } catch {
          // Fallback to localStorage if Firestore read fails
          try {
            const cached = window.localStorage.getItem("civicque_active_user");
            if (cached) {
              const parsed = JSON.parse(cached);
              if (parsed.uid === user.uid) {
                userRole = parsed.role || "resident";
                fullName = parsed.fullName || fullName;
                wardName = parsed.ward || null;
                phone = parsed.phone || phone;
                address = parsed.address || "";
                latitude = typeof parsed.latitude === "number" ? parsed.latitude : null;
                longitude = typeof parsed.longitude === "number" ? parsed.longitude : null;
              }
            }
          } catch {
            // ignore
          }
        }

        setRole(userRole);
        setCurrentUser({
          id: user.uid,
          fullName,
          email: user.email || "",
          phone,
          role: userRole,
          wardId: wardName,
          wardName,
          address,
          latitude,
          longitude,
        });
        setIsAuthLoading(false);
      });

      // Realtime listener on Firestore 'issues' collection
      unsubscribeIssues = onSnapshot(
        collection(db, "issues"),
        (snapshot) => {
          setIssuesError(null);
          if (snapshot.empty) {
            setIssues([]);
            setIsIssuesLoading(false);
            return;
          }
          const firestoreIssues = snapshot.docs.map((d) => {
            const raw = d.data() as SanitationIssue;
            const reportedById = raw.reportedById ?? raw.reportedByUid;
            const reportedByName = raw.reportedByName ?? raw.reportedBy;
            const assignedToName = raw.assignedToName ?? raw.assignedTo;
            return {
              ...raw,
              ...(reportedById ? { reportedById } : {}),
              ...(reportedByName ? { reportedByName } : {}),
              ...(assignedToName ? { assignedToName } : {}),
            };
          });
          setIssues(
            firestoreIssues.sort((a, b) =>
              b.createdAt.localeCompare(a.createdAt)
            )
          );
          setIsIssuesLoading(false);
        },
        (err) => {
          setIssues([]);
          setIssuesError(
            err instanceof Error
              ? err.message
              : "Failed to load issues from Firestore."
          );
          setIsIssuesLoading(false);
        }
      );

      // Realtime listener on Firestore 'wards' collection
      const unsubscribeWards = onSnapshot(
        collection(db, "wards"),
        (snapshot) => {
          const wardList = snapshot.docs
            .map((d) => {
              const data = d.data() as { name?: string };
              return typeof data.name === "string" && data.name.trim()
                ? data.name.trim()
                : d.id;
            })
            .sort();
          setWards(wardList);
          setIsWardsLoading(false);
        },
        () => {
          setWards([]);
          setIsWardsLoading(false);
        }
      );

      return () => {
        unsubscribeAuth?.();
        unsubscribeIssues?.();
        unsubscribeWards();
      };
    } catch (err) {
      setIsIssuesLoading(false);
      setIsWardsLoading(false);
      setIssuesError(
        err instanceof Error
          ? err.message
          : "Firebase is not configured."
      );
    }

    return () => {
      unsubscribeAuth?.();
      unsubscribeIssues?.();
    };
  }, []);

  // Load real registered workers from Firestore when signed in as coordinator/worker
  useEffect(() => {
    if (
      !currentUser?.id ||
      (currentUser.role !== "coordinator" && currentUser.role !== "worker")
    ) {
      setWorkers([]);
      setIsWorkersLoading(false);
      return;
    }

    setIsWorkersLoading(true);
    let unsubscribeWorkers: (() => void) | undefined;
    try {
      const db = getFirebaseDb();
      const q = query(
        collection(db, "users"),
        where("role", "==", "worker")
      );
      unsubscribeWorkers = onSnapshot(
        q,
        (snapshot) => {
          const list: FieldWorker[] = snapshot.docs.map((d) => {
            const data = d.data() as {
              fullName?: string;
              ward?: string;
            };
            const activeTasks = issues.filter(
              (i) => i.assignedToId === d.id && i.status !== "resolved"
            ).length;
            return {
              id: d.id,
              name: data.fullName || d.id,
              ward: data.ward || "Unassigned",
              activeTasks,
            };
          });
          setWorkers(list);
          setIsWorkersLoading(false);
        },
        () => {
          setWorkers([]);
          setIsWorkersLoading(false);
        }
      );
    } catch {
      setWorkers([]);
      setIsWorkersLoading(false);
    }

    return () => {
      unsubscribeWorkers?.();
    };
  }, [currentUser?.id, currentUser?.role, issues]);

  // Subscribe to real Firestore notifications for the authenticated user
  useEffect(() => {
    if (!currentUser?.id) {
      setNotifications([]);
      return;
    }

    let unsubscribeNotifs: (() => void) | undefined;
    try {
      const db = getFirebaseDb();
      const q = query(
        collection(db, "notifications"),
        where("userId", "==", currentUser.id)
      );
      unsubscribeNotifs = onSnapshot(
        q,
        (snapshot) => {
          const list = snapshot.docs
            .map((d) => d.data() as AppNotification)
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
          setNotifications(list);
        },
        () => {
          setNotifications([]);
        }
      );
    } catch {
      setNotifications([]);
    }

    return () => {
      unsubscribeNotifs?.();
    };
  }, [currentUser?.id]);

  const persistIssueToFirestore = useCallback(
    async (issue: SanitationIssue): Promise<boolean> => {
      try {
        const db = getFirebaseDb();
        await setDoc(doc(db, "issues", issue.id), issue, { merge: true });
        return true;
      } catch (err) {
        addToast({
          title: "Failed to save issue",
          description:
            err instanceof Error
              ? err.message
              : "Could not persist issue to Firestore.",
          variant: "error",
        });
        return false;
      }
    },
    [addToast]
  );

  const patchIssueInFirestore = useCallback(
    async (
      issueId: string,
      patch: Record<string, unknown>
    ): Promise<boolean> => {
      try {
        const db = getFirebaseDb();
        await updateDoc(doc(db, "issues", issueId), patch);
        return true;
      } catch (err) {
        addToast({
          title: "Update failed",
          description:
            err instanceof Error
              ? err.message
              : "Could not save changes to Firestore.",
          variant: "error",
        });
        return false;
      }
    },
    [addToast]
  );

  // Subscribe to the authenticated user's persisted upvote records
  useEffect(() => {
    if (!currentUser?.id) {
      setUpvotedIssueIds(new Set());
      return;
    }

    let unsubscribeUpvotes: (() => void) | undefined;
    try {
      const db = getFirebaseDb();
      const q = query(
        collectionGroup(db, "upvotes"),
        where("userId", "==", currentUser.id)
      );
      unsubscribeUpvotes = onSnapshot(
        q,
        (snapshot) => {
          const next = new Set<string>();
          for (const d of snapshot.docs) {
            const data = d.data() as { issueId?: string };
            const parentIssueId = d.ref.parent.parent?.id;
            const id = data.issueId || parentIssueId;
            if (id) next.add(id);
          }
          setUpvotedIssueIds(next);
          setIssues((prev) =>
            prev.map((issue) => ({
              ...issue,
              upvotedByCurrentUser: next.has(issue.id),
            }))
          );
        },
        () => {
          // Ignore listener errors in local demo mode
        }
      );
    } catch {
      // Ignore if Firebase is not configured
    }

    return () => {
      unsubscribeUpvotes?.();
    };
  }, [currentUser?.id]);

  const toggleUpvote = useCallback(
    async (issueId: string) => {
      if (!currentUser?.id) {
        addToast({
          title: "Sign in required",
          description: "Please sign in to upvote sanitation issues.",
          variant: "warning",
        });
        return;
      }

      if (upvotingIssueIds[issueId]) {
        return;
      }

      const target = issues.find((i) => i.id === issueId);
      if (!target) return;

      const prevUpvoted = Boolean(
        target.upvotedByCurrentUser ?? upvotedIssueIds.has(issueId)
      );
      const prevCount = target.upvotes;
      const optimisticUpvoted = !prevUpvoted;
      const optimisticCount = Math.max(
        0,
        prevCount + (optimisticUpvoted ? 1 : -1)
      );

      setUpvotingIssueIds((prev) => ({ ...prev, [issueId]: true }));
      setIssues((prev) =>
        prev.map((issue) =>
          issue.id === issueId
            ? {
                ...issue,
                upvotes: optimisticCount,
                upvotedByCurrentUser: optimisticUpvoted,
              }
            : issue
        )
      );

      try {
        const res = await fetch(`/api/issues/${encodeURIComponent(issueId)}/upvote`, {
          method: "POST",
        });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.success) {
          throw new Error(data?.error || "Failed to update vote.");
        }

        setUpvotedIssueIds((prev) => {
          const next = new Set(prev);
          if (data.upvoted) {
            next.add(issueId);
          } else {
            next.delete(issueId);
          }
          return next;
        });

        setIssues((prev) =>
          prev.map((issue) =>
            issue.id === issueId
              ? {
                  ...issue,
                  upvotes:
                    typeof data.upvotes === "number"
                      ? data.upvotes
                      : optimisticCount,
                  verifiedUpvotes:
                    typeof data.verifiedUpvotes === "number"
                      ? data.verifiedUpvotes
                      : issue.verifiedUpvotes,
                  legacyUpvotes:
                    typeof data.legacyUpvotes === "number"
                      ? data.legacyUpvotes
                      : issue.legacyUpvotes,
                  upvotedByCurrentUser: Boolean(data.upvoted),
                }
              : issue
          )
        );
      } catch (err) {
        // Roll back optimistic update
        setIssues((prev) =>
          prev.map((issue) =>
            issue.id === issueId
              ? {
                  ...issue,
                  upvotes: prevCount,
                  upvotedByCurrentUser: prevUpvoted,
                }
              : issue
          )
        );
        addToast({
          title: "Vote failed",
          description:
            err instanceof Error
              ? err.message
              : "Could not update your vote. Please try again.",
          variant: "error",
        });
      } finally {
        setUpvotingIssueIds((prev) => {
          const next = { ...prev };
          delete next[issueId];
          return next;
        });
      }
    },
    [currentUser?.id, upvotingIssueIds, issues, upvotedIssueIds, addToast]
  );

  const submitIssue = useCallback(
    (input: NewIssueInput): SanitationIssue => {
      const now = new Date().toISOString();
      const slaDeadline = new Date(
        Date.now() + 12 * 60 * 60 * 1000
      ).toISOString();
      const newId = `ISS-${Date.now().toString().slice(-6)}`;

      const newIssue: SanitationIssue = {
        id: newId,
        title: input.title,
        description: input.description,
        category: input.category,
        status: "reported",
        priority: "medium",
        ward: input.ward,
        address: input.address,
        ...(input.landmark ? { landmark: input.landmark } : {}),
        latitude: input.latitude,
        longitude: input.longitude,
        reportedBy: currentUser?.fullName ?? "Citizen",
        reportedByName: currentUser?.fullName ?? "Citizen",
        ...(currentUser?.id
          ? { reportedById: currentUser.id, reportedByUid: currentUser.id }
          : {}),
        upvotes: 1,
        beforePhotoUrl: input.beforePhotoUrl,
        slaDeadline,
        createdAt: now,
        updatedAt: now,
        activityHistory: [
          {
            id: `evt-${Date.now()}`,
            timestamp: now,
            actor: currentUser?.fullName ?? "Resident",
            action: "Issue reported with photo and geolocation",
          },
        ],
      };

      setIssues((prev) => [
        { ...newIssue, upvotedByCurrentUser: true },
        ...prev,
      ]);
      persistIssueToFirestore(newIssue);

      // If the before-photo is a temporary draft, attach it to the permanent issue
      if (newIssue.beforePhotoUrl.startsWith("/api/media/file?")) {
        void (async () => {
          try {
            const parsed = new URL(
              newIssue.beforePhotoUrl,
              window.location.origin
            );
            const storagePath = parsed.searchParams.get("path") || "";
            const draftMatch = storagePath.match(
              /^drafts\/[^/]+\/([^/]+)\/[^/]+$/
            );
            if (!draftMatch) return;

            const res = await fetch("/api/media/drafts/attach", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                draftId: draftMatch[1],
                issueId: newIssue.id,
              }),
            });
            const data = await res.json().catch(() => null);
            if (res.ok && data?.success && data?.url) {
              setIssues((prev) =>
                prev.map((i) =>
                  i.id === newIssue.id ? { ...i, beforePhotoUrl: data.url } : i
                )
              );
            }
          } catch {
            // Draft remains valid for retry
          }
        })();
      }

      addToast({
        title: "Issue Reported",
        description: `${newIssue.title} has been logged for ${newIssue.ward}.`,
        variant: "success",
      });

      return newIssue;
    },
    [currentUser, addToast, persistIssueToFirestore]
  );

  const assignWorker = useCallback(
    (issueId: string, workerName: string, workerId?: string) => {
      const now = new Date().toISOString();
      setIssues((prev) =>
        prev.map((issue) => {
          if (issue.id !== issueId) return issue;
          const nextWorkerId = workerId ?? issue.assignedToId ?? workerName;
          const nextHistory = [
            ...issue.activityHistory,
            {
              id: `evt-${Date.now()}`,
              timestamp: now,
              actor: currentUser?.fullName ?? "Ward Coordinator",
              action: `Worker assigned: ${workerName}`,
            },
          ];
          const updated: SanitationIssue = {
            ...issue,
            assignedTo: workerName,
            assignedToName: workerName,
            assignedToId: nextWorkerId,
            assignedAt: now,
            status: "assigned",
            updatedAt: now,
            activityHistory: nextHistory,
          };
          patchIssueInFirestore(issueId, {
            assignedTo: workerName,
            assignedToName: workerName,
            assignedToId: nextWorkerId,
            assignedAt: now,
            status: "assigned",
            updatedAt: now,
            activityHistory: nextHistory,
          });
          return updated;
        })
      );

      addToast({
        title: "Worker Assigned",
        description: `${workerName} has been dispatched.`,
        variant: "info",
      });
    },
    [currentUser, addToast, patchIssueInFirestore]
  );

  const updateIssueStatus = useCallback(
    (issueId: string, status: IssueStatus, actor: string, note?: string) => {
      const now = new Date().toISOString();
      setIssues((prev) =>
        prev.map((issue) => {
          if (issue.id !== issueId) return issue;
          const nextHistory = [
            ...issue.activityHistory,
            {
              id: `evt-${Date.now()}`,
              timestamp: now,
              actor,
              action: note || `Status updated to ${status.replace("_", " ")}`,
            },
          ];
          const updated: SanitationIssue = {
            ...issue,
            status,
            updatedAt: now,
            closedAt: status === "resolved" ? now : issue.closedAt,
            activityHistory: nextHistory,
          };
          const patch: Record<string, unknown> = {
            status,
            updatedAt: now,
            activityHistory: nextHistory,
          };
          if (status === "resolved") {
            patch.closedAt = now;
          }
          patchIssueInFirestore(issueId, patch);
          return updated;
        })
      );

      addToast({
        title: "Status Updated",
        description: `Issue ${issueId} marked as ${status.replace("_", " ")}.`,
        variant: status === "resolved" ? "success" : "info",
      });
    },
    [addToast, patchIssueInFirestore]
  );

  const rejectVerification = useCallback(
    (issueId: string, reason?: string) => {
      const now = new Date().toISOString();
      const reasonText =
        reason?.trim() || "Cleanup proof insufficient; please re-clean and upload.";

      setIssues((prev) =>
        prev.map((issue) => {
          if (issue.id !== issueId) return issue;
          const nextHistory = [
            ...issue.activityHistory,
            {
              id: `evt-${Date.now()}`,
              timestamp: now,
              actor: currentUser?.fullName ?? "Ward Coordinator",
              action: `Verification rejected: ${reasonText}`,
            },
          ];
          const updated: SanitationIssue = {
            ...issue,
            status: "in_progress",
            rejectionReason: reasonText,
            updatedAt: now,
            activityHistory: nextHistory,
          };
          patchIssueInFirestore(issueId, {
            status: "in_progress",
            rejectionReason: reasonText,
            updatedAt: now,
            activityHistory: nextHistory,
          });
          return updated;
        })
      );

      addToast({
        title: "Proof Rejected",
        description: "Worker has been asked to re-submit cleanup proof.",
        variant: "warning",
      });
    },
    [currentUser, addToast, patchIssueInFirestore]
  );

  const updateIssuePriority = useCallback(
    (issueId: string, priority: IssuePriority) => {
      const now = new Date().toISOString();
      setIssues((prev) =>
        prev.map((issue) => {
          if (issue.id !== issueId) return issue;
          const nextHistory = [
            ...issue.activityHistory,
            {
              id: `evt-${Date.now()}`,
              timestamp: now,
              actor: currentUser?.fullName ?? "Ward Coordinator",
              action: `Priority changed to ${priority}`,
            },
          ];
          const updated: SanitationIssue = {
            ...issue,
            priority,
            updatedAt: now,
            activityHistory: nextHistory,
          };
          patchIssueInFirestore(issueId, {
            priority,
            updatedAt: now,
            activityHistory: nextHistory,
          });
          return updated;
        })
      );
    },
    [currentUser, patchIssueInFirestore]
  );

  const updateSlaConfig = useCallback(
    async (
      priority: IssuePriority,
      durationHours: number,
      category?: IssueCategory | null
    ) => {
      setSlaConfigs((prev) =>
        prev.map((cfg) =>
          cfg.priority === priority && (cfg.category ?? null) === (category ?? null)
            ? { ...cfg, durationHours }
            : cfg
        )
      );
      try {
        const db = getFirebaseDb();
        const configId = category ? `sla-${priority}-${category}` : `sla-${priority}`;
        await setDoc(
          doc(db, "slaConfigs", configId),
          {
            id: configId,
            priority,
            category: category ?? null,
            durationHours,
          },
          { merge: true }
        );
      } catch {
        // Ignore if running in local demo mode without Firestore auth
      }
      addToast({
        title: "SLA Updated",
        description: `${priority.toUpperCase()} SLA set to ${durationHours}h.`,
        variant: "success",
      });
    },
    [addToast]
  );

  const markNotificationRead = useCallback(async (notificationId: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === notificationId ? { ...n, isRead: true } : n))
    );
    try {
      const db = getFirebaseDb();
      await updateDoc(doc(db, "notifications", notificationId), {
        isRead: true,
      });
    } catch {
      // Ignore in local demo mode
    }
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    const unread = notifications.filter((n) => !n.isRead);
    if (unread.length === 0) return;

    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    try {
      const db = getFirebaseDb();
      const batch = writeBatch(db);
      for (const n of unread) {
        batch.update(doc(db, "notifications", n.id), { isRead: true });
      }
      await batch.commit();
    } catch {
      setNotifications((prev) =>
        prev.map((n) =>
          unread.some((u) => u.id === n.id) ? { ...n, isRead: false } : n
        )
      );
    }
  }, [notifications]);

  const emitNotification = useCallback(
    async (
      eventType:
        | "issue_submitted"
        | "worker_assigned"
        | "issue_status_or_priority_changed"
        | "completion_proof_submitted",
      issueId: string,
      dedupeKey: string
    ) => {
      try {
        await fetch("/api/notifications/emit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ eventType, issueId, dedupeKey }),
        });
      } catch {
        // Non-fatal background notification
      }
    },
    []
  );

  const submitCompletionProof = useCallback(
    (issueId: string, afterPhotoUrl: string, completionNote: string) => {
      const trimmedNote = completionNote.trim();
      if (!afterPhotoUrl || !trimmedNote) {
        addToast({
          title: "Incomplete Proof",
          description:
            "Both an after-cleanup photo and a completion note are required.",
          variant: "error",
        });
        return;
      }

      const now = new Date().toISOString();
      const targetIssue = issues.find((i) => i.id === issueId);
      const nextHistory = targetIssue
        ? [
            ...targetIssue.activityHistory,
            {
              id: `evt-${Date.now()}`,
              timestamp: now,
              actor: currentUser?.fullName ?? "Field Worker",
              action: `Uploaded completion proof photo: ${trimmedNote}`,
            },
          ]
        : [];
      const firestorePatch = {
        afterPhotoUrl,
        completionNote: trimmedNote,
        proofSubmittedAt: now,
        rejectionReason: deleteField(),
        aiVerification: deleteField(),
        aiVerificationError: deleteField(),
        status: "pending_verification",
        updatedAt: now,
        activityHistory: nextHistory,
      };

      setIssues((prev) =>
        prev.map((issue) => {
          if (issue.id !== issueId) return issue;
          return {
            ...issue,
            afterPhotoUrl,
            completionNote: trimmedNote,
            proofSubmittedAt: now,
            rejectionReason: undefined,
            aiVerification: undefined,
            aiVerificationError: undefined,
            status: "pending_verification",
            updatedAt: now,
            activityHistory: nextHistory,
          };
        })
      );

      // Persist completion proof first, then trigger advisory-only Gemini AI verification
      void (async () => {
        try {
          const db = getFirebaseDb();
          await updateDoc(doc(db, "issues", issueId), firestorePatch);
        } catch {
          // Ignore in local demo mode
        }

        if (!targetIssue?.beforePhotoUrl) return;

        try {
          const res = await fetch("/api/verify-cleanup", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              issueId,
              beforeImageUrl: targetIssue.beforePhotoUrl,
              afterImageUrl: afterPhotoUrl,
            }),
          });
          const data = await res.json().catch(() => null);
          setIssues((prev) =>
            prev.map((issue) => {
              if (issue.id !== issueId) return issue;
              if (res.ok && data?.success && data?.result) {
                patchIssueInFirestore(issueId, {
                  aiVerification: data.result,
                });
                return {
                  ...issue,
                  aiVerification: data.result,
                  aiVerificationError: undefined,
                };
              }
              return {
                ...issue,
                aiVerificationError:
                  data?.error ||
                  "AI verification unavailable. Use manual review.",
              };
            })
          );
        } catch {
          setIssues((prev) =>
            prev.map((issue) =>
              issue.id === issueId
                ? {
                    ...issue,
                    aiVerificationError:
                      "AI verification service unreachable. Use manual review.",
                  }
                : issue
            )
          );
        }
      })();

      addToast({
        title: "Proof Submitted",
        description: "Sent to Ward Coordinator for verification.",
        variant: "success",
      });
    },
    [
      issues,
      currentUser,
      addToast,
      persistIssueToFirestore,
      patchIssueInFirestore,
    ]
  );

  const updateUserProfile = useCallback(
    async (updates: UserProfileUpdateInput) => {
      if (!currentUser?.id) return;
      const db = getFirebaseDb();
      const payload: Record<string, unknown> = {
        updatedAt: new Date().toISOString(),
      };
      if (updates.fullName !== undefined) payload.fullName = updates.fullName.trim();
      if (updates.phone !== undefined) payload.phone = updates.phone.trim();
      if (updates.wardName !== undefined) payload.ward = updates.wardName.trim() || null;
      if (updates.address !== undefined) payload.address = updates.address.trim();
      if (updates.latitude !== undefined) payload.latitude = updates.latitude;
      if (updates.longitude !== undefined) payload.longitude = updates.longitude;

      await setDoc(doc(db, "users", currentUser.id), payload, { merge: true });

      const nextUser: CurrentUserProfile = {
        ...currentUser,
        fullName:
          updates.fullName !== undefined
            ? updates.fullName.trim() || currentUser.fullName
            : currentUser.fullName,
        phone: updates.phone !== undefined ? updates.phone.trim() : currentUser.phone,
        wardName:
          updates.wardName !== undefined
            ? updates.wardName.trim() || null
            : currentUser.wardName,
        wardId:
          updates.wardName !== undefined
            ? updates.wardName.trim() || null
            : currentUser.wardId,
        address:
          updates.address !== undefined ? updates.address.trim() : currentUser.address,
        latitude:
          updates.latitude !== undefined ? updates.latitude : currentUser.latitude,
        longitude:
          updates.longitude !== undefined ? updates.longitude : currentUser.longitude,
      };
      setCurrentUser(nextUser);

      try {
        window.localStorage.setItem(
          "civicque_active_user",
          JSON.stringify({
            uid: nextUser.id,
            fullName: nextUser.fullName,
            email: nextUser.email,
            phone: nextUser.phone,
            role: nextUser.role,
            ward: nextUser.wardName,
            address: nextUser.address,
            latitude: nextUser.latitude,
            longitude: nextUser.longitude,
          })
        );
      } catch {
        // ignore storage errors
      }

      addToast({
        title: "Profile updated",
        description: "Your account and location details have been saved.",
        variant: "success",
      });
    },
    [currentUser, addToast]
  );

  return (
    <CivicContext.Provider
      value={{
        role,
        setRole,
        currentUser,
        isAuthLoading,
        issues,
        workers,
        wards,
        isIssuesLoading,
        issuesError,
        isWorkersLoading,
        isWardsLoading,
        slaConfigs,
        notifications,
        toasts,
        upvotingIssueIds,
        addToast,
        dismissToast,
        toggleUpvote,
        submitIssue,
        assignWorker,
        updateIssueStatus,
        rejectVerification,
        updateIssuePriority,
        updateSlaConfig,
        markNotificationRead,
        markAllNotificationsRead,
        submitCompletionProof,
        updateUserProfile,
      }}
    >
      {children}
    </CivicContext.Provider>
  );
}

export function useCivic() {
  const ctx = useContext(CivicContext);
  if (!ctx) {
    throw new Error("useCivic must be used within a CivicProvider");
  }
  return ctx;
}
