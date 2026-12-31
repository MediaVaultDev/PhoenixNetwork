# Phoenix Network

**Zero-Backend, Sovereign, End-to-End Encrypted Social & Microblogging Client.**

Phoenix Network is a lightweight, dependency-free decentralized social client engineered for maximum privacy, cryptographic ownership, and censorship resistance.

## Core Architecture

- **Zero-Backend & Zero Telemetry:** No central user database, no phone numbers, no email registration, and zero analytics. Your identity is derived locally in RAM from 12 secret words (`ECDSA P-256` + `ECDH P-256` + `secp256k1` / Schnorr BIP-340).
- **End-to-End Encrypted Messaging:** Direct messages use `ECDH P-256` + `AES-256-GCM` before leaving the browser.
- **Mirage Mode (`PoW x11`):** Publish posts and replies using single-use ephemeral keys with configurable auto-burn TTL, leaving zero link to your main profile.
- **Sovereign Relay Routing & Nostr Bridge (`Speed-Wave`):** Connects to lightweight stateless relays and bridges directly into the open **Nostr** protocol (`kind: 0` profile cards, `kind: 1` notes) using live latency racing across independent relays.
- **Peer-to-Peer Privacy Economy:** Built-in support for direct, zero-fee creator tips in **Monero (`XMR`)**, **Zcash (`ZEC`)**, and **Dash (`DASH`)**, including a disposable Monero subaddress burn registry for Mirage mode.
- **Standalone Offline Bundle (`phoenix-standalone.html`):** Run the entire client locally from disk or USB (`file://`) with cryptographic `SHA-256` release verification (`release-manifest.json`).

## Run & Build Locally

```bash
# Build single-file standalone client & release manifest
node build.js

# Run lightweight stateless WebSocket relay (Node.js)
node relay.js
```

## License

Licensed under the **GNU Affero General Public License v3.0 (AGPL-3.0)** — ensuring that any public deployment or fork remains open and auditable by its users.
