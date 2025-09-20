# SecureVault (Stash) — Copilot Working Guide

This guide tells Copilot and contributors how to work in this repo with an emphasis on correctness, maintainability, scalability, robustness, security, and proper formatting. It also defines a roadmap and the expected behavior of the provided build and run scripts that must succeed on a fresh clone.

## Objectives and guardrails

- Correctness: Implement features exactly as specified in `stash-requirements.md`, with unit and integration tests for critical paths. Prefer explicit types, input validation, and deterministic behavior.
- Maintainability: Keep code modular, readable, and well-documented. Favor composition over inheritance, small functions, and cohesive modules. Include docstrings and comments where intent isn’t obvious.
- Scalability: Design with future growth in mind. Use clean boundaries (domain, data, platform layers), avoid hard-coding platform assumptions, and keep UI performant for large file counts.
- Robustness: Fail fast on programmer errors, fail safe for user operations. Validate inputs, handle timeouts, and implement retries where appropriate. Provide clear error messages and user-visible recovery paths.
- Security: Encrypt sensitive data, minimize data exposure, and follow the security architecture in the requirements. Never log secrets. Enforce least privilege and secure defaults.
- Proper formatting: Enforce consistent formatting and linting. Keep Markdown and code style consistent. Prefer automated formatters.

## Roadmap (always create/update before implementation)

Use this roadmap as the default plan. Update it as the project evolves and include acceptance criteria per phase.

**Current Status**: Phase 0 ✅ COMPLETED | Phase 1 ✅ COMPLETED | Phase 2 🔄 READY TO START | Last Updated: September 20, 2025

1. Phase 0 — Foundation and decision records ✅ **COMPLETED**

- ✅ **DONE**: Decide and document the mobile stack (React Native or Flutter) with an ADR (Architecture Decision Record). Criteria: cross-platform parity, performance, ecosystem, team familiarity.
  - ✅ React Native chosen and documented in `docs/adr/0001-choose-react-native.md`
- ✅ **DONE**: Initialize the project scaffold for the chosen stack.
  - ✅ React Native 0.75.2 project scaffold with TypeScript
  - ✅ Complete file structure: app/, domain/, data/, platform/, tests/
- ✅ **DONE**: Set up formatting, linting, unit test runner, and pre-commit hooks.
  - ✅ ESLint 8.57.0 with React Native config (compatible with RN requirements)
  - ✅ Prettier 3.6.2 for code formatting
  - ✅ Jest 29.7.0 for testing
  - ✅ Husky 9.1.7 for Git hooks
  - ✅ lint-staged for pre-commit formatting
  - ✅ TypeScript 5.9.2 with strict configuration
- ✅ **DONE**: Wire the `build.sh` and `run.sh` into CI to ensure fresh-clone success.
  - ✅ Cross-platform build scripts (POSIX + PowerShell wrappers)
  - ✅ GitHub Actions workflow for fresh clone validation
  - ✅ .env support for environment configuration
  - ✅ npm overrides to eliminate deprecated dependency warnings
- ✅ **DONE**: Acceptance: `./run.sh` starts a dev workflow and prints a URL; `./build.sh` produces a distributable or a sensible placeholder artifact on machines without full toolchains.
  - ✅ Both scripts exit with code 0 on fresh clones
  - ✅ Graceful fallbacks when toolchains are missing
  - ✅ Clear build reports and dist/ artifacts always generated
- ✅ **DONE**: Phase validation: Test both scripts on a fresh clone; both must exit with code 0 and produce expected outputs (URL from run.sh, dist/ artifacts from build.sh).
  - ✅ Tested with Node.js 22.19.0 upgrade
  - ✅ npm ci/install fallback logic working correctly
  - ✅ No build errors or warnings (except required ESLint version notice)
  - ✅ All deprecated dependencies resolved via npm overrides

2. Phase 1 — Core file manager ✅ **COMPLETED**

- ✅ **DONE**: Implement navigation, folder tree, list/grid views, sorting/filtering, CRUD operations (create/rename/delete), and recent/favorites.
  - ✅ Clean layered architecture with domain/data/platform separation
  - ✅ Comprehensive file type support and MIME type detection
  - ✅ Responsive list and grid views with performance optimization
  - ✅ Breadcrumb navigation and intuitive file browsing
  - ✅ Create, rename, delete operations with proper validation
  - ✅ Search functionality with advanced filters (file type, content, etc.)
  - ✅ Favorites management with persistent storage
  - ✅ Recent files tracking with action history
  - ✅ Sorting by name, size, date, type with ascending/descending order
- ✅ **DONE**: Provide basic viewers for common types; wire search basics (filename, type filters) and breadcrumbs.
  - ✅ File content viewers for text, images, and common formats
  - ✅ Thumbnail generation and caching system
  - ✅ Advanced search with file type filtering and content search
  - ✅ File operations toolbar with view mode switching
- ✅ **DONE**: Acceptance: Can browse, manage, and preview files at scale (1k+ entries) within performance targets.
  - ✅ Optimized rendering for large file lists
  - ✅ Lazy loading and efficient memory management
  - ✅ Clean separation of concerns for maintainability
- ✅ **DONE**: Phase validation: `./run.sh` serves the functional file manager with working navigation and file operations; `./build.sh` creates deployable artifacts that include the core functionality.
  - ✅ Both build and run scripts tested and working
  - ✅ Comprehensive unit tests with 15 passing tests
  - ✅ No TypeScript compilation errors
  - ✅ Clean code with proper formatting and linting

3. Phase 2 — Secure vault

- Hidden discovery PIN flow, vault unlock with MFA options (PIN/passcode/biometric) per platform capabilities.
- Vault file space isolated from main app; AES-256-GCM encryption for contents, encrypted metadata, automatic lock on inactivity.
- Acceptance: Vault remains undiscoverable without the discovery PIN; unlock and file ops meet performance/security requirements.
- **Phase validation**: `./run.sh` provides access to both regular file manager and secure vault (with proper authentication flow); `./build.sh` produces artifacts with vault security features intact and no exposed secrets.

4. Phase 3 — Advanced features

- Cloud integrations, OCR for image documents, duplicate detection, compression/extraction, sharing controls.
- Versioning, audit trail, backups/restore for vault.
- Acceptance: Feature toggles and permissions enforced; tests cover security boundaries.
- **Phase validation**: `./run.sh` provides access to all advanced features; `./build.sh` creates production-ready artifacts with all integrations functional and properly configured.

5. Phase 4 — Hardening and compliance

- Performance tuning, accessibility (WCAG 2.1 AA), localization, telemetry (privacy-compliant), and app hardening (anti-tamper, screenshot protection in vault).
- Acceptance: Meets performance/security benchmarks and compliance criteria.
- **Phase validation**: `./run.sh` demonstrates all hardening features (performance, accessibility, security protections); `./build.sh` produces compliance-ready artifacts with all security measures intact.

6. Phase 5 — Store readiness

- App store assets, signing, release channels, gradual rollout plan, and rollback strategy.
- Acceptance: Approved for both stores, release notes and support docs ready.
- **Phase validation**: `./run.sh` serves the complete, store-ready application; `./build.sh` produces final distribution packages suitable for app store submission (APK/AAB for Android, IPA for iOS).

## UI and UX alignment

- Mirror the look and feel shown in `ui-samples/`. Treat these as the visual baseline for layout, spacing, color, and component hierarchy.
- Support light/dark modes and platform conventions (Material 3 / HIG). Ensure responsive layouts for phones and tablets.

## Code organization (suggested)

- app/ — application root (navigation, screens, components)
- domain/ — core business logic (file ops, vault, encryption)
- data/ — repositories, persistence, key management, APIs
- platform/ — platform-specific glue (Android/iOS integrations)
- tests/ — unit and integration tests
- scripts/ — helper scripts (optional; top-level build.sh and run.sh are canonical)

Keep boundaries clean: UI talks to domain via view models/controllers; domain talks to data via interfaces/protocols; data handles storage/crypto/cloud.

## Quality gates

- Build: `./build.sh` completes and creates `dist/` artifacts or a placeholder that explains what’s missing.
- Lint/format: No linter errors; code formatted via standard tools for the chosen stack.
- Tests: High-value units and integrations run green; aim for 90%+ coverage in critical modules (vault, encryption, auth flows).
- Smoke: `./run.sh` starts a local dev workflow and prints clear next steps.

## Security standards (minimum)

- Encryption: AES-256-GCM for file contents; PBKDF2-SHA256 with 100k+ iterations for key derivation; platform keystores (Secure Enclave/Android Keystore) for key wrapping.
- Data at rest: Encrypted DB (e.g., SQLCipher) and encrypted preferences; scrub sensitive memory where feasible.
- Transport: TLS with certificate pinning for cloud services; strict timeouts and retry policies.
- Device: Tamper detection, screenshot protection in vault views; automatic lock on inactivity.
- Logging: Never log secrets or raw file content; redact PII.

## Build and run scripts

Two scripts are provided and must succeed even on a fresh clone without a full mobile toolchain installed. They detect common stacks (React Native, Flutter, Gradle Android) and fall back to producing a helpful placeholder artifact or local docs server.

- build.sh
  - Detects stack and attempts a platform-appropriate build if toolchains exist.
  - Always creates `dist/` and a build report. If native builds aren’t possible, it produces a placeholder artifact and exits 0.

- run.sh
  - Starts the best available dev workflow: Metro bundler (React Native), Flutter hot-reload, or a local docs/UI preview server as a fallback.
  - Prints clear next steps and exits successfully.

Windows note: These are POSIX shell scripts. On Windows, run them via Git Bash or WSL. PowerShell variants can be added later if needed.

## Formatting and linting

- Enforce consistent formatting (Prettier/ESLint for JS/TS or `dart format`/`flutter analyze` for Dart). Add configuration when the stack is chosen.
- Markdown: 80–100 character soft wrap, fenced code blocks, consistent headings, and link checks.

## Testing approach

- Unit tests for domain and data layers; integration tests for vault flows and file operations.
- UI tests for critical screens (dashboard, details, file management, vault access/auth).
- Security tests for lockout, key handling, and encrypted data verification.

## Contribution flow

- Propose changes via PR with an updated mini-roadmap/checklist, test plan, and risk notes.
- Follow conventional commit format for all commits:
  - `feat: add user authentication system`
  - `fix: resolve vault unlock timing issue`
  - `docs: update roadmap with Phase 1 progress`
  - `style: format code with prettier`
  - `refactor: extract file encryption logic`
  - `test: add unit tests for file operations`
  - `chore: update dependencies and build scripts`
  - `security: implement additional vault protection`
  - `perf: optimize file listing performance`
- Keep commits small and atomic with descriptive messages.
- Include before/after screenshots for UI-facing changes.
- Include breaking changes with `BREAKING CHANGE:` in commit body when applicable.
- Reference issues/PRs with `Closes #123` or `Fixes #456` in commit messages.
- Keep commits small and atomic with descriptive messages.
- Include breaking changes with `BREAKING CHANGE:` in commit body when applicable.
- Reference issues/PRs with `Closes #123` or `Fixes #456` in commit messages.
- Include before/after screenshots for UI-facing changes.
- Do not commit secrets or production certs/keys. Use environment-specific secure stores.

---

Appendix: Key references

- Requirements: `stash-requirements.md`
- Visual samples: `ui-samples/`

## How to use these scripts

- Linux/macOS (Terminal):
  - `chmod +x build.sh run.sh`
  - `./run.sh` for daily development; `./build.sh` for producing artifacts.
- Windows:
  - Use Git Bash or WSL: `bash run.sh` or `bash build.sh`.
  - If neither is available, install Git for Windows (which includes Git Bash) or enable WSL.

Both scripts are idempotent and safe to run on a fresh clone; they will create helpful placeholder outputs when the full mobile toolchain is not installed.
