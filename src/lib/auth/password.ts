import "server-only";
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const HASH_PREFIX = "scrypt";
const SALT_BYTES = 16;
const KEY_LENGTH = 64;
const SCRYPT_OPTIONS = { N: 16384, r: 8, p: 1 } as const;
const HEX_SALT_REGEX = /^[0-9a-f]{32}$/i;
const HEX_HASH_REGEX = /^[0-9a-f]{128}$/i;

function deriveKey(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, KEY_LENGTH, SCRYPT_OPTIONS, (error, derivedKey) => {
      if (error) {
        reject(error);
        return;
      }
      resolve(derivedKey);
    });
  });
}

export async function hashPassword(password: string): Promise<string> {
  if (!password) {
    throw new Error("Password cannot be empty");
  }

  const salt = randomBytes(SALT_BYTES).toString("hex");
  const derivedKey = await deriveKey(password, salt);

  return `${HASH_PREFIX}$${salt}$${derivedKey.toString("hex")}`;
}

export async function verifyPassword(
  password: string,
  storedHash: string,
): Promise<boolean> {
  if (!password || !storedHash) {
    return false;
  }

  const parts = storedHash.split("$");
  if (parts.length !== 3) {
    return false;
  }

  const [prefix, salt, hashHex] = parts;
  if (
    prefix !== HASH_PREFIX ||
    !HEX_SALT_REGEX.test(salt) ||
    !HEX_HASH_REGEX.test(hashHex)
  ) {
    return false;
  }

  const expectedBuffer = Buffer.from(hashHex, "hex");
  if (expectedBuffer.length !== KEY_LENGTH) {
    return false;
  }

  try {
    const derivedKey = await deriveKey(password, salt);
    if (derivedKey.length !== expectedBuffer.length) {
      return false;
    }

    return timingSafeEqual(expectedBuffer, derivedKey);
  } catch {
    return false;
  }
}
