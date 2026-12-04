# Immutable R2 release

Run `npm ci`, `node --test .funnygames/*.test.mjs`, then provide paired
`GAME_RELEASE_ID={sha40}-{run}-{attempt}` and
`GAME_BASE_PATH=/releases/{GAME_RELEASE_ID}/` to `node .funnygames/build.mjs`.
Relative runtime references resolve inside this release directory. Build output
retains the game license and runtime/art notices. Workflow tooling is pinned by
the central rollout after review.

Run `PLATFORM_ROOT=/absolute/path/to/funny-games-infra node .funnygames/verify-persistence.mjs`
after building. It serves actual built files under two release prefixes, embeds
the game with the real portal sandbox, exercises physical player input, reloads,
and checks the original origin-wide storage identities at the second prefix.
It rejects missing assets and external runtime requests. `.platform` is the default
platform path used by CI.

The original Vue 2.3.3/webpack 2.6.1 dependency versions remain locked; old
registry URLs are normalized to HTTPS npmjs and the lock uses version 3. The
original sprite sheet is bundled byte-for-byte. Fresh visits use English;
explicit supported `?lan=cn|en|fr|fa` overrides remain available. Upstream has no
saved language preference. The existing `VUE_TETRIS` save schema/key is retained.
The original pointer handler explicitly focuses its iframe before preventing
text selection so keyboard controls work in the portal.
