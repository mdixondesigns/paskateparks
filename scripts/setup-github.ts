/**
 * One-time (and after any Supabase key rotation) GitHub setup for the content
 * pipeline. Run by the owner — uses your `gh` login; values go straight from
 * your env files to GitHub and are never printed.
 *
 *   pnpm setup:github
 *
 * - Repo secrets STAGING_* from .env.local (the agent's staging access, plus
 *   the publishable key the daily keepalive ping uses).
 * - Environment `content-production`: deploys only from main. No required
 *   reviewer (merging the PR is the approval). Its secrets PROD_* come from
 *   .env.production.local and are only readable by jobs in that environment.
 */

import { spawnSync } from "node:child_process";

import { config as loadDotenv } from "dotenv";

import { isProd, loadProjectEnv, type ProjectEnv } from "./content/apply";

const REPO = "mdixondesigns/paskateparks";
const ENVIRONMENT = "content-production";

function gh(args: string[], input?: string): string {
  const r = spawnSync("gh", args, { input, encoding: "utf8", shell: false });
  if (r.status !== 0) {
    throw new Error(`gh ${args.slice(0, 3).join(" ")} failed: ${r.stderr || r.error?.message}`);
  }
  return r.stdout.trim();
}

function setSecrets(prefix: string, env: ProjectEnv, extra: string[]) {
  const values: Record<string, string> = {
    [`${prefix}_DIRECT_URL`]: env.DIRECT_URL,
    [`${prefix}_SUPABASE_URL`]: env.NEXT_PUBLIC_SUPABASE_URL,
    [`${prefix}_SECRET_KEY`]: env.SUPABASE_SECRET_KEY,
  };
  for (const [name, value] of Object.entries(values)) {
    gh(["secret", "set", name, "--repo", REPO, ...extra], value);
    console.log(`  ✓ ${name}`);
  }
}

function main() {
  const staging = loadProjectEnv(".env.local");
  const prod = loadProjectEnv(".env.production.local");
  if (isProd(staging)) throw new Error(".env.local points at production — it must be staging.");
  if (!isProd(prod)) throw new Error(".env.production.local does not point at production.");

  console.log(`Environment "${ENVIRONMENT}" (main only):`);
  // No required reviewer on purpose (see docs/ai-workflow.md).
  gh(
    ["api", "-X", "PUT", `repos/${REPO}/environments/${ENVIRONMENT}`, "--input", "-"],
    JSON.stringify({
      deployment_branch_policy: { protected_branches: false, custom_branch_policies: true },
    }),
  );
  const policies = gh([
    "api",
    `repos/${REPO}/environments/${ENVIRONMENT}/deployment-branch-policies`,
    "--jq",
    "[.branch_policies[].name]",
  ]);
  if (!(JSON.parse(policies) as string[]).includes("main")) {
    gh([
      "api",
      "-X",
      "POST",
      `repos/${REPO}/environments/${ENVIRONMENT}/deployment-branch-policies`,
      "-f",
      "name=main",
      "-f",
      "type=branch",
    ]);
  }
  console.log("  ✓ created/updated");

  console.log("Repo secrets (staging, for the agent):");
  setSecrets("STAGING", staging, []);
  // For the daily keepalive ping (supabase-keepalive.yml), which keeps the
  // free-tier staging project from pausing.
  const stagingPublishable = loadDotenv({ path: ".env.local", processEnv: {}, quiet: true }).parsed
    ?.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!stagingPublishable)
    throw new Error(".env.local is missing NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  gh(["secret", "set", "STAGING_PUBLISHABLE_KEY", "--repo", REPO], stagingPublishable);
  console.log("  ✓ STAGING_PUBLISHABLE_KEY");

  console.log(`Environment secrets (production, ${ENVIRONMENT} only):`);
  setSecrets("PROD", prod, ["--env", ENVIRONMENT]);

  console.log("Done.");
}

try {
  main();
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
}
