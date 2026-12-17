import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const DEFAULT_LATITUDE = 13.0827;
const DEFAULT_LONGITUDE = 80.2707;

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const latitude = Number(url.searchParams.get("latitude") ?? DEFAULT_LATITUDE);
  const longitude = Number(url.searchParams.get("longitude") ?? DEFAULT_LONGITUDE);

  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    return NextResponse.json(
      { detail: "Invalid coordinates" },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const lat = latitude.toFixed(4);
  const lon = longitude.toFixed(4);
  const providerUrl = new URL("https://api.open-meteo.com/v1/forecast");
  providerUrl.searchParams.set("latitude", lat);
  providerUrl.searchParams.set("longitude", lon);
  providerUrl.searchParams.set(
    "current",
    "temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m"
  );
  providerUrl.searchParams.set("timezone", "auto");

  try {
    const response = await fetch(providerUrl, {
      headers: { Accept: "application/json", "User-Agent": "OperationalGenius/1.0 (+https://github.com/Mohamedharriszz/operational-genius)" },
      next: { revalidate: 600 },
      signal: AbortSignal.timeout(8000)
    });

    if (!response.ok) {
      return NextResponse.json(
        {
          detail: `Open-Meteo returned HTTP ${response.status}`,
          provider_status: "unavailable",
          source: "Open-Meteo"
        },
        {
          status: 503,
          headers: { "Cache-Control": "no-store" }
        }
      );
    }

    const data = await response.json();
    if (!data?.current) {
      return NextResponse.json(
        { detail: "Weather data unavailable", provider_status: "unavailable" },
        { status: 502, headers: { "Cache-Control": "no-store" } }
      );
    }

    return NextResponse.json(
      {
        source: "Open-Meteo",
        provider_status: "healthy",
        data_type: "live_external_data",
        retrieved_at: new Date().toISOString(),
        location: { latitude, longitude },
        weather: data.current,
        units: data.current_units ?? {}
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=600, stale-while-revalidate=1800"
        }
      }
    );
  } catch (error) {
    const detail = error instanceof Error && error.name === "TimeoutError"
      ? "Open-Meteo request timed out"
      : "Weather provider could not be reached";
    return NextResponse.json(
      { detail, provider_status: "unavailable", source: "Open-Meteo" },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
}
