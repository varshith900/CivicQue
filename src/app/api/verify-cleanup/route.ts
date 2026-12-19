import { NextRequest } from "next/server";
import { requireApiRole, verifySameOrigin } from "@/lib/auth/server";
import { getAdminDb, getAdminStorage } from "@/lib/firebase/admin";
import { createFirestoreRateLimitStore } from "@/lib/security/rate-limit";
import {
  handleVerifyCleanupRequest,
  type IssueRecordForVerification,
  type UserAuthorizationRecord,
} from "@/lib/security/verify-cleanup-service";

export async function POST(request: NextRequest) {
  const rateLimitStore = createFirestoreRateLimitStore();

  return handleVerifyCleanupRequest(request, {
    verifySameOrigin,
    requireApiRole,
    getIssueById: async (issueId: string) => {
      const snap = await getAdminDb().collection("issues").doc(issueId).get();
      if (!snap.exists) return null;
      return snap.data() as IssueRecordForVerification;
    },
    getUserAuthzById: async (uid: string) => {
      const snap = await getAdminDb().collection("users").doc(uid).get();
      if (!snap.exists) return null;
      return snap.data() as UserAuthorizationRecord;
    },
    rateLimitStore,
    imageLoaderDeps: {
      getStorageFile: (bucket, objectPath) =>
        getAdminStorage().bucket(bucket).file(objectPath),
    },
  });
}
