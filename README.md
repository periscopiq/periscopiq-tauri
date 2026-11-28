# Tauri adapter

This package wraps an initialized `@periscopiq/web` client; it has no runtime dependencies or
native storage. Configure the Web SDK using `detectTauriPlatform` with the host's coarse platform
name (`macos`, `windows` or `linux`), plus `deviceClass: "desktop"`. Supply a coarse `osMajor`
from app configuration; do not query identifiers or raw OS details.

`funnelStep(funnel, step)` emits `funnel.<funnel>.<step>` as an ordinary event. The event names
must be static, schema-valid tokens. The wrapper does not call Tauri APIs or persist state.
