import json

ALLOWED_ACTIONS = {
    "notify_carrier",
    "escalate_operations"
}

def execute_demo_action(action_type, shipment_id):
    """
    Safe demonstration only.
    No real carrier message or external business action is sent.
    """

    if action_type not in ALLOWED_ACTIONS:
        raise ValueError("Action type is not permitted.")

    if action_type == "notify_carrier":
        return {
            "success": True,
            "mode": "simulation",
            "action": action_type,
            "shipment_id": shipment_id,
            "message": "Simulated carrier notification recorded."
        }

    if action_type == "escalate_operations":
        return {
            "success": True,
            "mode": "simulation",
            "action": action_type,
            "shipment_id": shipment_id,
            "message": "Simulated operations escalation recorded."
        }

    raise ValueError("Unsupported action.")
