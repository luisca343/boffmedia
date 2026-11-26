# Private Hytale reference tooling

Development-only Java adapter for exporting a resolved seed profile and comparing
the browser evaluator with the matching stable server. Production web/desktop
generation runs locally in Web Workers; do not deploy this service alongside the API.

Use licensed matching stable `HytaleServer.jar`, `Assets.zip` and source privately.
The current adapter is verified against 0.7.2 using Java 25. It pins server/assets,
adapter source and exact Java version. Build outputs and game runtime directories
are ignored; never commit game archives, tokens or full server runtime state.

From the repository root, in PowerShell:

```powershell
node services/hytale-seed-worker/scripts/build.mjs --server <private/HytaleServer.jar> --assets <private/Assets.zip> --java-home <JDK25> --source-revision <matching-source-commit>
$seedTokenBytes = New-Object byte[] 32
$seedTokenRandom = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$seedTokenRandom.GetBytes($seedTokenBytes)
$env:HYTALE_SEED_TOKEN = [Convert]::ToBase64String($seedTokenBytes)
$seedTokenRandom.Dispose()
$env:HYTALE_SEED_VERIFY = '1'
node services/hytale-seed-worker/scripts/run.mjs --server <private/HytaleServer.jar> --assets <private/Assets.zip> --java <JDK25/bin/java.exe>
```

In another terminal with the same token supplied privately:

```powershell
node services/hytale-seed-worker/scripts/verify-client.mjs --trees --out <private-output>
node --test services/hytale-seed-worker/scripts/integration.test.mjs
```

The HTTP adapter binds to `127.0.0.1:34315` by default and requires the bearer token
even for metadata. The game listener binds to an ephemeral loopback port. The
plugin disables default-world generation; verification can still generate chunks
on explicit request. Allow several seconds for asset hashing and startup. Stop
with Ctrl+C after comparison. Never publish the verification endpoints.

The optional `HYTALE_SEED_URL` for comparison must be a loopback URL. `/profile`,
`/decoration-profile`, `/tree-probe`, `/probe` and `/verify` are enabled only with
`HYTALE_SEED_VERIFY=1`. Normal endpoints
are `/engine`, `/world`, `/tile`, `/inspect`. No game login is needed to run the
local adapter; it is not a public generation backend.

`verify-client.mjs --trees` produces the resolved decoration profile/engine JSON,
captured terrain/material/tree fixtures and a failure list. Omit `--trees` for
the earlier terrain-only profile. Tree fixtures compare native placement and
native tree blocks pasted into air; they do not capture full-world map pixels.
Nonzero failures stop publication. Copy reviewed fixtures into
the corresponding package fixture and run the client pack builder. Full update,
version retention and release checks are in
[`CLIENT-GENERATION.md`](../../packages/tools/hytale/CLIENT-GENERATION.md).
