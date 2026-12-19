/**
 * Safe cleanup script for expired draft uploads in `mediaDrafts` and Storage.
 *
 * Usage:
 *   node scripts/cleanup-expired-drafts.mjs --dry-run   (default)
 *   node scripts/cleanup-expired-drafts.mjs --apply
 */
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";

const applyChanges = process.argv.includes("--apply");

function getCredential() {
  const jsonEnv = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (jsonEnv) return cert(JSON.parse(jsonEnv));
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
  console.error("FIREBASE_STORAGE_BUCKET is not configured. Aborting.");
  process.exit(1);
}

if (getApps().length === 0) {
  initializeApp({ credential: getCredential(), storageBucket: bucketName });
}

const db = getFirestore();
const bucket = getStorage().bucket(bucketName);

async function run() {
  const nowIso = new Date().toISOString();
  const snap = await db
    .collection("mediaDrafts")
    .where("status", "==", "pending")
    .where("expiresAt", "<=", nowIso)
    .get();

  let deleted = 0;
  let failed = 0;

  for (const docSnap of snap.docs) {
    const draft = docSnap.data();
    if (!applyChanges) {
      deleted++;
      continue;
    }
    try {
      if (draft.storagePath) {
        await bucket.file(draft.storagePath).delete({ ignoreNotFound: true });
      }
      await docSnap.ref.delete();
      deleted++;
    } catch {
      failed++;
    }
  }

  console.log(
    JSON.stringify(
      {
        mode: applyChanges ? "apply" : "dry-run",
        expiredFound: snap.size,
        deleted,
        failed,
      },
      null,
      2
    )
  );
}

run().catch((err) => {
  console.error("Draft cleanup failed:", err);
  process.exit(1);
});
