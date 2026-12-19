import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { NextRequest, NextResponse } from "next/server";
import type { ServerSessionUser } from "@/lib/auth/server";
import type { UserRole } from "@/types/civic";
import {
  handleMediaFileRequest,
  handleMediaUploadRequest,
  type MediaDraftRecord,
  type MediaFileDeps,
  type MediaUploadDeps,
} from "@/lib/security/media-service";
import { loadIssueImageAsInlinePart } from "@/lib/security/image-loader";

const VALID_JPEG_BYTES = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
  0x01, 0x01, 0x00, 0x48, 0x00, 0x48, 0x00, 0x00, 0xff, 0xd9,
]);

const RESIDENT_SESSION: ServerSessionUser = {
  uid: "resident-1",
  email: "r1@civicque.test",
  fullName: "Resident One",
  phone: "",
  role: "resident",
  ward: "Ward 14 - Oakwood",
};

const WORKER_SESSION: ServerSessionUser = {
  uid: "worker-1",
  email: "w1@civicque.test",
  fullName: "Worker One",
  phone: "",
  role: "worker",
  ward: "Ward 14 - Oakwood",
};

function makeUploadRequest(formData: FormData): NextRequest {
  return new NextRequest("https://civicque.example/api/media/upload", {
    method: "POST",
    headers: { origin: "https://civicque.example" },
    body: formData,
  });
}

function makeDeps(
  session: ServerSessionUser | null,
  storageMap = new Map<string, { buffer: Buffer; contentType: string }>()
): MediaUploadDeps {
  return {
    verifySameOrigin: () => true,
    requireApiRole: async (_req, allowedRoles: UserRole[]) => {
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
    },
    configuredBucket: "civicque-bucket",
    getIssueById: async (issueId) =>
      issueId === "ISS-1001"
        ? { assignedToId: "worker-1", ward: "Ward 14 - Oakwood" }
        : null,
    saveToStorage: async ({ storagePath, buffer, contentType }) => {
      storageMap.set(storagePath, { buffer, contentType });
    },
  };
}

describe("Firebase Storage & media management", () => {
  it("allows resident to upload a valid before-photo and returns storage metadata", async () => {
    const storageMap = new Map<string, { buffer: Buffer; contentType: string }>();
    const fd = new FormData();
    fd.append("imageType", "before");
    fd.append("issueId", "ISS-1001");
    fd.append("file", new Blob([VALID_JPEG_BYTES], { type: "image/jpeg" }), "before.jpg");

    const res = await handleMediaUploadRequest(
      makeUploadRequest(fd),
      makeDeps(RESIDENT_SESSION, storageMap)
    );
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.success, true);
    assert.ok(body.storagePath.startsWith("issues/ISS-1001/before/"));
    assert.ok(body.url.startsWith("/api/media/file?path="));
    assert.equal(body.contentType, "image/jpeg");
    assert.equal(body.uploadedBy, "resident-1");
    assert.equal(storageMap.size, 1);
  });

  it("allows assigned worker to upload after-photo and blocks resident/unassigned worker (403)", async () => {
    const fd1 = new FormData();
    fd1.append("imageType", "after");
    fd1.append("issueId", "ISS-1001");
    fd1.append("file", new Blob([VALID_JPEG_BYTES], { type: "image/jpeg" }), "after.jpg");

    const resWorker = await handleMediaUploadRequest(
      makeUploadRequest(fd1),
      makeDeps(WORKER_SESSION)
    );
    assert.equal(resWorker.status, 200);

    const fd2 = new FormData();
    fd2.append("imageType", "after");
    fd2.append("issueId", "ISS-1001");
    fd2.append("file", new Blob([VALID_JPEG_BYTES], { type: "image/jpeg" }), "after.jpg");

    const resResident = await handleMediaUploadRequest(
      makeUploadRequest(fd2),
      makeDeps(RESIDENT_SESSION)
    );
    assert.equal(resResident.status, 403);
  });

  it("rejects unauthenticated uploads (401), invalid/spoofed file types (400), and oversized files (413)", async () => {
    const fdUnauth = new FormData();
    fdUnauth.append("imageType", "before");
    fdUnauth.append("issueId", "ISS-1001");
    fdUnauth.append("file", new Blob([VALID_JPEG_BYTES], { type: "image/jpeg" }), "a.jpg");
    assert.equal(
      (await handleMediaUploadRequest(makeUploadRequest(fdUnauth), makeDeps(null))).status,
      401
    );

    const fdSpoof = new FormData();
    fdSpoof.append("imageType", "before");
    fdSpoof.append("issueId", "ISS-1001");
    fdSpoof.append(
      "file",
      new Blob([Buffer.from("<svg>not-a-jpeg</svg>")], { type: "image/jpeg" }),
      "spoof.jpg"
    );
    assert.equal(
      (
        await handleMediaUploadRequest(
          makeUploadRequest(fdSpoof),
          makeDeps(RESIDENT_SESSION)
        )
      ).status,
      400
    );

    const bigBuf = Buffer.alloc(5 * 1024 * 1024 + 32, 0xaa);
    bigBuf[0] = 0xff;
    bigBuf[1] = 0xd8;
    bigBuf[2] = 0xff;
    const fdBig = new FormData();
    fdBig.append("imageType", "before");
    fdBig.append("issueId", "ISS-1001");
    fdBig.append("file", new Blob([bigBuf], { type: "image/jpeg" }), "big.jpg");
    assert.equal(
      (
        await handleMediaUploadRequest(
          makeUploadRequest(fdBig),
          makeDeps(RESIDENT_SESSION)
        )
      ).status,
      413
    );
  });

  it("retrieves /api/media/file?path=... directly from Firebase Admin Storage for Gemini verification", async () => {
    const part = await loadIssueImageAsInlinePart(
      "/api/media/file?path=issues%2FISS-1001%2Fbefore%2Fabc.jpg",
      {
        configuredBucket: "civicque-bucket",
        getStorageFile: () => ({
          getMetadata: async () => [
            { contentType: "image/jpeg", size: VALID_JPEG_BYTES.byteLength },
          ],
          download: async () => [VALID_JPEG_BYTES],
        }),
      }
    );
    assert.equal(part.inlineData.mimeType, "image/jpeg");
    assert.equal(part.inlineData.data, VALID_JPEG_BYTES.toString("base64"));
  });

  it("enforces issue, ward, profile, and draft authorization on GET /api/media/file", async () => {
    const issuePath = "issues/ISS-1001/before/photo.jpg";
    const draftPath = "drafts/resident-1/draft-1/photo.jpg";
    const profilePath = "users/resident-1/profile/avatar.jpg";

    const makeFileDeps = (
      session: ServerSessionUser | null,
      draftOverride?: Partial<MediaDraftRecord>
    ): MediaFileDeps => ({
      requireApiRole: async (_req, allowedRoles: UserRole[]) => {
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
      },
      configuredBucket: "civicque-bucket",
      getIssueById: async (id) =>
        id === "ISS-1001"
          ? {
              reportedById: "resident-1",
              assignedToId: "worker-1",
              ward: "Ward 14 - Oakwood",
              beforePhotoMeta: { storagePath: issuePath },
            }
          : null,
      getUserAuthzById: async (uid) =>
        uid === "coord-oakwood"
          ? { authorizedWards: ["Ward 14 - Oakwood"] }
          : { authorizedWards: ["Ward 15 - Market Central"] },
      getDraftById: async () => ({
        draftId: "draft-1",
        ownerUid: "resident-1",
        storagePath: draftPath,
        contentType: "image/jpeg",
        fileSize: VALID_JPEG_BYTES.byteLength,
        createdAt: "2026-12-19T10:00:00Z",
        expiresAt: "2026-12-20T10:00:00Z",
        status: "pending",
        ...draftOverride,
      }),
      readFromStorage: async () => ({
        buffer: VALID_JPEG_BYTES,
        contentType: "image/jpeg",
      }),
      now: () => new Date("2026-12-19T12:00:00Z"),
    });

    const reqFor = (p: string) =>
      new NextRequest(
        `https://civicque.example/api/media/file?path=${encodeURIComponent(p)}`
      );

    // Unauthenticated -> 401
    assert.equal(
      (await handleMediaFileRequest(reqFor(issuePath), makeFileDeps(null))).status,
      401
    );

    // Other resident -> 403
    assert.equal(
      (
        await handleMediaFileRequest(
          reqFor(issuePath),
          makeFileDeps({ ...RESIDENT_SESSION, uid: "resident-2" })
        )
      ).status,
      403
    );

    // Unassigned worker -> 403
    assert.equal(
      (
        await handleMediaFileRequest(
          reqFor(issuePath),
          makeFileDeps({ ...WORKER_SESSION, uid: "worker-2" })
        )
      ).status,
      403
    );

    // Cross-ward coordinator -> 403
    assert.equal(
      (
        await handleMediaFileRequest(
          reqFor(issuePath),
          makeFileDeps({
            ...RESIDENT_SESSION,
            uid: "coord-other",
            role: "coordinator",
            ward: "Ward 15 - Market Central",
          })
        )
      ).status,
      403
    );

    // Authorized ward coordinator -> 200
    assert.equal(
      (
        await handleMediaFileRequest(
          reqFor(issuePath),
          makeFileDeps({
            ...RESIDENT_SESSION,
            uid: "coord-oakwood",
            role: "coordinator",
            ward: "Ward 14 - Oakwood",
          })
        )
      ).status,
      200
    );

    // Unauthorized profile access -> 403
    assert.equal(
      (
        await handleMediaFileRequest(
          reqFor(profilePath),
          makeFileDeps({ ...RESIDENT_SESSION, uid: "resident-2" })
        )
      ).status,
      403
    );

    // Draft non-owner -> 403, expired -> 410, owner -> 200
    assert.equal(
      (
        await handleMediaFileRequest(
          reqFor(draftPath),
          makeFileDeps({ ...RESIDENT_SESSION, uid: "resident-2" })
        )
      ).status,
      403
    );
    assert.equal(
      (
        await handleMediaFileRequest(
          reqFor(draftPath),
          makeFileDeps(RESIDENT_SESSION, { expiresAt: "2026-12-19T11:00:00Z" })
        )
      ).status,
      410
    );
    assert.equal(
      (
        await handleMediaFileRequest(
          reqFor(draftPath),
          makeFileDeps(RESIDENT_SESSION)
        )
      ).status,
      200
    );
  });
});
