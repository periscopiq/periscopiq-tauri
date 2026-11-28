# @periscopiq/tauri

Zero-ID desktop adapter for the PeriscopIQ Web SDK in Tauri.

[PeriscopIQ](https://docs.periscopiq.com) is privacy-first app analytics. The default mode is
Zero-ID (no identifier is read, stored or derived); PeriscopIQ also offers an optional Anonymous
Cohort mode, but this adapter supports Zero-ID only.

This package wraps an initialized `@periscopiq/web` client; it has no runtime dependencies or
native storage. It does not call Tauri APIs or persist state.

## Install

Not yet published to npm, and the `@periscopiq/web` peer dependency is not yet on npm either.
Until then, build from source:

```sh
git clone https://github.com/periscopiq/periscopiq-tauri
cd periscopiq-tauri
npm ci
npm run build   # outputs dist/
```

## Usage

```ts
import { init, view, feature, event, value, flush, optOut, optIn } from "@periscopiq/web";
import { createTauriAnalytics, detectTauriPlatform } from "@periscopiq/tauri";

init({
  appId: "app_YOUR_APP_ID",
  ingestKey: "YOUR_PUBLIC_INGEST_KEY",
  appVersion: "1.0.0",
  platform: detectTauriPlatform(hostPlatform), // "macos" | "windows" | "linux"
  osMajor: 0, // coarse value from app configuration
  deviceClass: "desktop",
  locale: "en-US",
});
const analytics = createTauriAnalytics({ view, feature, event, value, flush, optOut, optIn });

analytics.view("game.level.one");
analytics.funnelStep("onboarding", "complete"); // emits funnel.onboarding.complete
```

Event names must be static, schema-valid tokens (`^[a-z][a-z0-9_.]{0,63}$`). Never send
identifiers or free text. See `AGENTS.md` for the full integration guide.

## Development

```sh
npm ci
npm run typecheck
npm test
```

## Documentation

Documentation: https://docs.periscopiq.com

## License

MIT, see [LICENSE](LICENSE).
