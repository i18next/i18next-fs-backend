### Unreleased

- fix: missing keys that keep arriving faster than every 250 ms no longer hold back the write to the `addPath` file: it is written at the latest 1 second after the first waiting key. Before, nothing was saved and the queue grew until the keys stopped. The `create` and `save` callbacks are now also called for a dropped write (unsafe language or namespace) and when there is nothing to write, and finished languages and namespaces no longer leave empty entries in memory. Thanks @adityasunny06help-coder

### 2.7.4

- fix: a `.js` / `.ts` translation file that ends with a semicolon (`export default {…};`, `module.exports = {…};`, as Prettier and i18next-cli's `js` output write it) loads again. Since 1.1.5 the last `};` of the file was removed together with its closing brace, so loading failed with `Unexpected token ')'`; a `};` inside a value, also one saved to a `.js` `addPath`, lost those two characters and is now kept. Thanks [@adityasinghnx](https://github.com/adityasinghnx) ([#96](https://github.com/i18next/i18next-fs-backend/pull/96))

### 2.7.3

Security release. See advisory [GHSA-fvr7-wjgh-pm2q](https://github.com/i18next/i18next-fs-backend/security/advisories/GHSA-fvr7-wjgh-pm2q).

- security: a value saved to a `.js` / `.ts` `addPath` can no longer run as code when the file is read back for the next write. The ESM build cut the file at its first `=` as soon as it contained `exports` anywhere, so two saved values like ``exports=0,…`` moved that cut into a value. Reading now starts right after `export default` or `module.exports =`. Reachable when keys or values come from requests, e.g. via `i18next-http-middleware`'s `missingKeyHandler`, with a `.js` / `.ts` `addPath`.
- fix: the CommonJS build reads back the `module.exports` file it writes to a `.js` / `.ts` `addPath`. It evaluated the file as is and failed, so each write kept only its own keys.

### 2.7.2

Security release. Reported by [@p0larb3ar](https://github.com/p0larb3ar). See advisory [GHSA-84fh-q6g6-vvcq](https://github.com/i18next/i18next-fs-backend/security/advisories/GHSA-84fh-q6g6-vvcq).

- security: a missing key below a string (`a.length`, `a.0` next to `a`) is now written as a flat key, like `a.b` already was. Any error while merging or stringifying used to retry the write on an empty object: with both keys in one write it threw again from the debounce timer and the Node.js process exited; with `a` already in the file, the file was replaced by the new keys only. Now the file stays as it is and the write lock is released. On Bun every key below a string took this path. Reachable when keys come from requests, e.g. via `i18next-http-middleware`'s `missingKeyHandler`.

### 2.7.1

- fix(types): `create` declares its optional fifth parameter, the callback it calls once the key is written for every language. i18next 27.2.4 passes it to backends that set `callbackApi: true`.

### 2.7.0

- fix: `read` calls back only once when the callback throws. It called it a second time with the thrown error, so i18next marked a namespace that had loaded as failed. An error thrown by your `init` / `loadNamespaces` callback or a `loaded` listener now reaches your app: thrown from the call that started the load with `initAsync: false`, otherwise an unhandled rejection, which ends a Node.js process unless you handle `unhandledRejection`. An error from an `addPath` function while an expired file is removed still goes to the callback. i18next 27.2.0 made the same change in its backend connector. Thanks [@SudeepGowda55](https://github.com/SudeepGowda55) ([#93](https://github.com/i18next/i18next-fs-backend/pull/93))

### 2.6.13

- fix: `.yml` / `.yaml` files written to `addPath` now follow the `ident` option. The YAML dumper got `{ ident: options.indent }` instead of `{ indent: options.ident }`, so YAML files always had 2 spaces. With the default `ident: 2` nothing changes. Thanks [@Vineet829](https://github.com/Vineet829) ([#92](https://github.com/i18next/i18next-fs-backend/pull/92))

### 2.6.12

Security release. Reported by [@taxor03](https://github.com/taxor03). See advisory [GHSA-rfjm-638j-4cx4](https://github.com/i18next/i18next-fs-backend/security/advisories/GHSA-rfjm-638j-4cx4).

- security: the vendored YAML parser (`lib/formats/yaml.js` and its `cjs/` and `esm/` builds) is now js-yaml 4.3.2. Up to 2.6.11 it was still js-yaml 4.1.1, which four published advisories cover (CPU exhaustion from crafted merge keys, aliases and `!!omap`: [GHSA-h67p-54hq-rp68](https://github.com/advisories/GHSA-h67p-54hq-rp68), [GHSA-52cp-r559-cp3m](https://github.com/advisories/GHSA-52cp-r559-cp3m), [GHSA-5p4m-2wfm-xmqj](https://github.com/advisories/GHSA-5p4m-2wfm-xmqj), [GHSA-2883-xcg3-v3hh](https://github.com/advisories/GHSA-2883-xcg3-v3hh)). Since the parser is bundled, `npm audit` and similar tools could not flag it. It only parses `.yml` / `.yaml` translation files at your own `loadPath`, and missing keys written to `addPath` are quoted by the dumper, so they cannot inject merge keys or aliases; this matters if your app loads YAML translation files it does not fully control. The vendored file carries a `js-yaml <version>` banner again.

### 2.6.11

Security release. Coordinated disclosure from [@0x5t4l1n](https://github.com/0x5t4l1n). See advisory [GHSA-c8x8-9354-6f5m](https://github.com/i18next/i18next-fs-backend/security/advisories/GHSA-c8x8-9354-6f5m).

- security: the write locks now live in their own map instead of under a `locks` key of the queue of pending missing-key writes, so no language code can collide with them. The language code `locks` passed the path checks, so its queued keys landed in the lock map: they were never written, and a later write for a language named like one of those namespaces (`lng=locks` then `lng=translation`, both with ns `translation`) threw `Cannot create property "translation" here since object is an array` from the debounce timer, which nothing can catch, so the Node.js process exited. `lng=locks` with a namespace named like an already written language threw `obj[k].push is not a function` instead. Reachable when `lng` comes from the request and missing keys are saved to it, e.g. via `i18next-http-middleware`'s `missingKeyHandler`, or with `saveMissing` and `saveMissingTo: 'current'` / `'all'` and no `supportedLngs`. `locks` is now handled like any other language code. Credit: [@0x5t4l1n](https://github.com/0x5t4l1n) ([GHSA-c8x8-9354-6f5m](https://github.com/i18next/i18next-fs-backend/security/advisories/GHSA-c8x8-9354-6f5m)).

### 2.6.10

- fix: i18next 26.7.0 deprecates guessing the calling convention of a backend from the number of parameters of its methods; the backend now declares it with `callbackApi`, so i18next calls `read` and `create` with a callback (and passes `create` its options), and debug mode no longer logs the deprecation notice. Older i18next versions ignore it.

### 2.6.9

- security (defence-in-depth): `interpolatePath` now refuses a path whose root differs from the template's root. The per-value checks only looked at each `lng` / `ns` on its own, so with a `loadPath` / `addPath` template that starts with the placeholder, a value could change what kind of path the result is: ns `/etc/foo` made `{{ns}}/{{lng}}.json` absolute (`/etc/foo/en.json`), lng `C:` did the same on Windows (`C:/...`), and ns `/host/share` after a leading `/` (or `//host/share` at the start) became a Windows UNC path to another machine. Reachable when `lng` / `ns` come from the request, e.g. via `i18next-http-middleware`. The default `/locales/{{lng}}/{{ns}}.json`, `join(__dirname, ...)` templates, and nested namespaces such as `a/b` are not affected. Same class as i18next-http-backend's GHSA-9jhj-wvmw-cfx5. The README's security section is updated to match.

### 2.6.8

Security release. Coordinated disclosure from [@adamyordan](https://github.com/adamyordan). See published advisory [GHSA-cchx-rhgv-92hj](https://github.com/i18next/i18next-fs-backend/security/advisories/GHSA-cchx-rhgv-92hj).

- security: `utils.getLastOfPath` now descends only into own properties, closing an unauthenticated denial of service that the 2.6.6 prototype-pollution fix did not cover. 2.6.6 denylists `__proto__`, `constructor` and `prototype`, but the walk it guards still stepped into inherited members: the autovivify test (`!object[key]`) is true for every inherited `Object.prototype` method, so a queued missing-key string such as `hasOwnProperty.call` (split to `['hasOwnProperty','call']` in `writeFile()`) walked into `Object.prototype.hasOwnProperty` and overwrote its `.call` with the attacker's fallback value, breaking the own-property check i18next itself runs and returning `500` for every request in the process until restart. The same held for `valueOf`, `toString`, `isPrototypeOf` and the other inherited members the denylist never covered, so extending the denylist would not have closed it. The traversal now gates each descent on `Object.prototype.hasOwnProperty.call(object, key)`, covering `setPath`, `pushPath` and `getPath`, and matching the fix i18next core already carries. Reachable in practice via `i18next-http-middleware`'s `missingKeyHandler` with `saveMissing` enabled; see also the matching fix in `i18next-http-middleware` 3.9.9. Credit: [@adamyordan](https://github.com/adamyordan) ([GHSA-cchx-rhgv-92hj](https://github.com/i18next/i18next-fs-backend/security/advisories/GHSA-cchx-rhgv-92hj)).

### 2.6.7

- security (defence-in-depth): `write()` iterates own enumerable keys of `queuedWrites` instead of using `for...in`. `for...in` walks the prototype chain, so an `Object.prototype` polluted by any other library in the process was iterated here and turned into `writeFile()` calls. `setPath` / `pushPath` already refuse to create unsafe own keys and `interpolatePath` still validates before anything is written, so this closes an amplification path rather than a traversal.
- docs: corrected the security section of the README, which still claimed `/` is rejected in both `lng` and `ns`. That has not been true since 2.6.5, which allows `/` in `ns` so nested namespace names such as `a/b` map to subfolder layouts. The per-key split is now described accurately.

### 2.6.6

Security release — coordinated disclosure from [@codeswhite](https://github.com/codeswhite). See published advisory [GHSA-2933-q333-qg83](https://github.com/i18next/i18next-fs-backend/security/advisories/GHSA-2933-q333-qg83).

- security: guard the in-memory `setPath` / `pushPath` traversal (`utils.getLastOfPath`) against prototype pollution via crafted missing-key strings. 2.6.4 sanitised `lng`/`ns` interpolation into filesystem paths, but did not cover the JSON-object walk that `writeFile()` performs on each queued missing-key entry: with the default `keySeparator: '.'`, a key like `__proto__.polluted` was split into `['__proto__','polluted']` and walked straight into `Object.prototype`. The traversal helper now refuses to descend through `__proto__`, `constructor`, or `prototype` segments and drops the offending write silently; legitimate dotted keys (`header.title`) are unaffected. Reachable in practice via `i18next-http-middleware`'s `missingKeyHandler` when exposed to untrusted input — see also the matching defence-in-depth fix in `i18next-http-middleware` 3.9.7. Credit: [@codeswhite](https://github.com/codeswhite) ([GHSA-2933-q333-qg83](https://github.com/i18next/i18next-fs-backend/security/advisories/GHSA-2933-q333-qg83)).

### 2.6.5

- fix: allow forward slashes in `ns` values so nested namespace names (mapping to subfolder locale files such as `public/locales/en/a/b.json`) load correctly again. 2.6.4's security fix applied the same strict path-segment check to both `lng` and `ns`, which was correct for `lng` (no BCP-47 shape contains `/`) but over-strict for `ns` — nested namespaces containing `/` were never officially supported, but the behaviour fell out of the implicit string-substitution semantics of `loadPath` and is common enough in the wild to be worth accommodating. `isSafePathSegment` is now split into `isSafeLangSegment` (strict — still rejects `/`) and `isSafeNsSegment` (loose — allows `/` but still rejects `..`, `\`, control chars, prototype keys, and oversized inputs). `isSafePathSegment` is kept as a backwards-compatible alias for the strict check. The 2.6.4 security fix remains in force for every concrete attack pattern from the original advisory. Fixes [#74](https://github.com/i18next/i18next-fs-backend/issues/74).

### 2.6.4

Security release — all issues found via an internal audit. See published advisory [GHSA-8847-338w-5hcj](https://github.com/i18next/i18next-fs-backend/security/advisories/GHSA-8847-338w-5hcj).

- security: refuse to build filesystem paths when `lng` or `ns` values contain `..`, path separators (`/`, `\`), control characters, prototype keys (`__proto__` / `constructor` / `prototype`), or exceed 128 chars. Prevents arbitrary filesystem read / write via attacker-controlled language-code values. Any legitimate i18next language-code shape (BCP-47-like, underscores, hyphens, dots, `+`-joined multi-language requests) is still accepted ([GHSA-8847-338w-5hcj](https://github.com/i18next/i18next-fs-backend/security/advisories/GHSA-8847-338w-5hcj))
- docs: new "Security considerations" README section — documents the filesystem-path sanitiser and clarifies the trust model around `.js`/`.ts` locale files (their content is `eval`-ed, so they must be treated as code). The `eval` behaviour itself is retained: dynamic expressions in `.js`/`.ts` locale files are an intentional feature, and safe replacements like `import()` are async-only and not viable for this sync-capable code path.
- chore: ignore `.env*` and `*.pem`/`*.key` files in `.gitignore`.

### 2.6.3

- use own interpolation function instead of relying on i18next's interpolator

### 2.6.1

- Bump js-yaml from 4.1.0 to 4.1.1 (#64)

### 2.6.0

- support `initImmediate` -> `initAsync` renaming of i18next v24

### 2.5.0

- fix for Deno 2 and removal of unnecessary .cjs file
- for esm build environments not supporting top-level await, you should import the `i18next-fs-backend/cjs` export or stay at v2.4.0
