
from typing import TypedDict
from langgraph.graph import StateGraph, END
from .llm_engine import generate_investigation_insights


class InvestigationState(TypedDict, total=False):
    shipment: dict
    concern: str
    risk_level: str
    findings: list
    recommended_actions: list
    approval_required: bool
    final_report: dict


def assess_risk(state: InvestigationState):
    shipment = state.get("shipment", {})
    concern = (state.get("concern") or "").lower()
    status = str(shipment.get("status", "")).lower()
    findings = []

    if status in {
        "delayed", "exception", "failed", "lost",
        "damaged", "cancelled"
    }:
        risk = "HIGH"
        findings.append(f"Shipment status indicates a problem: {status}")
    elif status == "delivered":
        risk = "LOW"
        findings.append("Shipment is marked as delivered.")
    else:
        risk = "MEDIUM"
        findings.append(
            f"Shipment requires monitoring. Current status: {status}"
        )

    if any(word in concern for word in [
        "urgent", "critical", "escalation", "customer complaint"
    ]):
        risk = "HIGH"
        findings.append("Urgent or customer escalation concern detected.")

    if not shipment.get("carrier"):
        findings.append("Carrier information is missing.")

    if not shipment.get("promised_delivery"):
        findings.append("Promised delivery date is unavailable.")

    return {"risk_level": risk, "findings": findings}


def create_action_plan(state: InvestigationState):
    risk = state.get("risk_level", "MEDIUM")

    if risk == "HIGH":
        actions = [
            "Contact the carrier and request an immediate shipment update.",
            "Notify the operations manager about the high-risk shipment.",
            "Evaluate an alternate route or carrier if the delay continues."
        ]
    elif risk == "MEDIUM":
        actions = [
            "Monitor shipment tracking and status changes.",
            "Verify the estimated delivery time with the carrier."
        ]
    else:
        actions = [
            "Verify delivery confirmation.",
            "Record the successful shipment outcome and close the case."
        ]

    return {
        "recommended_actions": actions,
        "approval_required": True
    }


def find_value(data, names):
    """Find a known field in nested external API response data."""
    if isinstance(data, dict):
        for name in names:
            if data.get(name) is not None:
                return data[name]
        for value in data.values():
            found = find_value(value, names)
            if found is not None:
                return found
    elif isinstance(data, list):
        for item in data:
            found = find_value(item, names)
            if found is not None:
                return found
    return None


def is_available(section):
    if not isinstance(section, dict):
        return False
    return str(section.get("status", "")).lower() in {
        "available", "success", "ok"
    }


def generate_report(state: InvestigationState):
    shipment = state.get("shipment", {})
    live = shipment.get("live_context") or {}
    findings = list(state.get("findings", []))

    weather = live.get("weather", {})
    route = live.get("route", {})

    if is_available(weather):
        temperature = find_value(
            weather, ["temperature_2m", "temperature"]
        )
        precipitation = find_value(
            weather, ["precipitation", "precipitation_mm"]
        )
        wind = find_value(
            weather, ["wind_speed_10m", "wind_speed"]
        )
        observed_at = find_value(
            weather, ["time", "observation_time"]
        )

        details = []
        if temperature is not None:
            details.append(f"temperature {temperature}°C")
        if precipitation is not None:
            details.append(f"precipitation {precipitation} mm")
        if wind is not None:
            details.append(f"wind {wind} km/h")

        description = ", ".join(details) if details else (
            "weather data retrieved"
        )
        message = (
            "Live destination weather from Open-Meteo: "
            + description + "."
        )
        if observed_at:
            message += f" Provider observation time: {observed_at}."
        findings.append(message)

    if is_available(route):
        distance = find_value(
            route, ["distance_km", "distance"]
        )
        duration = find_value(
            route, ["duration_minutes", "duration"]
        )

        details = []
        if distance is not None:
            details.append(f"{distance} km")
        if duration is not None:
            details.append(f"{duration} minutes")

        if details:
            findings.append(
                "OSRM route estimate: " + ", ".join(details)
                + ". This is an estimated route, not live traffic."
            )
        else:
            findings.append(
                "OSRM returned a route estimate. It is not live traffic."
            )

    report = {
        "agent": "Operational Genius Shipment Investigation Agent",
        "shipment_id": shipment.get(
            "external_id", shipment.get("id")
        ),
        "risk_level": state.get("risk_level", "MEDIUM"),
        "findings": findings,
        "recommended_actions": state.get(
            "recommended_actions", []
        ),
        "live_context": live,
        "external_context_note": (
            "Weather and route data are supporting external context. "
            "They do not independently determine shipment risk."
        ),
        "approval_required": True,
        "execution_status": "awaiting_human_approval",
        "execution_performed": False
    }

    # Gemini provides additional explanations only.
    # Deterministic risk and approval controls remain authoritative.
    llm_result = generate_investigation_insights(
        shipment=shipment,
        risk_level=report["risk_level"],
        findings=report["findings"],
        recommended_actions=report["recommended_actions"],
        live_context=live
    )

    report["llm_insights"] = llm_result

    # Preserve mandatory human approval and prohibit automatic execution.
    report["approval_required"] = True
    report["execution_status"] = "awaiting_human_approval"
    report["execution_performed"] = False

    # Gemini provides additional explanations only.
    # Deterministic risk and approval controls remain authoritative.
    llm_result = generate_investigation_insights(
        shipment=shipment,
        risk_level=report["risk_level"],
        findings=report["findings"],
        recommended_actions=report["recommended_actions"],
        live_context=live
    )

    report["llm_insights"] = llm_result

    # Preserve mandatory human approval and prohibit automatic execution.
    report["approval_required"] = True
    report["execution_status"] = "awaiting_human_approval"
    report["execution_performed"] = False

    return {"final_report": report}


def build_investigation_graph():
    workflow = StateGraph(InvestigationState)

    workflow.add_node("assess_risk", assess_risk)
    workflow.add_node("create_action_plan", create_action_plan)
    workflow.add_node("generate_report", generate_report)

    workflow.set_entry_point("assess_risk")
    workflow.add_edge("assess_risk", "create_action_plan")
    workflow.add_edge("create_action_plan", "generate_report")
    workflow.add_edge("generate_report", END)

    return workflow.compile()


investigation_graph = build_investigation_graph()


def run_investigation(shipment: dict, concern: str = ""):
    result = investigation_graph.invoke({
        "shipment": shipment,
        "concern": concern
    })
    return result["final_report"]
