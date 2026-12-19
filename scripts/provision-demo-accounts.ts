/**
 * One-time Firebase Admin SDK script to provision Coordinator and Field Worker demo accounts.
 *
 * Required environment variables in `.env.local`:
 *   DEMO_COORDINATOR_EMAIL=coordinator@civicque.demo
 *   DEMO_COORDINATOR_PASSWORD=<your-secure-password>
 *   DEMO_WORKER_EMAIL=worker@civicque.demo
 *   DEMO_WORKER_PASSWORD=<your-secure-password>
 *
 * Usage:
 *   npx tsx --env-file=.env.local scripts/provision-demo-accounts.ts
 */

import { getAdminAuth, getAdminDb } from "../src/lib/firebase/admin";

interface DemoAccountSpec {
  role: "coordinator" | "worker";
  email: string;
  password: string;
  fullName: string;
  phone: string;
  ward: string;
  address: string;
}

function getRequiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

async function ensureEmailDoesNotExist(
  auth: ReturnType<typeof getAdminAuth>,
  email: string
): Promise<void> {
  try {
    const existing = await auth.getUserByEmail(email);
    throw new Error(
      `Account already exists for ${email} (uid: ${existing.uid}). Aborting without modifying any accounts.`
    );
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    if (code === "auth/user-not-found") {
      return;
    }
    throw err;
  }
}

async function main() {
  const accounts: DemoAccountSpec[] = [
    {
      role: "coordinator",
      email: getRequiredEnv("DEMO_COORDINATOR_EMAIL"),
      password: getRequiredEnv("DEMO_COORDINATOR_PASSWORD"),
      fullName: "Vikram Rao",
      phone: "+91 98490 22222",
      ward: "Ward 12 - Green Park",
      address: "Ward 12 Municipal Office, Green Park",
    },
    {
      role: "worker",
      email: getRequiredEnv("DEMO_WORKER_EMAIL"),
      password: getRequiredEnv("DEMO_WORKER_PASSWORD"),
      fullName: "Ramesh Kumar",
      phone: "+91 98490 33333",
      ward: "Ward 12 - Green Park",
      address: "Ward 12 Field Operations Depot, Green Park",
    },
  ];

  const auth = getAdminAuth();
  const db = getAdminDb();

  // Pre-flight check: abort safely if either email already exists
  for (const account of accounts) {
    await ensureEmailDoesNotExist(auth, account.email);
  }

  const created: Array<{ role: string; email: string; uid: string }> = [];

  for (const account of accounts) {
    const userRecord = await auth.createUser({
      email: account.email,
      password: account.password,
      displayName: account.fullName,
      emailVerified: true,
    });

    const now = new Date().toISOString();
    try {
      await db.collection("users").doc(userRecord.uid).set({
        uid: userRecord.uid,
        email: account.email,
        fullName: account.fullName,
        phone: account.phone,
        role: account.role,
        ward: account.ward,
        address: account.address,
        createdAt: now,
        updatedAt: now,
      });
    } catch (firestoreErr: unknown) {
      const firestoreMsg =
        firestoreErr instanceof Error
          ? firestoreErr.message
          : String(firestoreErr);
      try {
        await auth.deleteUser(userRecord.uid);
        throw new Error(
          `Firestore profile creation failed for ${account.email} (${firestoreMsg}). Rolled back Auth user ${userRecord.uid}.`
        );
      } catch (rollbackErr: unknown) {
        if (
          rollbackErr instanceof Error &&
          rollbackErr.message.startsWith("Firestore profile creation failed")
        ) {
          throw rollbackErr;
        }
        const rollbackMsg =
          rollbackErr instanceof Error
            ? rollbackErr.message
            : String(rollbackErr);
        throw new Error(
          `Firestore profile creation failed for ${account.email} (${firestoreMsg}), AND Auth rollback failed for uid ${userRecord.uid} (${rollbackMsg}).`
        );
      }
    }

    created.push({
      role: account.role,
      email: account.email,
      uid: userRecord.uid,
    });
  }

  console.log("Successfully provisioned demo accounts:");
  for (const item of created) {
    console.log(`- ${item.role}: ${item.email} (uid: ${item.uid})`);
  }
}

main().catch((err: unknown) => {
  const message = err instanceof Error ? err.message : String(err);
  console.error("Provisioning failed:", message);
  process.exit(1);
});
