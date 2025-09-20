# ADR 0001: Choose React Native as the Mobile Stack

Date: 2025-09-19
Status: Accepted

## Context

SecureVault (Stash) targets iOS and Android with a shared codebase, strong ecosystem, and ability to integrate native modules for cryptography, biometrics, and file system operations. The UI should mirror provided samples and support both light/dark modes with smooth performance for large file sets.

## Decision

Adopt React Native (TypeScript) as the primary application stack with the following supporting tools:

- Navigation: React Navigation (stack + tabs as needed)
- State: lightweight state via React Query + Context, expand later if needed
- UI: Tailored components with platform primitives; Material 3 on Android and HIG-aligned patterns on iOS
- Testing: Jest + React Native Testing Library
- Lint/Format: ESLint + Prettier

## Rationale

- Cross-platform parity with high developer velocity
- Mature ecosystem for file management, encryption bridges, and biometric auth
- Strong tooling for dev experience (Metro, Hermes), testing, and CI/CD
- Can integrate native modules for performance-critical or platform-specific features

## Consequences

- Requires Node toolchain and mobile SDKs (Android/iOS) for full native builds
- Need to maintain native module compatibility (iOS pods/Android Gradle)
- Performance-sensitive features may require native implementations

## Security Considerations

- Use platform keystores (Android Keystore / iOS Keychain/Secure Enclave) via audited native modules
- Avoid logging secrets or PII; enforce secure defaults
- AES-256-GCM for contents; PBKDF2-SHA256 for key derivation as per requirements

## Alternatives Considered

- Flutter: Excellent performance and UI consistency; chosen second due to team preference and JS/TS ecosystem leverage
- Pure native (Kotlin/Swift): Maximum control; higher cost and slower cross-platform delivery
