import { describe, expect, it } from "vitest";
import { resolveNewsMediaUrl } from "./resolveNewsMediaUrl";

describe("resolveNewsMediaUrl", () => {
  it("resolves bare local storage keys against the configured API origin", () => {
    expect(
      resolveNewsMediaUrl("covers/abc.webp", "http://localhost:7002/api"),
    ).toBe("http://localhost:7002/covers/abc.webp");

    expect(resolveNewsMediaUrl("covers/abc.webp", "/api")).toBe(
      "/covers/abc.webp",
    );
  });

  it("preserves absolute http(s) URLs and leading-slash relative routes", () => {
    expect(
      resolveNewsMediaUrl("http://localhost:7001/covers/abc.webp"),
    ).toBe("http://localhost:7001/covers/abc.webp");
    expect(resolveNewsMediaUrl("/api/Post/3/media/8")).toBe(
      "/api/Post/3/media/8",
    );
  });

  it("extracts desktop/full/mobile URL from legacy unparsed variant JSON", () => {
    const raw = JSON.stringify({
      mobile: "covers/m.webp",
      desktop: "covers/d.webp",
      full: "covers/f.webp",
    });

    expect(resolveNewsMediaUrl(raw, "http://localhost:7002/api")).toBe(
      "http://localhost:7002/covers/d.webp",
    );
  });

  it("rejects dangerous schemes, protocol-relative paths, and traversal", () => {
    expect(resolveNewsMediaUrl("javascript:alert(1)")).toBe("");
    expect(resolveNewsMediaUrl("//evil.example/a.png")).toBe("");
    expect(resolveNewsMediaUrl("covers\\evil.png")).toBe("");
    expect(resolveNewsMediaUrl("covers/../secret.png")).toBe("");
  });
});
