import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { NextRequest, NextResponse } from "next/server";
import type { ServerSessionUser } from "@/lib/auth/server";
import type { UserRole } from "@/types/civic";
import {
  buildMediaFileUrl,
  handleAttachDraftRequest,
  handleMediaFileRequest,
  handleMediaUploadRequest,
  type IssueMediaAuthRecord,
  type MediaDraftRecord,
} from "@/lib/security/media-service";

const VALID_JPEG_BYTES = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
  0x01, 0x01, 0x00, 0x48, 0x00, 0x48, 0x00, 0x00, 0xff, 0xd9,
]);

const RESIDENT_1: ServerSessionUser = {
  uid: "resident-1",
  email: "r1@civicque.test",
  fullName: "Resident One",
  phone: "",
  role: "resident",
  ward: "Ward 14 - Oakwood",
};

const RESIDENT_2: ServerSessionUser = {
  uid: "resident-2",
  email: "r2@civicque.test",
  fullName: "Resident Two",
  phone: "",
  role: "resident",
  ward: "Ward 14 - Oakwood",
};

const COORD_OAKWOOD: ServerSessionUser = {
  uid: "coord-oakwood",
  email: "coord@civicque.test",
  fullName: "Oakwood Coordinator",
  phone: "",
  role: "coordinator",
  ward: "Ward 14 - Oakwood",
};

function makeAuthChecker(session: ServerSessionUser | null) {
  return async (_req: NextRequest, allowedRoles: UserRole[]) => {
    if (!session) {
      return {
        errorResponse: NextResponse.json(
          { success: false, error: "Authentication required." },
          { status: 401 }
        ),
      };
    }
    if (!allowedRoles.includes(session.role)) {
      return {
        errorResponse: NextResponse.json(
          { success: false, error: "Forbidden." },
          { status: 403 }
        ),
      };
    }
    return { session };
  };
}

describe("End-to-end media lifecycle & draft attachment", () => {
  it("completes draft upload -> issue attachment -> refresh retrieval -> coordinator access -> unauthorized rejection", async () => {
    const storage = new Map<string, { buffer: Buffer; contentType: string }>();
    const drafts = new Map<string, MediaDraftRecord>();
    const issues = new Map<string, IssueMediaAuthRecord>();
    const now = new Date("2026-12-19T12:00:00Z");

    // 1. Resident uploads a draft image
    const fd = new FormData();
    fd.append("imageType", "draft");
    fd.append("file", new Blob([VALID_JPEG_BYTES], { type: "image/jpeg" }), "bin.jpg");

    const uploadRes = await handleMediaUploadRequest(
      new NextRequest("https://civicque.example/api/media/upload", {
        method: "POST",
        headers: { origin: "https://civicque.example" },
        body: fd,
      }),
      {
        verifySameOrigin: () => true,
        requireApiRole: makeAuthChecker(RESIDENT_1),
        configuredBucket: "civicque-bucket",
        getIssueById: async () => null,
        saveToStorage: async ({ storagePath, buffer, contentType }) => {
          storage.set(storagePath, { buffer, contentType });
        },
        saveDraftRecord: async (draft) => {
          drafts.set(draft.draftId, draft);
        },
        now: () => now,
      }
    );
    assert.equal(uploadRes.status, 200);
    const uploadBody = await uploadRes.json();
    assert.ok(uploadBody.draftId);

    // 2. Resident creates an issue
    issues.set("ISS-NEW-1", {
      reportedById: "resident-1",
      ward: "Ward 14 - Oakwood",
      beforePhotoUrl: uploadBody.url,
    });

    // 3. Another user cannot claim the draft (403)
    const hijackRes = await handleAttachDraftRequest(
      new NextRequest("https://civicque.example/api/media/drafts/attach", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "https://civicque.example",
        },
        body: JSON.stringify({
          draftId: uploadBody.draftId,
          issueId: "ISS-NEW-1",
        }),
      }),
      {
        verifySameOrigin: () => true,
        requireApiRole: makeAuthChecker(RESIDENT_2),
        configuredBucket: "civicque-bucket",
        getDraftById: async (id) => drafts.get(id) ?? null,
        getIssueById: async (id) => issues.get(id) ?? null,
        promoteDraftToIssue: async () => {},
        now: () => now,
      }
    );
    assert.equal(hijackRes.status, 403);

    // 4. Draft owner attaches draft to permanent issue
    const attachDeps = {
      verifySameOrigin: () => true,
      requireApiRole: makeAuthChecker(RESIDENT_1),
      configuredBucket: "civicque-bucket",
      getDraftById: async (id: string) => drafts.get(id) ?? null,
      getIssueById: async (id: string) => issues.get(id) ?? null,
      promoteDraftToIssue: async ({
        draft,
        issueId,
        targetPath,
        attachedAt,
      }: {
        bucket: string;
        draft: MediaDraftRecord;
        issueId: string;
        targetPath: string;
        attachedAt: string;
      }) => {
        const src = storage.get(draft.storagePath)!;
        storage.set(targetPath, { ...src });
        const issue = issues.get(issueId)!;
        issue.beforePhotoUrl = buildMediaFileUrl(targetPath);
        issue.beforePhotoMeta = { storagePath: targetPath };
        draft.status = "attached";
        draft.attachedIssueId = issueId;
        draft.attachedAt = attachedAt;
      },
      now: () => now,
    };

    const attachRes = await handleAttachDraftRequest(
      new NextRequest("https://civicque.example/api/media/drafts/attach", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "https://civicque.example",
        },
        body: JSON.stringify({
          draftId: uploadBody.draftId,
          issueId: "ISS-NEW-1",
        }),
      }),
      attachDeps
    );
    assert.equal(attachRes.status, 200);
    const attachBody = await attachRes.json();
    assert.ok(attachBody.storagePath.startsWith("issues/ISS-NEW-1/before/"));

    // Retry-safe: calling attach again for same issue returns 200 idempotently
    const retryRes = await handleAttachDraftRequest(
      new NextRequest("https://civicque.example/api/media/drafts/attach", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "https://civicque.example",
        },
        body: JSON.stringify({
          draftId: uploadBody.draftId,
          issueId: "ISS-NEW-1",
        }),
      }),
      attachDeps
    );
    assert.equal(retryRes.status, 200);
    assert.equal((await retryRes.json()).alreadyAttached, true);

    // 5. Resident refreshes & sees the permanent image; Coordinator in ward can access; Resident 2 is rejected
    const fileUrl = `https://civicque.example${attachBody.url}`;
    const makeFileDeps = (s: ServerSessionUser) => ({
      requireApiRole: makeAuthChecker(s),
      configuredBucket: "civicque-bucket",
      getIssueById: async (id: string) => issues.get(id) ?? null,
      getUserAuthzById: async () => ({
        authorizedWards: ["Ward 14 - Oakwood"],
      }),
      getDraftById: async (id: string) => drafts.get(id) ?? null,
      readFromStorage: async (_b: string, p: string) => storage.get(p) ?? null,
    });

    assert.equal(
      (
        await handleMediaFileRequest(
          new NextRequest(fileUrl),
          makeFileDeps(RESIDENT_1)
        )
      ).status,
      200
    );
    assert.equal(
      (
        await handleMediaFileRequest(
          new NextRequest(fileUrl),
          makeFileDeps(COORD_OAKWOOD)
        )
      ).status,
      200
    );
    assert.equal(
      (
        await handleMediaFileRequest(
          new NextRequest(fileUrl),
          makeFileDeps(RESIDENT_2)
        )
      ).status,
      403
    );

    // 6. Attached images survive draft cleanup (only status === "pending" & expired are cleaned)
    assert.equal(drafts.get(uploadBody.draftId)?.status, "attached");
    assert.ok(storage.has(attachBody.storagePath));
  });
});
