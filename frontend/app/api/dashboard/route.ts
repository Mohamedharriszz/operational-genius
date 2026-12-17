import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const base = process.env.NEXT_PUBLIC_API_URL?.replace(/\\/+$/, "");
  if (!base) {
    return NextResponse.json({ error: "Backend URL is not configured." }, { status: 503 });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const [summaryResponse, shipmentsResponse] = await Promise.all([
      fetch(`${base}/api/v1/shipments/summary`, { cache: "no-store", signal: controller.signal }),
      fetch(`${base}/api/v1/shipments?limit=10`, { cache: "no-store", signal: controller.signal })
    ]);

    if (!summaryResponse.ok || !shipmentsResponse.ok) {
      return NextResponse.json(
        { error: "Backend could not provide dashboard shipment data." },
        { status: 502 }
      );
    }

    const [summary, shipmentPayload] = await Promise.all([
      summaryResponse.json(),
      shipmentsResponse.json()
    ]);
    return NextResponse.json(
      { summary, shipments: Array.isArray(shipmentPayload.shipments) ? shipmentPayload.shipments : [] },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "AbortError";
    return NextResponse.json(
      { error: timedOut ? "Dashboard backend request timed out." : "Could not reach the shipment backend." },
      { status: timedOut ? 504 : 502 }
    );
  } finally {
    clearTimeout(timeout);
  }
}
