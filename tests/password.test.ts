import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "../lib/password";

describe("password hashing", () => {
  it("creates an asynchronously verifiable password hash", async () => {
    const storedHash = await hashPassword("correct horse battery staple");

    await expect(
      verifyPassword("correct horse battery staple", storedHash),
    ).resolves.toBe(true);
    await expect(verifyPassword("incorrect password", storedHash)).resolves.toBe(
      false,
    );
  });

  it.each(["", "sha256$invalid$hash", "scrypt$invalid$hash"])(
    "rejects malformed stored hashes",
    async (storedHash) => {
      await expect(verifyPassword("any password", storedHash)).resolves.toBe(
        false,
      );
    },
  );
});
