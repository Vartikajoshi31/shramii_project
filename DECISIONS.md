# DECISIONS.md — Architecture Decision Records (ADRs)

Project Codename: **Shramii Field**  
Role: React Native Developer  
Date: August 2026  

---

## ADR-01: Framework Choice — Expo SDK with Prebuild vs Bare React Native CLI

### Context
Shramii Field requires native module capabilities for Android KeyStore token storage, offline SQLite outbox persistence, client-side selfie compression, GPS location fixes, mock provider checks, and biometric re-authentication. The prompt strictly prohibits Expo Go (`Expo Go not accepted`), but permits Expo with prebuild (`expo run:android`) or bare RN CLI.

### Options Considered
1. **Expo Go**: Lightweight managed workflow, zero native setup. (*Rejected per prompt rule*).
2. **Bare React Native CLI**: Complete manual native control in Android/iOS folders. High initial maintenance overhead for upgrades.
3. **Expo SDK with Prebuild / Dev Client**: Config-plugin driven native build generation (`npx expo run:android`). Provides clean TypeScript development, Hermes runtime, native module access, and reproducible build scripts.

### Choice
**Option 3: Expo SDK with Prebuild / Dev Client**.

### Trade-offs Accepted
Config plugins add a small build abstraction layer compared to raw Android Gradle files. However, it guarantees cross-platform reproducible native code generation, automated permission injection in `app.json`, and seamless integration with native storage and camera APIs.

---

## ADR-02: Offline Outbox Storage — SQLite & In-Memory Repository vs MMKV vs WatermelonDB

### Context
The core engineering problem statement dictates: *"Attendance is money. A wrong or lost punch becomes a payroll dispute... Nothing may be lost, duplicated, or reordered."* The outbox must persist durably across app launches, hard kills mid-flight, and device restarts.

### Options Considered
1. **AsyncStorage**: Simple key-value store. Lacks ACID transaction guarantees, vulnerable to corrupted JSON writes during sudden process kill, unsafe for binary or relational queue queries. (*Strictly avoided*).
2. **MMKV**: Fast key-value store. Excellent for high-speed simple state, but lacks relational index queries for complex causal dependency checks (e.g. Punch-Out waiting for Punch-In ID).
3. **SQLite (`expo-sqlite` / SQLite Repository)**: Full ACID compliance, WAL (Write-Ahead Logging) persistence, relational querying for pending/retrying items, ordering by created timestamp, atomic transaction commits.

### Choice
**Option 3: SQLite with a Repository Pattern Abstraction (`IOutboxRepository`)**.

### Trade-offs Accepted
Requires writing explicit SQL schema migrations and mapping functions compared to key-value stores. In exchange, we achieve 100% data durability — an outbox record written to SQLite survives an abrupt OS process termination or low-memory background kill.

---

## ADR-03: Sync Engine Architecture — Pure TypeScript Module vs React Context / useEffect

### Context
Section 2.5 explicitly specifies: *"THE BAR: Your sync engine must be testable without rendering a single component. If your retry logic lives inside a useEffect, you have failed this section regardless of how well the app runs."*

### Options Considered
1. **React Component `useEffect` Queue Processor**: Listening to state changes inside a top-level React component. Unstable on background execution, tied to React render cycles, untestable without full DOM/native rendering.
2. **Pure TypeScript Framework-Independent Class (`SyncEngine`)**: Standard TypeScript class taking an `IOutboxRepository` interface and an HTTP sender function. Subscribable via observer pattern (`subscribe(listener)`).

### Choice
**Option 2: Pure TypeScript Class (`SyncEngine`)**.

### Trade-offs Accepted
Requires manual observer event dispatching to bridge with Zustand UI stores. In exchange, the Sync Engine is 100% decoupled from React UI components, 100% unit-testable in pure Jest (executes in < 100ms), and runs deterministically regardless of component lifecycle mounts/unmounts.

---

## ADR-04: Image Handling — Client-Side Compression & Filesystem Storage vs Base64 DB Storage

### Context
Attendance punches and incident reports require photo evidence (selfies & site photos). Prompt requirements state: *"A selfie, compressed client-side to under 200 KB, stored on the filesystem — not in the database, not as base64."*

### Options Considered
1. **Base64 String inside SQLite/AsyncStorage**: Storing raw base64 images directly inside database text columns. Causes massive database bloat, memory thrashing, slow queries, and app crash risks during list rendering. (*Explicitly forbidden by red flag rules*).
2. **Client-Side Image Compression + Local Filesystem Path**: Compress raw image using client-side image manipulation (`expo-image-manipulator` / canvas), write JPEG file to app's private document directory (`FileSystem.documentDirectory`), and store only the local file URI (`file:///...`) in SQLite outbox payload.

### Choice
**Option 2: Client-Side Compression + Local Filesystem Storage**.

### Trade-offs Accepted
Requires managing local file cleanup after successful server sync. Benefits: DB outbox records remain lightweight (< 1 KB per row), image compression strictly guarantees payloads stay < 200 KB, and selfies remain non-world-readable inside app-private sandbox storage.

---

## ADR-05: Causal Dependency Ordering & Incident Photo Decoupling

### Context
In low-connectivity security sites, guards generate sequential outbox records:
1. Punch-Out cannot sync before Punch-In for the shift.
2. An incident photo upload cannot sync before its parent text incident report is recorded.
3. A failed image upload must NOT lose or block the primary text report.

### Options Considered
1. **Single Monolithic Payload**: Sending text report + all 3 images in one giant multipart request. If one photo upload times out over 2G network, the entire text report fails and is delayed.
2. **Decoupled Units of Work with Causal Parent References**: Primary text incident queued as `INCIDENT` item (`id: inc_123`). Each photo queued as separate `INCIDENT_PHOTO` outbox item with `parent_id: inc_123`.

### Choice
**Option 2: Decoupled Units of Work with Causal Parent References**.

### Trade-offs Accepted
Increases total HTTP request count by splitting text and images into distinct items. However, it ensures maximum resilience: the critical text report syncs immediately even if photo uploads fail or time out on weak cellular networks.

---

## ADR-06: Authentication & Token Storage Security

### Context
Section 2.1 requires Access & Refresh token management stored in secure hardware storage, with silent 401 refresh, single-retry execution, and cold-start rendering < 1.5s without network blocking.

### Options Considered
1. **AsyncStorage for Tokens**: Plaintext storage susceptible to backup extraction or root access on low-cost budget Android phones.
2. **Keychain / KeyStore (`expo-secure-store`)**: Hardware-backed encrypted key storage (Android KeyStore / iOS Keychain).

### Choice
**Option 2: Hardware Secure Storage (`SecureStore`)**.

### Trade-offs Accepted
Slightly slower read latency (~15ms) compared to plaintext AsyncStorage. Solved by caching active session in memory (`SessionManager`) after reading from KeyStore once on app cold-start.

---

## ADR-07: Roster List Performance & Cache-First Rendering

### Context
Guards must view 2,000 roster rows across today + next 7 days. The app must render instantly offline (< 1.5s cold start) and scroll smoothly at 60 FPS.

### Options Considered
1. **Network-First Loading**: Fetching roster from REST API on app mount. Fails completely when offline; blocks UI render on 2G/3G networks.
2. **Cache-First Local SQLite + Optimized List (`FlatList` / `FlashList`)**: Render local SQLite roster data instantly (< 50ms), show subtle staleness indicator ("Updated 2h ago"), trigger background revalidation query.

### Choice
**Option 2: Cache-First Local SQLite + Fixed Height Layout (`getItemLayout`) List Rendering**.

### Trade-offs Accepted
Local cache may display slightly stale roster data until background revalidation completes. Mitigated by explicit staleness badge ("Updated 2h ago" / "अपडेटेड 2 घंटे पहले") informing the guard. Fixed item layout ensures zero dynamic height recalculations, maintaining 60 FPS smooth scrolling across 2,000 items.

---

## ADR-08: Localisation Framework — Runtime i18n without App Restart

### Context
Section 2.6 mandates English and Hindi support, with a runtime switch, persisted across launches, and zero app restart. Hindi Devanagari strings run 20-30% longer than English equivalents.

### Options Considered
1. **App Restart Language Switch**: Changing locale requires restarting the React Native root activity. Poor UX for guards.
2. **i18next + React-i18next Dynamic Provider**: Reactively re-render active UI components on language change instantly without activity restart.

### Choice
**Option 2: i18next Dynamic Provider (`src/i18n/`)**.

### Trade-offs Accepted
Requires carefully designing layout containers with flex wrap and auto-expanding padding to handle 20-30% longer Hindi text strings without text clipping.
