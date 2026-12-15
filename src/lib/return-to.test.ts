import { describe, expect, it } from "vitest";
import { backFromLogin, safeReturnTo } from "./return-to";

describe("safeReturnTo (open redirect protection)", () => {
  it("allows relative paths on this site", () => {
    expect(safeReturnTo("/listings/new")).toBe("/listings/new");
    expect(safeReturnTo("/?q=desk lamp&category=furniture")).toBe("/?q=desk lamp&category=furniture");
  });

  it.each([
    ["protocol-relative URL", "//evil.com"],
    ["full URL", "https://evil.com"],
    ["javascript: URL", "javascript:alert(1)"],
    ["backslash (browsers read /\\ as //)", "/\\evil.com"],
    ["backslash after the slash", "/\\/evil.com"],
    ["tab (browsers drop it, leaving //)", "/\t/evil.com"],
    ["newline (browsers drop it, leaving //)", "/\n/evil.com"],
  ])("blocks %s", (_label, value) => {
    expect(safeReturnTo(value)).toBe("/");
  });

  it("uses the fallback for empty values", () => {
    expect(safeReturnTo(null)).toBe("/");
    expect(safeReturnTo(undefined, "/admin")).toBe("/admin");
    expect(safeReturnTo("", "/admin")).toBe("/admin");
  });
});

describe("backFromLogin", () => {
  it("goes back to a public page", () => {
    expect(backFromLogin("/listings/abc123")).toBe("/listings/abc123");
  });
  it("goes home instead of a login-only page (no bounce back to /login)", () => {
    expect(backFromLogin("/chat")).toBe("/");
    expect(backFromLogin("/listings/new")).toBe("/");
    expect(backFromLogin("/listings/abc123/edit?step=2")).toBe("/");
    expect(backFromLogin("/me/saved")).toBe("/");
  });
  it("goes home for unsafe values", () => {
    expect(backFromLogin("//evil.com")).toBe("/");
  });
});
