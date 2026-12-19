import { NextRequest } from "next/server";
import { requireApiRole, verifySameOrigin } from "@/lib/auth/server";
import { getAdminDb } from "@/lib/firebase/admin";
import { isCoordinatorAuthorizedForWard } from "@/lib/firestore/validation";
import {
  handleEmitNotificationRequest,
  type IssueForNotification,
} from "@/lib/security/notification-service";
import type { AppNotification } from "@/types/civic";

export async function POST(request: NextRequest) {
  const adminDb = getAdminDb();

  return handleEmitNotificationRequest(request, {
    verifySameOrigin,
    requireApiRole,
    getIssueById: async (issueId: string) => {
      const snap = await adminDb.collection("issues").doc(issueId).get();
      if (!snap.exists) return null;
      return snap.data() as IssueForNotification;
    },
    getUserAuthzById: async (uid: string) => {
      const snap = await adminDb.collection("users").doc(uid).get();
      if (!snap.exists) return null;
      return snap.data() as { authorizedWards?: string[] };
    },
    getCoordinatorsForWard: async (ward: string) => {
      if (!ward) return [];
      const snap = await adminDb
        .collection("users")
        .where("role", "==", "coordinator")
        .get();
      return snap.docs
        .filter((d) => {
          const data = d.data() as {
            ward?: string | null;
            authorizedWards?: string[];
          };
          return isCoordinatorAuthorizedForWard(
            {
              role: "coordinator",
              ward: data.ward,
              authorizedWards: data.authorizedWards,
            },
            ward
          );
        })
        .map((d) => d.id);
    },
    writeNotificationsIdempotent: async (notifications: AppNotification[]) => {
      if (notifications.length === 0) {
        return { created: 0, deduplicated: 0 };
      }

      let created = 0;
      let deduplicated = 0;

      await adminDb.runTransaction(async (tx) => {
        const refs = notifications.map((n) =>
          adminDb.collection("notifications").doc(n.id)
        );
        const snaps = await Promise.all(refs.map((r) => tx.get(r)));

        for (let i = 0; i < notifications.length; i++) {
          if (snaps[i].exists) {
            deduplicated++;
          } else {
            tx.set(refs[i], notifications[i]);
            created++;
          }
        }
      });

      return { created, deduplicated };
    },
  });
}
