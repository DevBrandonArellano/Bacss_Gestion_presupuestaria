import { describe, expect, it } from "vitest";
import { buildContentSecurityPolicy, createNonce } from "@/lib/core/security/csp";

const directives = (csp: string) => new Map(csp.split("; ").map((d) => [d.split(" ")[0], d.split(" ").slice(1)]));

describe("buildContentSecurityPolicy", () => {
  it("producción: scripts solo propios o con el nonce; sin eval; sin marcos ni plugins", () => {
    const csp = directives(buildContentSecurityPolicy({ nonce: "abc", isDev: false, isHttps: true }));
    expect(csp.get("default-src")).toEqual(["'self'"]);
    expect(csp.get("script-src")).toEqual(["'self'", "'nonce-abc'", "'strict-dynamic'"]);
    expect(csp.get("style-src")).toEqual(["'self'", "'unsafe-inline'"]);
    expect(csp.get("frame-ancestors")).toEqual(["'none'"]);
    expect(csp.get("object-src")).toEqual(["'none'"]);
    expect(csp.get("form-action")).toEqual(["'self'"]);
    expect(csp.get("base-uri")).toEqual(["'self'"]);
    expect(csp.has("upgrade-insecure-requests")).toBe(true);
  });

  it("desarrollo permite eval (React lo usa para depurar) y por HTTP no fuerza HTTPS", () => {
    const csp = directives(buildContentSecurityPolicy({ nonce: "abc", isDev: true, isHttps: false }));
    expect(csp.get("script-src")).toContain("'unsafe-eval'");
    expect(csp.has("upgrade-insecure-requests")).toBe(false);
  });

  it("nunca incluye 'unsafe-inline' para scripts", () => {
    for (const isDev of [true, false]) {
      expect(directives(buildContentSecurityPolicy({ nonce: "n", isDev, isHttps: true })).get("script-src")).not.toContain("'unsafe-inline'");
    }
  });
});

describe("createNonce", () => {
  it("es base64 y distinto en cada pedido", () => {
    const a = createNonce();
    expect(a).toMatch(/^[A-Za-z0-9+/]+=*$/);
    expect(createNonce()).not.toBe(a);
  });
});
