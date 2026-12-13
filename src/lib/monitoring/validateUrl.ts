
import "server-only";
import { lookup } from "node:dns/promises";
import ipaddr from "ipaddr.js";
import { DNS_LOOKUP_TIMEOUT_MS, MAX_URL_LENGTH } from "@/lib/constants";

/**
 * Validates that a target HTTP(S) URL is well-formed and resolves exclusively
 * to public unicast IP addresses to mitigate SSRF attacks.
 */
export interface ValidatedTarget {
  valid: boolean;
  message: string;
  resolvedIp?: string;
  family?: 4 | 6;
  normalizedUrl?: string;
}

function isPublicUnicastIp(
  rawIp: string
): { safe: boolean; family?: 4 | 6 } {
  try {
    let parsed = ipaddr.parse(rawIp);

    // Normalize IPv4-mapped IPv6 addresses before unicast range verification
    if (
      parsed.kind() === "ipv6" &&
      (parsed as ipaddr.IPv6).isIPv4MappedAddress()
    ) {
      parsed = (parsed as ipaddr.IPv6).toIPv4Address();
    }
    if (parsed.range() !== "unicast") {
      return { safe: false };
    }

    return {
      safe: true,
      family: parsed.kind() === "ipv4" ? 4 : 6,
    };
  } catch {
    return { safe: false };
  }
}

async function lookupWithTimeout(hostname: string) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      lookup(hostname, { all: true }),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error("DNS_TIMEOUT"));
        }, DNS_LOOKUP_TIMEOUT_MS);
      }),
    ]);
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
}

export async function validateMonitorTarget(
  input: string
): Promise<ValidatedTarget> {
  try {
    const trimmed = input.trim();

    if (!trimmed || trimmed.length > MAX_URL_LENGTH) {
      return {
        valid: false,
        message: "Invalid or overly long URL",
      };
    }

    const url = new URL(trimmed);

    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return {
        valid: false,
        message: "Only HTTP and HTTPS URLs are allowed",
      };
    }

    // Block embedded credentials
    if (url.username || url.password) {
      return {
        valid: false,
        message: "Credentials in URL are not allowed",
      };
    }

    // Normalize hostname
    const hostname = url.hostname
      .toLowerCase()
      .replace(/^\[|\]$/g, "")
      .replace(/\.+$/, "");

    if (!hostname) {
      return {
        valid: false,
        message: "Invalid hostname",
      };
    }

    // Block local and internal hostnames
    if (
      hostname === "localhost" ||
      hostname.endsWith(".localhost") ||
      hostname.endsWith(".local") ||
      hostname.endsWith(".internal") ||
      hostname === "metadata.google.internal"
    ) {
      return {
        valid: false,
        message: "Local and internal hostnames are not allowed",
      };
    }

    const addresses = ipaddr.isValid(hostname)
      ? [hostname]
      : (
          await lookupWithTimeout(hostname)
        ).map((record) => record.address);

    if (addresses.length === 0) {
      return {
        valid: false,
        message: "Hostname could not be resolved",
      };
    }

    let chosenIp: string | undefined;
    let chosenFamily: 4 | 6 | undefined;

    // Validate every resolved IP
    for (const address of addresses) {
      const check = isPublicUnicastIp(address);

      if (!check.safe) {
        return {
          valid: false,
          message: "Private or reserved IP addresses are not allowed",
        };
      }

      if (!chosenIp) {
        chosenIp = address;
        chosenFamily = check.family;
      }
    }

    return {
      valid: true,
      message: "Monitor target is valid",
      resolvedIp: chosenIp,
      family: chosenFamily,
      normalizedUrl: url.toString(),
    };
  } catch (error) {
    if (error instanceof Error && error.message === "DNS_TIMEOUT") {
      return {
        valid: false,
        message: "DNS resolution timed out",
      };
    }

    return {
      valid: false,
      message: "Invalid URL or hostname",
    };
  }
}
