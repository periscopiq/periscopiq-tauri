export type DesktopPlatform = "macos" | "windows" | "linux";
export type EventOptions = { ts?: number; params?: Record<string, string | number | boolean> };

export type WebAnalytics = {
  view(name: string, options?: EventOptions): void;
  feature(name: string, options?: EventOptions): void;
  event(name: string, options?: EventOptions): void;
  value(name: string, value: number, options?: EventOptions & { unit?: string }): void;
  flush(): Promise<void>;
  optOut(): void;
  optIn(): void;
};

export function normalizeTauriLocale(locale: string | undefined): string | undefined {
  if (typeof locale !== "string" || locale.length === 0) return undefined;

  try {
    const parsed = new Intl.Locale(locale);
    if (!/^[A-Z]{2}$/.test(parsed.region ?? "")) return undefined;

    return [parsed.language, parsed.script, parsed.region].filter(Boolean).join("-");
  } catch {
    return undefined;
  }
}

export function detectTauriPlatform(platform: string): DesktopPlatform {
  switch (platform.toLowerCase()) {
    case "macos":
    case "darwin":
      return "macos";
    case "windows":
    case "win32":
      return "windows";
    case "linux":
      return "linux";
    default:
      throw new TypeError("unsupported desktop platform");
  }
}

export function createTauriAnalytics(client: WebAnalytics) {
  return {
    platform: "tauri" as const,
    view: client.view.bind(client),
    feature: client.feature.bind(client),
    event: client.event.bind(client),
    value: client.value.bind(client),
    flush: client.flush.bind(client),
    optOut: client.optOut.bind(client),
    optIn: client.optIn.bind(client),
    funnelStep(funnel: string, step: string): void {
      client.event(`funnel.${funnel}.${step}`);
    },
  };
}
