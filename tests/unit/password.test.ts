import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/auth/password";

describe("password hashing", () => {
  it("hashes passwords with scrypt and verifies matching password", async () => {
    const hash = await hashPassword("Sup3rS3cret!Pass");
    expect(hash.startsWith("scrypt$")).toBe(true);
    expect(hash.split("$")).toHaveLength(3);

    expect(await verifyPassword("Sup3rS3cret!Pass", hash)).toBe(true);
    expect(await verifyPassword("WrongPassword!1", hash)).toBe(false);
  });

  it("throws on empty password and rejects malformed stored hashes", async () => {
    await expect(hashPassword("")).rejects.toThrow("Password cannot be empty");

    expect(await verifyPassword("", "scrypt$abc$def")).toBe(false);
    expect(await verifyPassword("pass", "")).toBe(false);
    expect(await verifyPassword("pass", "bcrypt$abc$def")).toBe(false);
    expect(await verifyPassword("pass", "scrypt$short$short")).toBe(false);
  });
});
