
from typing import TypedDict, Any
from langgraph.graph import StateGraph, END

from .rag_engine import search_knowledge


class OperationsState(TypedDict, total=False):
    shipment: dict
    concern: str
    risk: dict
    policy: dict
    carrier: dict
    customer: dict
    final_report: dict


# AGENT 1: Shipment Risk Agent
def risk_agent(state: OperationsState):
    shipment = state["shipment"]
    status = str(shipment.get("status", "")).lower()
    concern = state.get("concern", "").lower()

    high_statuses = {
        "delayed", "exception", "failed",
        "lost", "damaged", "cancelled"
    }

    urgent_words = [
        "urgent", "critical", "escalation",
        "complaint", "emergency"
    ]

    if status in high_statuses or any(
        word in concern for word in urgent_words
    ):
        level = "HIGH"
    elif status == "delivered":
        level = "LOW"
    else:
        level = "MEDIUM"

    return {
        "risk": {
            "agent": "Shipment Risk Agent",
            "risk_level": level,
            "shipment_status": status,
            "reason": (
                "High-risk shipment status or urgent concern detected."
                if level == "HIGH"
                else "Risk assessed using shipment status and concern."
            )
        }
    }


# AGENT 2: Policy Research Agent (RAG)
def policy_agent(state: OperationsState):
    shipment = state["shipment"]

    query = (
        f"What policies apply to a {shipment.get('status')} shipment "
        f"from {shipment.get('origin')} to "
        f"{shipment.get('destination')}? "
        f"What approvals are required?"
    )

    evidence = search_knowledge(query, top_k=5)

    results = []
    for item in evidence:
        results.append({
            "source": item.get("document"),
            "page": item.get("page"),
            "similarity": float(item.get("similarity", 0)),
            "text": item.get("text", "")[:1200]
        })

    return {
        "policy": {
            "agent": "Policy Research Agent",
            "evidence_count": len(results),
            "evidence": results,
            "status": (
                "evidence_found" if results
                else "insufficient_knowledge"
            )
        }
    }


# AGENT 3: Carrier Strategy Agent
def carrier_agent(state: OperationsState):
    shipment = state["shipment"]
    risk = state.get("risk", {}).get("risk_level", "MEDIUM")
    evidence = state.get("policy", {}).get("evidence", [])

    actions = [
        "Contact the assigned carrier.",
        "Request a revised estimated delivery time."
    ]

    if risk == "HIGH":
        actions.append(
            "Escalate the shipment to the operations manager."
        )

    if evidence:
        combined = " ".join(
            item.get("text", "").lower() for item in evidence
        )
        if "alternative route" in combined or "alternate route" in combined:
            actions.append(
                "Evaluate alternative routes or carriers."
            )

    return {
        "carrier": {
            "agent": "Carrier Strategy Agent",
            "assigned_carrier": shipment.get("carrier"),
            "recommended_actions": actions
        }
    }


# AGENT 4: Customer Communication Agent
def customer_agent(state: OperationsState):
    shipment = state["shipment"]
    risk = state.get("risk", {}).get("risk_level", "MEDIUM")

    draft = (
        f"Subject: Shipment update — "
        f"{shipment.get('external_id')}\n\n"
        "Dear Customer,\n\n"
        "We are reviewing the delivery status of your shipment "
        f"from {shipment.get('origin')} to "
        f"{shipment.get('destination')}. "
        "Our operations team is contacting the carrier to obtain "
        "an updated delivery estimate.\n\n"
        "We will share a further update when verified information "
        "becomes available.\n\n"
        "Regards,\nOperations Team"
    )

    return {
        "customer": {
            "agent": "Customer Communication Agent",
            "communication_priority": risk,
            "draft": draft,
            "sent": False
        }
    }


# AGENT 5: Supervisor Agent
def supervisor_agent(state: OperationsState):
    risk = state.get("risk", {})
    policy = state.get("policy", {})
    carrier = state.get("carrier", {})
    customer = state.get("customer", {})

    return {
        "final_report": {
            "shipment_id": state["shipment"].get("external_id"),
            "risk_assessment": risk,
            "policy_research": policy,
            "carrier_strategy": carrier,
            "customer_communication": customer,
            "agents_completed": 5,
            "approval_required": True,
            "execution_performed": False,
            "execution_status": "awaiting_human_approval",
            "overall_status": (
                "evidence_based_recommendation"
                if policy.get("evidence_count", 0) > 0
                else "insufficient_policy_evidence"
            )
        }
    }


# LANGGRAPH: Coordinated multi-agent workflow
workflow = StateGraph(OperationsState)

workflow.add_node("risk_agent", risk_agent)
workflow.add_node("policy_agent", policy_agent)
workflow.add_node("carrier_agent", carrier_agent)
workflow.add_node("customer_agent", customer_agent)
workflow.add_node("supervisor_agent", supervisor_agent)

workflow.set_entry_point("risk_agent")

workflow.add_edge("risk_agent", "policy_agent")
workflow.add_edge("policy_agent", "carrier_agent")
workflow.add_edge("carrier_agent", "customer_agent")
workflow.add_edge("customer_agent", "supervisor_agent")
workflow.add_edge("supervisor_agent", END)

multi_agent_graph = workflow.compile()


def run_multi_agent_investigation(
    shipment: dict,
    concern: str = ""
) -> dict:
    if not shipment or not shipment.get("external_id"):
        raise ValueError("A valid shipment record is required.")

    initial_state = {
        "shipment": shipment,
        "concern": concern
    }

    result = multi_agent_graph.invoke(initial_state)
    return result["final_report"]
