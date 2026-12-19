/**
 * Safe, idempotent Firestore migration script to preserve existing upvote totals
 * as `legacyUpvotes` while tracking individually verified votes in `verifiedUpvotes`.
 * Never fabricates voter identities.
 *
 * Usage:
 *   node scripts/backfill-issue-upvotes.mjs --dry-run   (default)
 *   node scripts/backfill-issue-upvotes.mjs --apply
 */
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

const applyChanges = process.argv.includes("--apply");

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
    throw new Error(
      "Missing Firebase Admin credentials. Set FIREBASE_SERVICE_ACCOUNT_KEY or FIREBASE_PROJECT_ID/FIREBASE_CLIENT_EMAIL/FIREBASE_PRIVATE_KEY."
    );
  }
  return cert({ projectId, clientEmail, privateKey });
}

if (getApps().length === 0) {
  initializeApp({ credential: getCredential() });
}

const db = getFirestore();

async function run() {
  const issuesSnap = await db.collection("issues").get();
  let updatedCount = 0;
  let skippedCount = 0;

  for (const issueDoc of issuesSnap.docs) {
    const issue = issueDoc.data();
    const upvotesSnap = await issueDoc.ref.collection("upvotes").get();
    const verifiedUpvotes = upvotesSnap.size;
    const totalUpvotes = typeof issue.upvotes === "number" ? issue.upvotes : 0;
    const legacyUpvotes = Math.max(0, totalUpvotes - verifiedUpvotes);

    if (
      issue.verifiedUpvotes === verifiedUpvotes &&
      issue.legacyUpvotes === legacyUpvotes &&
      issue.upvotes === legacyUpvotes + verifiedUpvotes
    ) {
      skippedCount++;
      continue;
    }

    updatedCount++;
    if (applyChanges) {
      await issueDoc.ref.update({
        verifiedUpvotes,
        legacyUpvotes,
        upvotes: legacyUpvotes + verifiedUpvotes,
      });
    }
  }

  console.log(
    JSON.stringify(
      {
        mode: applyChanges ? "apply" : "dry-run",
        totalIssues: issuesSnap.size,
        updatedCount,
        skippedCount,
      },
      null,
      2
    )
  );
}

run().catch((err) => {
  console.error("Upvote migration failed:", err);
  process.exit(1);
});
