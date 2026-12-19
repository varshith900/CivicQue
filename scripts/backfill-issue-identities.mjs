/**
 * Safe, idempotent Firestore migration script to backfill standardized identity
 * fields (`reportedById`, `reportedByName`, `assignedToId`, `assignedToName`)
 * on existing `issues` documents.
 *
 * Usage:
 *   node scripts/backfill-issue-identities.mjs --dry-run   (default)
 *   node scripts/backfill-issue-identities.mjs --apply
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
  const usersSnap = await db.collection("users").get();
  const usersByUid = new Map();
  const nameToUids = new Map();

  for (const docSnap of usersSnap.docs) {
    const data = docSnap.data();
    const uid = docSnap.id;
    const fullName =
      typeof data.fullName === "string" ? data.fullName.trim() : "";
    usersByUid.set(uid, { uid, fullName, role: data.role });

    if (fullName) {
      const key = fullName.toLowerCase();
      const list = nameToUids.get(key) ?? [];
      list.push(uid);
      nameToUids.set(key, list);
    }
  }

  // Only map by name when a name uniquely identifies a single user
  const uniqueUidByName = new Map();
  for (const [nameKey, uids] of nameToUids.entries()) {
    if (uids.length === 1) {
      uniqueUidByName.set(nameKey, uids[0]);
    }
  }

  const issuesSnap = await db.collection("issues").get();
  let mappedCount = 0;
  let unmappedCount = 0;
  let skippedCount = 0;

  for (const issueDoc of issuesSnap.docs) {
    const issue = issueDoc.data();
    const patch = {};
    let hasUnmappedLegacy = false;

    // 1. Reporter identity
    const existingReporterUid =
      (typeof issue.reportedById === "string" && issue.reportedById) ||
      (typeof issue.reportedByUid === "string" && issue.reportedByUid) ||
      "";

    if (existingReporterUid && usersByUid.has(existingReporterUid)) {
      const user = usersByUid.get(existingReporterUid);
      if (issue.reportedById !== existingReporterUid) {
        patch.reportedById = existingReporterUid;
      }
      if (!issue.reportedByName && (user.fullName || issue.reportedBy)) {
        patch.reportedByName = user.fullName || issue.reportedBy;
      }
    } else if (typeof issue.reportedBy === "string" && issue.reportedBy.trim()) {
      const matchedUid = uniqueUidByName.get(
        issue.reportedBy.trim().toLowerCase()
      );
      if (matchedUid) {
        patch.reportedById = matchedUid;
        patch.reportedByName = usersByUid.get(matchedUid).fullName;
      } else {
        hasUnmappedLegacy = true;
      }
    } else {
      hasUnmappedLegacy = true;
    }

    // 2. Assigned worker identity (if issue has an assignee)
    if (typeof issue.assignedToId === "string" && issue.assignedToId) {
      if (usersByUid.has(issue.assignedToId)) {
        const worker = usersByUid.get(issue.assignedToId);
        if (!issue.assignedToName && (worker.fullName || issue.assignedTo)) {
          patch.assignedToName = worker.fullName || issue.assignedTo;
        }
      } else {
        hasUnmappedLegacy = true;
      }
    } else if (typeof issue.assignedTo === "string" && issue.assignedTo.trim()) {
      const matchedWorkerUid = uniqueUidByName.get(
        issue.assignedTo.trim().toLowerCase()
      );
      if (matchedWorkerUid) {
        patch.assignedToId = matchedWorkerUid;
        patch.assignedToName = usersByUid.get(matchedWorkerUid).fullName;
      } else {
        hasUnmappedLegacy = true;
      }
    }

    patch.identityMigrationStatus = hasUnmappedLegacy
      ? "unmapped_legacy"
      : "mapped";

    const keysToUpdate = Object.keys(patch).filter(
      (k) => issue[k] !== patch[k]
    );
    if (keysToUpdate.length === 0) {
      skippedCount++;
      continue;
    }

    if (hasUnmappedLegacy) {
      unmappedCount++;
    } else {
      mappedCount++;
    }

    if (applyChanges) {
      await issueDoc.ref.update(patch);
    }
  }

  console.log(
    JSON.stringify(
      {
        mode: applyChanges ? "apply" : "dry-run",
        totalIssues: issuesSnap.size,
        mappedCount,
        unmappedCount,
        skippedCount,
      },
      null,
      2
    )
  );
}

run().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
