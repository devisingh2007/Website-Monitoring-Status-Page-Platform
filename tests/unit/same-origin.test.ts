import { describe, expect, it } from "vitest";
import { enforceSameOrigin } from "@/lib/security/same-origin";

describe("enforceSameOrigin CSRF defense", () => {
  it("allows same-origin POST with application/json Content-Type", () => {
    const req = new Request("http://localhost:3000/api/monitors", {
      method: "POST",
      headers: {
        origin: "http://localhost:3000",
        "content-type": "application/json",
      },
    });

    expect(enforceSameOrigin(req)).toBeNull();
  });

  it("rejects mismatched Origin header with 403", async () => {
    const req = new Request("http://localhost:3000/api/monitors", {
      method: "POST",
      headers: {
        origin: "https://evil.example.com",
        "content-type": "application/json",
      },
    });

    const res = enforceSameOrigin(req);
    expect(res?.status).toBe(403);
    const body = await res?.json();
    expect(body).toMatchObject({ success: false });
  });

  it("rejects non-JSON Content-Type when requireJsonContentType defaults to true", () => {
    const req = new Request("http://localhost:3000/api/monitors", {
      method: "POST",
      headers: {
        origin: "http://localhost:3000",
        "content-type": "text/plain",
      },
    });

    expect(enforceSameOrigin(req)?.status).toBe(403);
    expect(
      enforceSameOrigin(req, { requireJsonContentType: false }),
    ).toBeNull();
  });

  it("validates Sec-Fetch-Site and Referer fallbacks when Origin is omitted", () => {
    const sameOriginFetch = new Request(
      "http://localhost:3000/api/auth/logout",
      {
        method: "POST",
        headers: {
          "sec-fetch-site": "same-origin",
        },
      },
    );
    expect(
      enforceSameOrigin(sameOriginFetch, { requireJsonContentType: false }),
    ).toBeNull();

    const crossSiteFetch = new Request(
      "http://localhost:3000/api/auth/logout",
      {
        method: "POST",
        headers: {
          "sec-fetch-site": "cross-site",
        },
      },
    );
    expect(
      enforceSameOrigin(crossSiteFetch, { requireJsonContentType: false })
        ?.status,
    ).toBe(403);

    const refererReq = new Request("http://localhost:3000/api/auth/logout", {
      method: "POST",
      headers: {
        referer: "http://localhost:3000/dashboard",
      },
    });
    expect(
      enforceSameOrigin(refererReq, { requireJsonContentType: false }),
    ).toBeNull();

    const nakedReq = new Request("http://localhost:3000/api/auth/logout", {
      method: "POST",
    });
    expect(
      enforceSameOrigin(nakedReq, { requireJsonContentType: false })?.status,
    ).toBe(403);
  });
});
