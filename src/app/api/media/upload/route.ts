import { NextRequest } from "next/server";
import { requireApiRole, verifySameOrigin } from "@/lib/auth/server";
import { getAdminDb, getAdminStorage } from "@/lib/firebase/admin";
import {
  handleMediaUploadRequest,
  type IssueMediaAuthRecord,
  type MediaDraftRecord,
} from "@/lib/security/media-service";

export async function POST(request: NextRequest) {
  return handleMediaUploadRequest(request, {
    verifySameOrigin,
    requireApiRole,
    getIssueById: async (issueId: string) => {
      const snap = await getAdminDb().collection("issues").doc(issueId).get();
      if (!snap.exists) return null;
      return snap.data() as IssueMediaAuthRecord;
    },
    saveToStorage: async ({
      bucket,
      storagePath,
      buffer,
      contentType,
      metadata,
    }) => {
      const file = getAdminStorage().bucket(bucket).file(storagePath);
      await file.save(buffer, {
        resumable: false,
        contentType,
        metadata: { metadata },
      });
    },
    saveDraftRecord: async (draft: MediaDraftRecord) => {
      await getAdminDb()
        .collection("mediaDrafts")
        .doc(draft.draftId)
        .set(draft);
    },
  });
}
