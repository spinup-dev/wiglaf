# The shape of the code

## Why this shape

The rules of the product (when to ask, what may be shared, what a task is) change slowly. The things around them (a provider's API, a database driver, a screen) change often. So the rules sit in the middle and know nothing about the rest.

Group by what it does, never by what kind of file it is. There's no `controllers/`, `models/`, `helpers/` or `utils/`.

```
packages/vault/
  src/
    domain/      token.ts        Token, needsRefresh(): pure
                 ports.ts        ConnectionStore, OAuthProvider, Cipher
    application/ with-token.ts   the one thing it does
    adapters/    postgres-store.ts  google-oauth.ts  aes-cipher.ts
    compose.ts   makes a Vault from real adapters
    index.ts     export { createVault } and its types
  test/          with-token.test.ts  store.contract.test.ts
```

A block has the same inside, plus its screens:

```
packages/blocks/records/
  manifest.ts
  domain/  application/  adapters/
  web/           pages, and how each item looks as a tile, a card and a panel. It calls commands and holds no rules
  mobile/        the same items as cards, one line each with block-kit's ready one
  mobile/pages/  the phone's own pages. They belong to a P packet
```

## In TypeScript

```ts
// domain/token.ts
export interface StoredToken { readonly access: string; readonly refresh: string | null; readonly expiresAt: number }
const MARGIN_MS = 120_000;
export const needsRefresh = (token: StoredToken, now: number): boolean => token.expiresAt - now < MARGIN_MS;

// domain/ports.ts
export interface TokenStore {
  /** Opens a workspace transaction and locks the row, so two callers can't refresh at once. */
  locked<T>(connectionId: string, work: (row: TokenRow) => Promise<T>): Promise<T>;
}
export interface TokenRow { readonly token: StoredToken; replace(next: StoredToken): Promise<void> }
export interface OAuthProvider { refresh(token: StoredToken): Promise<StoredToken> }
export interface Clock { now(): number }

// application/with-token.ts
export class TokenRunner {
  constructor(
    private readonly store: TokenStore,
    private readonly provider: OAuthProvider,
    private readonly clock: Clock,
  ) {}

  async run<T>(connectionId: string, use: (accessToken: string) => Promise<T>): Promise<T> {
    const access = await this.store.locked(connectionId, async (row) => {
      if (!needsRefresh(row.token, this.clock.now())) return row.token.access;
      const fresh = await this.provider.refresh(row.token);
      await row.replace(fresh);
      return fresh.access;
    });
    return use(access);
  }
}
```

What to notice: the rule (`needsRefresh`) is one pure line with a test of its own. The class holds only what it was given. Nothing here knows about Postgres or Google, so the test uses two small fakes and a clock that stands still.

## In Rust

```rust
// domain/folder.rs
use std::path::{Path, PathBuf};

#[derive(Debug, thiserror::Error, PartialEq, Eq)]
pub enum FolderError {
    #[error("outside the folders the person allowed")]
    Outside,
    #[error("no such file")]
    Missing,
}

/// Turns a path into its real one, following links. A port, so tests need no disk.
pub trait RealPath: Send + Sync {
    fn real(&self, path: &Path) -> Result<PathBuf, FolderError>;
}

pub struct AllowedFolders<R: RealPath> {
    roots: Vec<PathBuf>,
    disk: R,
}

impl<R: RealPath> AllowedFolders<R> {
    pub fn new(roots: Vec<PathBuf>, disk: R) -> Self {
        Self { roots, disk }
    }

    /// The real path, or a refusal. Links are followed first, so a link can't lead out.
    pub fn check(&self, asked: &Path) -> Result<PathBuf, FolderError> {
        let real = self.disk.real(asked)?;
        if self.roots.iter().any(|root| real.starts_with(root)) {
            Ok(real)
        } else {
            Err(FolderError::Outside)
        }
    }
}
```

A crate is laid out the same way: `src/domain`, `src/application`, `src/adapters`, `src/main.rs` to wire it.

## Between packages

- Import from a package's `index.ts` only. A few have a second door, such as `parts/web` and `parts/phone`, so that the server never loads React.
- Packages talk through the doors in `contracts/protocol/services.ts`, and each exports exactly the `create...()` named there. Programs join them in their `compose/` folder, one file for each gate. A block calls another block with `ctx.call('docs.create', input)`, so the gate sees it.
- News travels as events (`records.changed`). The sender doesn't know who listens.
- Each actor owns its own SQLite. Nobody else opens it: they ask the actor.

## Between languages

`packages/protocol` is the one source. `pnpm gen` makes JSON Schema from its Zod schemas and Rust types from that, into `crates/core/src/generated.rs`. Never write the same shape by hand in both.
