import { NextRequest } from "next/server";
import { requireApiRole, verifySameOrigin } from "@/lib/auth/server";
import { getAdminDb, getAdminStorage } from "@/lib/firebase/admin";
import {
  buildMediaFileUrl,
  handleAttachDraftRequest,
  type IssueMediaAuthRecord,
  type MediaDraftRecord,
} from "@/lib/security/media-service";

export async function POST(request: NextRequest) {
  const adminDb = getAdminDb();

  return handleAttachDraftRequest(request, {
    verifySameOrigin,
    requireApiRole,
    getDraftById: async (draftId: string) => {
      const snap = await adminDb.collection("mediaDrafts").doc(draftId).get();
      if (!snap.exists) return null;
      return snap.data() as MediaDraftRecord;
    },
    getIssueById: async (issueId: string) => {
      const snap = await adminDb.collection("issues").doc(issueId).get();
      if (!snap.exists) return null;
      return snap.data() as IssueMediaAuthRecord;
    },
    promoteDraftToIssue: async ({
      bucket,
      draft,
      issueId,
      targetPath,
      attachedAt,
    }) => {
      const storageBucket = getAdminStorage().bucket(bucket);
      const sourceFile = storageBucket.file(draft.storagePath);
      const targetFile = storageBucket.file(targetPath);

      await sourceFile.copy(targetFile);

      const batch = adminDb.batch();
      batch.update(adminDb.collection("issues").doc(issueId), {
        beforePhotoUrl: buildMediaFileUrl(targetPath),
        beforePhotoMeta: {
          storagePath: targetPath,
          contentType: draft.contentType,
          fileSize: draft.fileSize,
          uploadedBy: draft.ownerUid,
          uploadedAt: draft.createdAt,
          attachedAt,
          imageType: "before",
        },
      });
      batch.update(adminDb.collection("mediaDrafts").doc(draft.draftId), {
        status: "attached",
        attachedIssueId: issueId,
        attachedAt,
      });
      await batch.commit();
    },
  });
}
