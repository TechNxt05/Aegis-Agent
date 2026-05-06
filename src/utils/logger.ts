export type LogLevel = "silent" | "error" | "warn" | "info" | "debug";

const ORDER: Record<Exclude<LogLevel, "silent">, number> = {
  error: 0,
  warn: 1,
  info: 2,
  debug: 3,
};

export interface Logger {
  error(message: string, meta?: Record<string, unknown>): void;
  warn(message: string, meta?: Record<string, unknown>): void;
  info(message: string, meta?: Record<string, unknown>): void;
  debug(message: string, meta?: Record<string, unknown>): void;
}

export function createLogger(
  level: LogLevel = "info",
  format: "pretty" | "json" = "pretty"
): Logger {
  const active = level === "silent" ? -1 : ORDER[level];

  const log =
    (sev: keyof typeof ORDER, fn: typeof console.log) =>
    (message: string, meta?: Record<string, unknown>) => {
      if (ORDER[sev] > active) return;
      const payload = meta ? { message, ...meta } : { message };
      if (format === "json") {
        fn(JSON.stringify({ ns: "aegis-agent", level: sev, ...payload }));
      } else {
        fn(`[aegis-agent] ${sev.toUpperCase()}`, payload);
      }
    };

  return {
    error: log("error", console.error),
    warn: log("warn", console.warn),
    info: log("info", console.info),
    debug: log("debug", console.debug),
  };
}
