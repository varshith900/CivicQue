/**
 * Resumable, idempotent migration script to move Base64 `data:image/...` photos
 * from Firestore `issues` documents into Firebase Storage.
 *
 * Usage:
 *   node scripts/migrate-base64-to-storage.mjs --dry-run   (default)
 *   node scripts/migrate-base64-to-storage.mjs --apply
 */
import crypto from "node:crypto";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";

const applyChanges = process.argv.includes("--apply");
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MIME_TO_EXT = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

function getCredential() {
  const jsonEnv = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (jsonEnv) {
    return cert(JSON.parse(jsonEnv));
  }
  const projectId =
    process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");
  if (!projectId || !clientEmail || !privateKey) {
    throw new Error("Missing Firebase Admin credentials.");
  }
  return cert({ projectId, clientEmail, privateKey });
}

const bucketName =
  process.env.FIREBASE_STORAGE_BUCKET ||
  process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ||
  "";

if (!bucketName) {
  console.error(
    "FIREBASE_STORAGE_BUCKET (or NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET) is not configured. Aborting."
  );
  process.exit(1);
}

if (getApps().length === 0) {
  initializeApp({ credential: getCredential(), storageBucket: bucketName });
}

const db = getFirestore();
const bucket = getStorage().bucket(bucketName);

function parseBase64DataUrl(dataUrl) {
  const match = dataUrl.match(
    /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/
  );
  if (!match) return null;
  const contentType = match[1].toLowerCase();
  const buffer = Buffer.from(match[2], "base64");
  if (buffer.byteLength === 0 || buffer.byteLength > MAX_IMAGE_BYTES) {
    return null;
  }
  return { contentType, buffer };
}

async function migrateField({ issueId, fieldUrl, imageType, uploadedBy }) {
  const parsed = parseBase64DataUrl(fieldUrl);
  if (!parsed) {
    return { status: "failed", reason: "invalid_or_oversized_base64" };
  }

  const ext = MIME_TO_EXT[parsed.contentType];
  const storagePath = `issues/${issueId}/${imageType}/${crypto.randomUUID()}.${ext}`;
  const uploadedAt = new Date().toISOString();

  if (!applyChanges) {
    return {
      status: "would_migrate",
      storagePath,
      fileSize: parsed.buffer.byteLength,
      contentType: parsed.contentType,
    };
  }

  const file = bucket.file(storagePath);
  await file.save(parsed.buffer, {
    resumable: false,
    contentType: parsed.contentType,
    metadata: {
      metadata: {
        uploadedBy: uploadedBy || "legacy_migration",
        uploadedAt,
        imageType,
        issueId,
      },
    },
  });

  // Verify uploaded file exists and matches byte size
  const [exists] = await file.exists();
  const [meta] = await file.getMetadata();
  if (!exists || Number(meta.size) !== parsed.buffer.byteLength) {
    return { status: "failed", reason: "verification_mismatch" };
  }

  return {
    status: "migrated",
    url: `/api/media/file?path=${encodeURIComponent(storagePath)}`,
    meta: {
      storagePath,
      contentType: parsed.contentType,
      fileSize: parsed.buffer.byteLength,
      uploadedBy: uploadedBy || "legacy_migration",
      uploadedAt,
      imageType,
    },
  };
}

async function run() {
  const issuesSnap = await db.collection("issues").get();
  const scanned = issuesSnap.size;
  let migrated = 0;
  let failed = 0;
  let skipped = 0;
  const failures = [];

  for (const docSnap of issuesSnap.docs) {
    const issue = docSnap.data();
    const patch = {};

    if (
      typeof issue.beforePhotoUrl === "string" &&
      issue.beforePhotoUrl.startsWith("data:image/")
    ) {
      const res = await migrateField({
        issueId: docSnap.id,
        fieldUrl: issue.beforePhotoUrl,
        imageType: "before",
        uploadedBy: issue.reportedById || issue.reportedByUid,
      });
      if (res.status === "migrated") {
        patch.legacyBeforePhotoUrl = issue.beforePhotoUrl;
        patch.beforePhotoUrl = res.url;
        patch.beforePhotoMeta = res.meta;
      } else if (res.status === "failed") {
        failed++;
        failures.push({ issueId: docSnap.id, field: "beforePhotoUrl", reason: res.reason });
      } else {
        migrated++;
      }
    }

    if (
      typeof issue.afterPhotoUrl === "string" &&
      issue.afterPhotoUrl.startsWith("data:image/")
    ) {
      const res = await migrateField({
        issueId: docSnap.id,
        fieldUrl: issue.afterPhotoUrl,
        imageType: "after",
        uploadedBy: issue.assignedToId,
      });
      if (res.status === "migrated") {
        patch.legacyAfterPhotoUrl = issue.afterPhotoUrl;
        patch.afterPhotoUrl = res.url;
        patch.afterPhotoMeta = res.meta;
      } else if (res.status === "failed") {
        failed++;
        failures.push({ issueId: docSnap.id, field: "beforePhotoUrl", reason: res.reason });
      } else {
        migrated++;
      }
    }

    if (Object.keys(patch).length > 0 && applyChanges) {
      await docSnap.ref.update(patch);
      migrated++;
    } else if (Object.keys(patch).length === 0) {
      skipped++;
    }
  }

  console.log(
    JSON.stringify(
      {
        mode: applyChanges ? "apply" : "dry-run",
        scanned,
        migrated,
        skipped,
        failed,
        failures,
      },
      null,
      2
    )
  );
}

run().catch((err) => {
  console.error("Base64 migration failed:", err);
  process.exit(1);
});
