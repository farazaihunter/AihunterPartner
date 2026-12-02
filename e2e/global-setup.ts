import { execSync } from "node:child_process";

/** Fresh schema + the 4 groups before every e2e run. */
export default async function globalSetup() {
  if (process.env.E2E_SKIP_RESET === "1") return;
  const DATABASE_URL = process.env.E2E_DATABASE_URL ?? "postgresql://app:app@localhost:5432/aihunter_e2e";
  const env = { ...process.env, DATABASE_URL };
  execSync("npx prisma migrate reset --force --skip-generate --skip-seed", { stdio: "inherit", env });
  execSync("npx prisma db seed", { stdio: "inherit", env });
}
