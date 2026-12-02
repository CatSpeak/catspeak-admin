# CatSpeak Admin Web (`catspeak-admin`) Agent Guidelines

Enforce these guidelines alongside `catspeak-security-checklist` for auth state, trusted API requests, media previews, HTML sanitization, file validation, and `vercel.json`.

## Security & Runtime Wiring Invariants
- **Origin-Pinned Bearer Auth & Media URLs:** Never attach admin Bearer tokens to untrusted external URLs (`isTrustedApiRequestUrl` in `src/lib/axios.ts`). In `src/lib/authenticatedMedia.ts`, enforce `isProtectedMediaUrl` (rejecting ASCII control characters `<= 0x1f` / `0x7f`, `//`, and `\\`) and guard non-protected opens in `openAuthenticatedMediaInNewTab` with `isSafeHttpUrlOrRelative` + trimmed `window.open(..., "_blank", "noopener,noreferrer")`.
- **HTML, Uploads & Role Checks:** Sanitize rich HTML strictly through `sanitizeHtml` (`src/lib/sanitize.ts`, blocking `iframe`, `svg`, `script`, `form`, `style`, and `javascript:` URIs), validate spreadsheet/raster uploads with `validateImportListFile` / `validateRasterImageFile` (`src/lib/fileValidation.ts`), and enforce admin role/token checks (`isTokenValid`, `hasAdminAccess`, `isSessionActive` in `src/stores/authStore.ts`).
- **Strict CSP (`vercel.json`):** Never reintroduce staging origins, `*` wildcards, or relaxed `script-src` / `frame-ancestors` directives in `vercel.json`.

## Verification & Zero-Server Security Gate
- Iterate with `../scripts/verify.ps1 -Repo catspeak-admin` (changed files only); run the full gate once before reporting completion — this is the final gate, not a per-edit gate.
- Full gate: `../scripts/verify.ps1 -Repo catspeak-admin -Full` (`npm run lint`, `tsc -b`, `vitest`, `vite build`), plus `npm audit --audit-level=high` when the network is available.
