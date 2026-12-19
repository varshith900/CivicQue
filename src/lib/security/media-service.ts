import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import type { ServerSessionUser } from "@/lib/auth/server";
import type { UserRole } from "@/types/civic";
import { isCoordinatorAuthorizedForWard } from "@/lib/firestore/validation";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  type AllowedImageMimeType,
  hasValidImageMagicBytes,
  MAX_IMAGE_BYTES,
} from "@/lib/security/image-loader";

export type MediaImageType = "before" | "after" | "profile" | "draft";

const ISSUE_ID_REGEX = /^[A-Za-z0-9_-]{1,128}$/;
const DRAFT_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

const VALID_ISSUE_PATH_REGEX =
  /^issues\/([A-Za-z0-9_-]{1,128})\/(before|after)\/([A-Za-z0-9._-]{1,128})$/;
const VALID_DRAFT_PATH_REGEX =
  /^drafts\/([A-Za-z0-9_-]{1,128})\/([A-Za-z0-9_-]{1,128})\/([A-Za-z0-9._-]{1,128})$/;
const VALID_PROFILE_PATH_REGEX =
  /^users\/([A-Za-z0-9_-]{1,128})\/profile\/([A-Za-z0-9._-]{1,128})$/;

const MIME_TO_EXT: Record<AllowedImageMimeType, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export interface MediaMetadata {
  storagePath: string;
  contentType: AllowedImageMimeType;
  fileSize: number;
  uploadedBy: string;
  uploadedAt: string;
  imageType: MediaImageType;
}

export interface MediaDraftRecord {
  draftId: string;
  ownerUid: string;
  storagePath: string;
  contentType: AllowedImageMimeType;
  fileSize: number;
  createdAt: string;
  expiresAt: string;
  status: "pending" | "attached";
  attachedIssueId?: string;
  attachedAt?: string;
}

export interface AttachDraftDeps {
  verifySameOrigin: (request: NextRequest) => boolean;
  requireApiRole: (
    request: NextRequest,
    allowedRoles: UserRole[]
  ) => Promise<
    | { session: ServerSessionUser; errorResponse?: never }
    | { session?: never; errorResponse: NextResponse }
  >;
  configuredBucket?: string;
  getDraftById: (draftId: string) => Promise<MediaDraftRecord | null>;
  getIssueById: (issueId: string) => Promise<IssueMediaAuthRecord | null>;
  promoteDraftToIssue: (params: {
    bucket: string;
    draft: MediaDraftRecord;
    issueId: string;
    targetPath: string;
    attachedAt: string;
  }) => Promise<void>;
  now?: () => Date;
}

export interface IssueMediaAuthRecord {
  reportedById?: unknown;
  reportedByUid?: unknown;
  assignedToId?: unknown;
  ward?: unknown;
  beforePhotoUrl?: unknown;
  afterPhotoUrl?: unknown;
  beforePhotoMeta?: { storagePath?: string };
  afterPhotoMeta?: { storagePath?: string };
}

export interface MediaUploadDeps {
  verifySameOrigin: (request: NextRequest) => boolean;
  requireApiRole: (
    request: NextRequest,
    allowedRoles: UserRole[]
  ) => Promise<
    | { session: ServerSessionUser; errorResponse?: never }
    | { session?: never; errorResponse: NextResponse }
  >;
  configuredBucket?: string;
  getIssueById: (issueId: string) => Promise<IssueMediaAuthRecord | null>;
  saveToStorage: (params: {
    bucket: string;
    storagePath: string;
    buffer: Buffer;
    contentType: AllowedImageMimeType;
    metadata: Record<string, string>;
  }) => Promise<void>;
  saveDraftRecord?: (draft: MediaDraftRecord) => Promise<void>;
  now?: () => Date;
}

export interface MediaFileDeps {
  requireApiRole: (
    request: NextRequest,
    allowedRoles: UserRole[]
  ) => Promise<
    | { session: ServerSessionUser; errorResponse?: never }
    | { session?: never; errorResponse: NextResponse }
  >;
  configuredBucket?: string;
  getIssueById: (issueId: string) => Promise<IssueMediaAuthRecord | null>;
  getUserAuthzById: (
    uid: string
  ) => Promise<{ authorizedWards?: string[] } | null>;
  getDraftById: (draftId: string) => Promise<MediaDraftRecord | null>;
  readFromStorage: (
    bucket: string,
    storagePath: string
  ) => Promise<{ buffer: Buffer; contentType: string } | null>;
  now?: () => Date;
}

export function detectImageMimeFromMagicBytes(
  buf: Buffer
): AllowedImageMimeType | null {
  for (const mime of ALLOWED_IMAGE_MIME_TYPES) {
    if (hasValidImageMagicBytes(buf, mime)) {
      return mime;
    }
  }
  return null;
}

export function buildMediaFileUrl(storagePath: string): string {
  return `/api/media/file?path=${encodeURIComponent(storagePath)}`;
}

export async function handleMediaUploadRequest(
  request: NextRequest,
  deps: MediaUploadDeps
): Promise<NextResponse> {
  if (!deps.verifySameOrigin(request)) {
    return NextResponse.json(
      { success: false, error: "Cross-origin request rejected." },
      { status: 403 }
    );
  }

  const authCheck = await deps.requireApiRole(request, [
    "resident",
    "worker",
    "coordinator",
  ]);
  if (authCheck.errorResponse) {
    return authCheck.errorResponse;
  }

  const { session } = authCheck;
  const bucket =
    deps.configuredBucket ??
    process.env.FIREBASE_STORAGE_BUCKET ??
    process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ??
    "";

  if (!bucket) {
    return NextResponse.json(
      {
        success: false,
        code: "storage_not_configured",
        error: "Firebase Storage bucket is not configured on the server.",
      },
      { status: 503 }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid multipart form data." },
      { status: 400 }
    );
  }

  const imageTypeRaw = formData.get("imageType");
  const imageType =
    imageTypeRaw === "before" ||
    imageTypeRaw === "after" ||
    imageTypeRaw === "profile" ||
    imageTypeRaw === "draft"
      ? imageTypeRaw
      : null;

  if (!imageType) {
    return NextResponse.json(
      {
        success: false,
        error: "imageType must be 'before', 'after', 'draft', or 'profile'.",
      },
      { status: 400 }
    );
  }

  const issueIdRaw = formData.get("issueId");
  const issueId = typeof issueIdRaw === "string" ? issueIdRaw.trim() : "";

  if (imageType === "before" || imageType === "after") {
    if (!issueId || !ISSUE_ID_REGEX.test(issueId)) {
      return NextResponse.json(
        { success: false, error: "Valid issueId is required." },
        { status: 400 }
      );
    }
  }

  if (imageType === "after") {
    if (session.role === "resident") {
      return NextResponse.json(
        {
          success: false,
          error: "Forbidden: residents cannot upload after-cleanup proof.",
        },
        { status: 403 }
      );
    }
    const issue = await deps.getIssueById(issueId);
    if (!issue) {
      return NextResponse.json(
        { success: false, error: "Issue not found." },
        { status: 404 }
      );
    }
    if (session.role === "worker" && issue.assignedToId !== session.uid) {
      return NextResponse.json(
        {
          success: false,
          error: "Forbidden: you are not assigned to this issue.",
        },
        { status: 403 }
      );
    }
  }

  const fileEntry = formData.get("file");
  if (!fileEntry || typeof fileEntry === "string") {
    return NextResponse.json(
      { success: false, error: "Image file is required." },
      { status: 400 }
    );
  }

  const arrayBuffer = await fileEntry.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  if (buffer.byteLength === 0) {
    return NextResponse.json(
      { success: false, error: "Uploaded file is empty." },
      { status: 400 }
    );
  }

  if (buffer.byteLength > MAX_IMAGE_BYTES) {
    return NextResponse.json(
      {
        success: false,
        error: "Image exceeds the maximum allowed size of 5 MB.",
      },
      { status: 413 }
    );
  }

  // Never trust browser-supplied MIME type; inspect magic bytes
  const detectedMime = detectImageMimeFromMagicBytes(buffer);
  if (!detectedMime) {
    return NextResponse.json(
      {
        success: false,
        error: "Invalid image file. Only JPG, PNG, and WebP are allowed.",
      },
      { status: 400 }
    );
  }

  const ext = MIME_TO_EXT[detectedMime];
  const fileId = `${crypto.randomUUID()}.${ext}`;
  const nowDate = deps.now ? deps.now() : new Date();
  const uploadedAt = nowDate.toISOString();

  let storagePath: string;
  let draftId: string | undefined;
  let expiresAt: string | undefined;

  if (imageType === "profile") {
    storagePath = `users/${session.uid}/profile/${fileId}`;
  } else if (imageType === "draft") {
    draftId = crypto.randomUUID();
    expiresAt = new Date(nowDate.getTime() + DRAFT_TTL_MS).toISOString();
    storagePath = `drafts/${session.uid}/${draftId}/${fileId}`;
  } else {
    storagePath = `issues/${issueId}/${imageType}/${fileId}`;
  }

  await deps.saveToStorage({
    bucket,
    storagePath,
    buffer,
    contentType: detectedMime,
    metadata: {
      uploadedBy: session.uid,
      uploadedAt,
      imageType,
      issueId: issueId || "",
      ...(draftId ? { draftId } : {}),
    },
  });

  if (imageType === "draft" && draftId && expiresAt && deps.saveDraftRecord) {
    await deps.saveDraftRecord({
      draftId,
      ownerUid: session.uid,
      storagePath,
      contentType: detectedMime,
      fileSize: buffer.byteLength,
      createdAt: uploadedAt,
      expiresAt,
      status: "pending",
    });
  }

  const mediaMeta: MediaMetadata = {
    storagePath,
    contentType: detectedMime,
    fileSize: buffer.byteLength,
    uploadedBy: session.uid,
    uploadedAt,
    imageType,
  };

  return NextResponse.json({
    success: true,
    url: buildMediaFileUrl(storagePath),
    ...(draftId ? { draftId, expiresAt } : {}),
    ...mediaMeta,
  });
}

export async function handleMediaFileRequest(
  request: NextRequest,
  deps: MediaFileDeps
): Promise<NextResponse> {
  const authCheck = await deps.requireApiRole(request, [
    "resident",
    "worker",
    "coordinator",
  ]);
  if (authCheck.errorResponse) {
    return authCheck.errorResponse;
  }

  const { session } = authCheck;
  const storagePath = request.nextUrl.searchParams.get("path")?.trim() || "";

  if (!storagePath || storagePath.includes("..")) {
    return NextResponse.json(
      { success: false, error: "Invalid storage path." },
      { status: 400 }
    );
  }

  const bucket =
    deps.configuredBucket ??
    process.env.FIREBASE_STORAGE_BUCKET ??
    process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ??
    "";
  if (!bucket) {
    return NextResponse.json(
      { success: false, error: "Storage is not configured." },
      { status: 503 }
    );
  }

  const issueMatch = storagePath.match(VALID_ISSUE_PATH_REGEX);
  const draftMatch = storagePath.match(VALID_DRAFT_PATH_REGEX);
  const profileMatch = storagePath.match(VALID_PROFILE_PATH_REGEX);

  if (profileMatch) {
    const ownerUid = profileMatch[1];
    if (session.uid !== ownerUid && session.role !== "coordinator") {
      return NextResponse.json(
        { success: false, error: "Forbidden: cannot access another user's profile image." },
        { status: 403 }
      );
    }
  } else if (draftMatch) {
    const ownerUid = draftMatch[1];
    const draftId = draftMatch[2];
    if (session.uid !== ownerUid) {
      return NextResponse.json(
        { success: false, error: "Forbidden: draft belongs to another user." },
        { status: 403 }
      );
    }
    const draft = await deps.getDraftById(draftId);
    if (!draft || draft.storagePath !== storagePath) {
      return NextResponse.json(
        { success: false, error: "Draft image not found." },
        { status: 404 }
      );
    }
    const nowMs = (deps.now ? deps.now() : new Date()).getTime();
    if (Date.parse(draft.expiresAt) <= nowMs) {
      return NextResponse.json(
        { success: false, error: "Draft image has expired." },
        { status: 410 }
      );
    }
  } else if (issueMatch) {
    const issueId = issueMatch[1];
    const imageType = issueMatch[2] as "before" | "after";
    const issue = await deps.getIssueById(issueId);
    if (!issue) {
      return NextResponse.json(
        { success: false, error: "Issue not found." },
        { status: 404 }
      );
    }

    const expectedUrl = buildMediaFileUrl(storagePath);
    const matchesStored =
      imageType === "before"
        ? issue.beforePhotoMeta?.storagePath === storagePath ||
          issue.beforePhotoUrl === expectedUrl
        : issue.afterPhotoMeta?.storagePath === storagePath ||
          issue.afterPhotoUrl === expectedUrl;

    if (!matchesStored) {
      return NextResponse.json(
        { success: false, error: "Forbidden: image does not belong to this issue." },
        { status: 403 }
      );
    }

    if (session.role === "resident") {
      const isReporter =
        issue.reportedById === session.uid ||
        issue.reportedByUid === session.uid;
      if (!isReporter) {
        return NextResponse.json(
          { success: false, error: "Forbidden: you do not have access to this issue's images." },
          { status: 403 }
        );
      }
    } else if (session.role === "worker") {
      if (issue.assignedToId !== session.uid) {
        return NextResponse.json(
          { success: false, error: "Forbidden: you are not assigned to this issue." },
          { status: 403 }
        );
      }
    } else if (session.role === "coordinator") {
      const userAuthz = await deps.getUserAuthzById(session.uid);
      if (
        !isCoordinatorAuthorizedForWard(
          {
            role: session.role,
            ward: session.ward,
            authorizedWards: userAuthz?.authorizedWards,
          },
          String(issue.ward || "")
        )
      ) {
        return NextResponse.json(
          { success: false, error: "Forbidden: coordinator is not authorized for this ward." },
          { status: 403 }
        );
      }
    }
  } else {
    return NextResponse.json(
      { success: false, error: "Invalid storage path." },
      { status: 400 }
    );
  }

  const fileData = await deps.readFromStorage(bucket, storagePath);
  if (!fileData) {
    return NextResponse.json(
      { success: false, error: "Image not found." },
      { status: 404 }
    );
  }

  return new NextResponse(new Uint8Array(fileData.buffer), {
    status: 200,
    headers: {
      "Content-Type": fileData.contentType || "image/jpeg",
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function handleAttachDraftRequest(
  request: NextRequest,
  deps: AttachDraftDeps
): Promise<NextResponse> {
  if (!deps.verifySameOrigin(request)) {
    return NextResponse.json(
      { success: false, error: "Cross-origin request rejected." },
      { status: 403 }
    );
  }

  const authCheck = await deps.requireApiRole(request, [
    "resident",
    "worker",
    "coordinator",
  ]);
  if (authCheck.errorResponse) {
    return authCheck.errorResponse;
  }

  const { session } = authCheck;
  const bucket =
    deps.configuredBucket ??
    process.env.FIREBASE_STORAGE_BUCKET ??
    process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ??
    "";

  if (!bucket) {
    return NextResponse.json(
      { success: false, error: "Storage is not configured." },
      { status: 503 }
    );
  }

  let body: { draftId?: unknown; issueId?: unknown };
  try {
    body = (await request.json()) as { draftId?: unknown; issueId?: unknown };
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid JSON body." },
      { status: 400 }
    );
  }

  const draftId = typeof body.draftId === "string" ? body.draftId.trim() : "";
  const issueId = typeof body.issueId === "string" ? body.issueId.trim() : "";

  if (!draftId || !ISSUE_ID_REGEX.test(draftId)) {
    return NextResponse.json(
      { success: false, error: "Valid draftId is required." },
      { status: 400 }
    );
  }

  if (!issueId || !ISSUE_ID_REGEX.test(issueId)) {
    return NextResponse.json(
      { success: false, error: "Valid issueId is required." },
      { status: 400 }
    );
  }

  const draft = await deps.getDraftById(draftId);
  if (!draft) {
    return NextResponse.json(
      { success: false, error: "Draft image not found." },
      { status: 404 }
    );
  }

  if (draft.ownerUid !== session.uid) {
    return NextResponse.json(
      { success: false, error: "Forbidden: draft belongs to another user." },
      { status: 403 }
    );
  }

  const fileName = draft.storagePath.split("/").pop() || `${draftId}.jpg`;
  const targetPath = `issues/${issueId}/before/${fileName}`;

  if (draft.status === "attached") {
    if (draft.attachedIssueId === issueId) {
      return NextResponse.json({
        success: true,
        alreadyAttached: true,
        url: buildMediaFileUrl(targetPath),
        storagePath: targetPath,
        attachedAt: draft.attachedAt,
      });
    }
    return NextResponse.json(
      {
        success: false,
        error: "Draft is already attached to another issue.",
      },
      { status: 409 }
    );
  }

  const nowDate = deps.now ? deps.now() : new Date();
  if (Date.parse(draft.expiresAt) <= nowDate.getTime()) {
    return NextResponse.json(
      { success: false, error: "Draft image has expired." },
      { status: 410 }
    );
  }

  const issue = await deps.getIssueById(issueId);
  if (!issue) {
    return NextResponse.json(
      { success: false, error: "Issue not found." },
      { status: 404 }
    );
  }

  const isReporter =
    issue.reportedById === session.uid || issue.reportedByUid === session.uid;
  if (!isReporter) {
    return NextResponse.json(
      {
        success: false,
        error: "Forbidden: you can only attach drafts to your own issue.",
      },
      { status: 403 }
    );
  }

  const attachedAt = nowDate.toISOString();
  await deps.promoteDraftToIssue({
    bucket,
    draft,
    issueId,
    targetPath,
    attachedAt,
  });

  return NextResponse.json({
    success: true,
    url: buildMediaFileUrl(targetPath),
    storagePath: targetPath,
    attachedAt,
  });
}
