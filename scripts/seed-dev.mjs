/**
 * Development-only seed script for CivicQue.
 * Creates sample wards, resident, coordinator, and worker accounts using
 * the Supabase Admin API (service role key).
 *
 * Usage:
 *   node --env-file=.env.local scripts/seed-dev.mjs
 */

import { createClient } from "@supabase/supabase-js";

if (process.env.NODE_ENV === "production") {
  console.error("Refusing to run dev seed script in production.");
  process.exit(1);
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  console.error(
    "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local"
  );
  process.exit(1);
}

const supabase = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const WARDS = [
  { name: "Secunderabad", zone: "North Zone", city: "Hyderabad" },
  { name: "Medchal / Kandlakoya", zone: "Medchal-Malkajgiri Zone", city: "Hyderabad" },
  { name: "Gachibowli", zone: "West Zone", city: "Hyderabad" },
];

const DEMO_USERS = [
  {
    email: "resident@civicque.demo",
    password: "DemoUser123!",
    full_name: "Ananya Reddy",
    phone: "+91 98490 11111",
    role: "resident",
    wardName: "Secunderabad",
  },
  {
    email: "coordinator@civicque.demo",
    password: "DemoUser123!",
    full_name: "Vikram Rao",
    phone: "+91 98490 22222",
    role: "coordinator",
    wardName: "Secunderabad",
  },
  {
    email: "worker@civicque.demo",
    password: "DemoUser123!",
    full_name: "Ramesh Kumar",
    phone: "+91 98490 33333",
    role: "worker",
    wardName: "Secunderabad",
  },
];

async function main() {
  console.log("Seeding wards...");
  for (const ward of WARDS) {
    const { error } = await supabase
      .from("wards")
      .upsert(ward, { onConflict: "name" });
    if (error) throw error;
  }

  const { data: wardRows } = await supabase.from("wards").select("id, name");
  const wardMap = new Map((wardRows || []).map((w) => [w.name, w.id]));

  console.log("Seeding demo users...");
  for (const u of DEMO_USERS) {
    const { data: existing } = await supabase
      .from("profiles")
      .select("id")
      .eq("email", u.email)
      .maybeSingle();

    let userId = existing?.id;

    if (!userId) {
      const { data: created, error: createErr } =
        await supabase.auth.admin.createUser({
          email: u.email,
          password: u.password,
          email_confirm: true,
          user_metadata: {
            full_name: u.full_name,
            phone: u.phone,
          },
        });
      if (createErr) throw createErr;
      userId = created.user.id;
    }

    const wardId = wardMap.get(u.wardName) ?? null;
    const { error: updateErr } = await supabase
      .from("profiles")
      .update({
        full_name: u.full_name,
        phone: u.phone,
        role: u.role,
        ward_id: wardId,
      })
      .eq("id", userId);

    if (updateErr) throw updateErr;
    console.log(`  ✓ ${u.role}: ${u.email}`);
  }

  console.log("Done!");
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
