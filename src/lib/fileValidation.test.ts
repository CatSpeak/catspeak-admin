import { describe, expect, it } from "vitest";
import { isSafeHttpUrlOrRelative } from "./fileValidation";

describe("isSafeHttpUrlOrRelative (CS-21)", () => {
  it("accepts http(s) and same-origin absolute paths", () => {
    expect(isSafeHttpUrlOrRelative("https://cdn.catspeak.com.vn/a.png")).toBe(
      true,
    );
    expect(
      isSafeHttpUrlOrRelative("/api/instructor-profile/media/77/intro-video"),
    ).toBe(true);
  });

  it("rejects javascript, data, protocol-relative and empty values", () => {
    expect(isSafeHttpUrlOrRelative("javascript:alert(1)")).toBe(false);
    expect(isSafeHttpUrlOrRelative("data:text/html,<script>1</script>")).toBe(
      false,
    );
    expect(isSafeHttpUrlOrRelative("//evil.example/a.png")).toBe(false);
    expect(isSafeHttpUrlOrRelative("/\\evil.example/a.png")).toBe(false);
    expect(isSafeHttpUrlOrRelative("")).toBe(false);
    expect(isSafeHttpUrlOrRelative(null)).toBe(false);
  });
});
