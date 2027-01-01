# Rust

- Edition 2024, one workspace, versions in the root `Cargo.toml`. `#![forbid(unsafe_code)]` everywhere except `crates/screen`, where each `unsafe` has a `// SAFETY:` line.
- `thiserror` enums in libraries. `anyhow` only in `main.rs`.
- No `unwrap` or `expect` outside tests. No panics for bad input.
- Traits are ports. Generics for the few hot paths, `Arc<dyn Port>` where things are wired together.
- Newtypes for ids, paths that were checked (`CheckedPath`) and secrets (`Secret<T>` clears itself and prints `***`).
- `pub(crate)` by default. `pub` only for what `lib.rs` shows.
- Tokio tasks belong to a `JoinSet` with a `CancellationToken`. Nothing is spawned and forgotten.
- `tracing` with fields, never a path's content, a command's output or a secret.
- Shared types come from `generated.rs`. Don't edit it. The hash of an act is `args_hash()` in `crates/core`: the same bytes as in TypeScript, and never worked out a second time.
- `cargo clippy --all-targets -- -D warnings`, `cargo fmt --check`, `cargo deny check`, `cargo shear`, `cargo test`. A packet's own rules are in the crate `tests/packets/<id>`.
