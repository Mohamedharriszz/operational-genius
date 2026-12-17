import { SeverityNumber, type Logger } from "@opentelemetry/api-logs";
import { BatchLogRecordProcessor, LoggerProvider } from "@opentelemetry/sdk-logs";
import { OTLPLogExporter } from "@opentelemetry/exporter-logs-otlp-http";
import { resourceFromAttributes } from "@opentelemetry/resources";

// Dedicated PostHog log exporter. Only lines emitted through `emitLog` below are
// exported; the app's existing console/logging output is not routed here.
// To export other loggers too, pass this provider to them (for example
// `logs.setGlobalLoggerProvider(getProvider())` in instrumentation.ts).

const SERVICE_NAME = "operational-genius-web";

let provider: LoggerProvider | null | undefined;
let logger: Logger | null = null;

function getProvider(): LoggerProvider | null {
  if (provider !== undefined) return provider;
  const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST?.replace(/\/+$/, "");
  if (!token || !host) {
    if (process.env.NODE_ENV !== "production") {
      const missing = !token ? "NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN" : "NEXT_PUBLIC_POSTHOG_HOST";
      console.warn(
        `${missing} variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once ${missing} is configured`
      );
    }
    provider = null;
    return provider;
  }
  provider = new LoggerProvider({
    resource: resourceFromAttributes({ "service.name": SERVICE_NAME }),
    processors: [
      new BatchLogRecordProcessor({
        exporter: new OTLPLogExporter({
          url: `${host}/i/v1/logs`,
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json"
          }
        })
      })
    ]
  });
  logger = provider.getLogger(SERVICE_NAME);
  return provider;
}

type Level = "info" | "warn" | "error";

const SEVERITY: Record<Level, SeverityNumber> = {
  info: SeverityNumber.INFO,
  warn: SeverityNumber.WARN,
  error: SeverityNumber.ERROR
};

/** Emit a structured log line to PostHog Logs. Never throws and never blocks. */
export function emitLog(level: Level, body: string, attributes: Record<string, string | number | boolean> = {}) {
  try {
    if (!getProvider() || !logger) return;
    logger.emit({
      body,
      severityNumber: SEVERITY[level],
      severityText: level.toUpperCase(),
      attributes
    });
  } catch {
    // Logging must never affect the request.
  }
}

/** Flush buffered logs. Call from `after()` so it runs once the response is sent. */
export async function flushLogs() {
  try {
    await getProvider()?.forceFlush();
  } catch {
    // Delivery failures must not surface to the app.
  }
}
