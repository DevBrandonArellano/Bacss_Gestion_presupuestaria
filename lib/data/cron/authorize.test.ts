import { describe, expect, it } from "vitest";
import { isAuthorizedCronRequest } from "@/lib/data/cron/authorize";

describe("isAuthorizedCronRequest", () => {
  it("acepta solo el Bearer exacto", () => {
    expect(isAuthorizedCronRequest("Bearer s3cret", "s3cret")).toBe(true);
    expect(isAuthorizedCronRequest("Bearer otro", "s3cret")).toBe(false);
    expect(isAuthorizedCronRequest("Bearer s3cret-extra", "s3cret")).toBe(false);
    expect(isAuthorizedCronRequest("s3cret", "s3cret")).toBe(false);
    expect(isAuthorizedCronRequest(null, "s3cret")).toBe(false);
  });

  it("sin secreto configurado rechaza todo (fail closed)", () => {
    expect(isAuthorizedCronRequest("Bearer ", "")).toBe(false);
    expect(isAuthorizedCronRequest("Bearer undefined", undefined)).toBe(false);
  });
});
