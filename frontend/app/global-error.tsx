"use client";

import posthog from "posthog-js";
import NextError from "next/error";
import { useEffect } from "react";

export default function GlobalError({
  error,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    const knownErrorTypes = ["TypeError", "ReferenceError", "RangeError", "SyntaxError"];
    const errorType = knownErrorTypes.includes(error.name) ? error.name : "OtherError";
    posthog.capture("app_global_error_boundary_triggered", { error_type: errorType });
  }, [error]);

  return (
    // global-error must include html and body tags
    <html>
      <body>
        {/* `NextError` is the default Next.js error page component */}
        <NextError statusCode={0} />
      </body>
    </html>
  )
}
