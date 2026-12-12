
import "server-only";
import { lookup } from "node:dns/promises";
import ipaddr from "ipaddr.js";
/**
//! lookup use to find ip Address using DNS example 
//? const result = await lookup("google.com");
//? console.log(result);
* TODO output 
//! {
//!  address: "142.250.183.14",
//!  family: 4
//!}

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

    // Handle IPv4-mapped IPv6 addresses
    if (
      parsed.kind() === "ipv6" &&
      (parsed as ipaddr.IPv6).isIPv4MappedAddress()
    ) {
      parsed = (parsed as ipaddr.IPv6).toIPv4Address();
    }
  //! ipaddr.parse use to create a ip Object to apply all ipaddr.js methods on it
    //! range() to find which type of this ip address 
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

const DNS_LOOKUP_TIMEOUT_MS = 3000;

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

    if (!trimmed || trimmed.length > 2048) {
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

   //! ipaddr.isValid check ip address and return boolean value
 //! all:true because lookop return a object with ip address like 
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
