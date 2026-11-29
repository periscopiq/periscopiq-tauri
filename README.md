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
import {
  createTauriAnalytics,
  detectTauriPlatform,
  normalizeTauriLocale,
} from "@periscopiq/tauri";

declare const hostPlatform: string;
declare const hostLocale: string | undefined;
const locale = normalizeTauriLocale(hostLocale);
init({
  appId: "app_YOUR_APP_ID",
  ingestKey: "YOUR_PUBLIC_INGEST_KEY",
  appVersion: "1.0.0",
  platform: detectTauriPlatform(hostPlatform), // "macos" | "windows" | "linux"
  osMajor: 0, // coarse value from app configuration
  deviceClass: "desktop",
  ...(locale === undefined ? {} : { locale }),
});
const analytics = createTauriAnalytics({ view, feature, event, value, flush, optOut, optIn });

analytics.view("game.level.one");
analytics.funnelStep("onboarding", "complete"); // emits funnel.onboarding.complete
```

Event names must be static, schema-valid tokens (`^[a-z][a-z0-9_.]{0,63}$`). Never send
identifiers or free text. See `AGENTS.md` for the full integration guide.
`normalizeTauriLocale` keeps the locale's language, script, and two-letter region and drops
extensions. It returns `undefined` when no alpha-2 region is available; omit `locale` in that case
so the service can use its edge-country fallback. Supply only an app-provided device locale; this
adapter does not inspect the browser environment or infer a locale.

## Draft privacy-label language (pending legal review)

These are draft disclosures for this SDK's contribution only and require legal review before use.

- **Apple App Store:** Product Interaction and, when diagnostics are enabled and reported,
  Diagnostics. Not Linked to You. Not used for tracking.
- **Google Play:** App interactions and, when diagnostics are enabled and reported, diagnostics.
  Data is not shared. No user or device identifiers are collected by this adapter.

The adapter itself has no persistent storage and reads no identifiers. The complete app's
disclosures must account for its other code and SDKs. See
[PeriscopIQ privacy labels](https://docs.periscopiq.com/privacy/privacy-labels/).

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
