import { describe, expect, it } from "vitest";
import { isLocalDatabaseUrl, isTestAuthEnabled } from "@/lib/test-auth";

const LOCAL = "postgresql://app:app@localhost:5432/aihunter";

describe("fake X sign-in guard", () => {
  it("is off by default", () => {
    expect(isTestAuthEnabled({ NODE_ENV: "development", DATABASE_URL: LOCAL })).toBe(false);
  });
  it("is off in production without the explicit flag", () => {
    expect(isTestAuthEnabled({ NODE_ENV: "production", DATABASE_URL: LOCAL })).toBe(false);
  });
  it("is on for NODE_ENV=test against a local database", () => {
    expect(isTestAuthEnabled({ NODE_ENV: "test", DATABASE_URL: LOCAL })).toBe(true);
  });
  it("is on for E2E_TEST_AUTH=1 against a local database (production build in e2e)", () => {
    expect(isTestAuthEnabled({ NODE_ENV: "production", E2E_TEST_AUTH: "1", DATABASE_URL: LOCAL })).toBe(true);
  });
  it("can never run on Vercel, even when the flag is set", () => {
    expect(isTestAuthEnabled({ NODE_ENV: "production", E2E_TEST_AUTH: "1", DATABASE_URL: LOCAL, VERCEL: "1" })).toBe(false);
    expect(isTestAuthEnabled({ NODE_ENV: "test", DATABASE_URL: LOCAL, VERCEL_ENV: "preview" })).toBe(false);
  });
  it("can never run with APP_ENV=production", () => {
    expect(isTestAuthEnabled({ E2E_TEST_AUTH: "1", DATABASE_URL: LOCAL, APP_ENV: "production" })).toBe(false);
  });
  it("can never run against a remote (hosted) database", () => {
    expect(isTestAuthEnabled({ E2E_TEST_AUTH: "1", DATABASE_URL: "postgresql://u:p@ep-cool-name.eu-central-1.aws.neon.tech/db" })).toBe(false);
    expect(isTestAuthEnabled({ E2E_TEST_AUTH: "1" })).toBe(false);
  });
  it("only treats loopback hosts as local", () => {
    expect(isLocalDatabaseUrl("postgresql://a:b@127.0.0.1:5432/x")).toBe(true);
    expect(isLocalDatabaseUrl("postgresql://a:b@localhost.evil.com/x")).toBe(false);
    expect(isLocalDatabaseUrl("not a url")).toBe(false);
  });
  it("only accepts the literal flag value 1", () => {
    expect(isTestAuthEnabled({ E2E_TEST_AUTH: "true", DATABASE_URL: LOCAL })).toBe(false);
  });
});
