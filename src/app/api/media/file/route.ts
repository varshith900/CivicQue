import { NextRequest } from "next/server";
import { requireApiRole } from "@/lib/auth/server";
import { getAdminDb, getAdminStorage } from "@/lib/firebase/admin";
import {
  handleMediaFileRequest,
  type IssueMediaAuthRecord,
  type MediaDraftRecord,
} from "@/lib/security/media-service";

export async function GET(request: NextRequest) {
  const adminDb = getAdminDb();

  return handleMediaFileRequest(request, {
    requireApiRole,
    getIssueById: async (issueId: string) => {
      const snap = await adminDb.collection("issues").doc(issueId).get();
      if (!snap.exists) return null;
      return snap.data() as IssueMediaAuthRecord;
    },
    getUserAuthzById: async (uid: string) => {
      const snap = await adminDb.collection("users").doc(uid).get();
      if (!snap.exists) return null;
      return snap.data() as { authorizedWards?: string[] };
    },
    getDraftById: async (draftId: string) => {
      const snap = await adminDb.collection("mediaDrafts").doc(draftId).get();
      if (!snap.exists) return null;
      return snap.data() as MediaDraftRecord;
    },
    readFromStorage: async (bucket: string, storagePath: string) => {
      try {
        const file = getAdminStorage().bucket(bucket).file(storagePath);
        const [metadata] = await file.getMetadata();
        const [buffer] = await file.download();
        return {
          buffer,
          contentType: metadata.contentType || "image/jpeg",
        };
      } catch {
        return null;
      }
    },
  });
}
