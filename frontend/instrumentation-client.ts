import posthog from "posthog-js";

 // Leave missing tokens unset and leave the client uninitialized rather than passing an empty or placeholder key.
const rawToken = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;
const token = rawToken?.trim();
const configuredHost = process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim() || "https://eu.i.posthog.com";
const uiHost = configuredHost.replace(".i.posthog.com", ".posthog.com");

if (token) {
  posthog.init(token, {
    api_host: "/ingest",
    ui_host: uiHost,
    defaults: "2026-08-30",
    // Avoid broad DOM capture and session replay on operational screens.
    autocapture: false,
    disable_session_recording: true,
    // Exception reporting is handled explicitly by the global error boundary.
    capture_exceptions: false,
    debug: process.env.NODE_ENV === "development",
  });
} else if (process.env.NODE_ENV === "development") {
  console.error("NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN is missing; PostHog client analytics are disabled.");
}
