import logging
from typing import Any, Dict, List, Optional

import httpx

from app.core.config import get_settings

logger = logging.getLogger(__name__)


def _headers() -> Dict[str, str]:
    settings = get_settings()
    return {
        "x-api-key": settings.bey_api_key.strip(),
        "Content-Type": "application/json",
    }


async def create_managed_agent(
    *,
    name: str,
    system_prompt: str,
    greeting: str,
    max_session_length_minutes: int = 15,
) -> Dict[str, Any]:
    """
    Path A: Create a dynamic Beyond Presence Managed Agent via REST API.
    Returns dict with keys: ok, agent_id, embed_url, error.
    """
    settings = get_settings()
    if not settings.beyond_presence_configured:
        return {
            "ok": False,
            "agent_id": None,
            "embed_url": None,
            "error": "Beyond Presence API key or Avatar ID is not configured in backend/.env.",
        }

    base_url = settings.bey_base_url.rstrip("/")
    payload = {
        "name": name[:80],
        "avatar_id": settings.bey_avatar_id.strip(),
        "system_prompt": system_prompt,
        "greeting": greeting,
        "language": "en",
        "max_session_length_minutes": max(1, min(30, max_session_length_minutes)),
    }

    minimal_payload = {
        "avatar_id": settings.bey_avatar_id.strip(),
        "system_prompt": system_prompt,
        "greeting": greeting,
    }
    last_error = "Unknown Beyond Presence error."
    async with httpx.AsyncClient(timeout=20.0) as client:
        for path in ("/v1/agents", "/v1/agent"):
            url = f"{base_url}{path}"
            try:
                # Retry once with fewer fields when the API rejects optional fields.
                for candidate in (payload, minimal_payload):
                    resp = await client.post(url, headers=_headers(), json=candidate)
                    if resp.status_code in (200, 201):
                        data = resp.json()
                        agent_id = data.get("id") or data.get("agent_id")
                        if agent_id:
                            embed_url = data.get("url") or f"https://bey.chat/{agent_id}"
                            return {
                                "ok": True,
                                "agent_id": agent_id,
                                "embed_url": embed_url,
                                "raw": data,
                                "error": None,
                            }
                    if candidate is payload and resp.status_code in (400, 422):
                        continue
                    break

                last_error = f"{path} returned {resp.status_code}: {resp.text[:250]}"
                if resp.status_code in (400, 422, 404) or candidate is minimal_payload:
                    continue
                break
            except httpx.RequestError as exc:
                last_error = f"Network error calling Beyond Presence: {exc}"
                logger.warning(last_error)

    return {
        "ok": False,
        "agent_id": None,
        "embed_url": None,
        "error": last_error,
    }


async def fetch_latest_transcript_for_agent(agent_id: str) -> tuple[Optional[str], List[Dict[str, Any]]]:
    """
    Attempt to retrieve the latest conversation transcript from Beyond Presence API.
    Gracefully returns (None, []) if the plan/endpoint doesn't expose message history yet.
    """
    settings = get_settings()
    if not settings.beyond_presence_configured or not agent_id:
        return None, []

    base_url = settings.bey_base_url.rstrip("/")
    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.get(
                f"{base_url}/v1/conversations",
                headers=_headers(),
                params={"agent_id": agent_id},
            )
            if resp.status_code != 200:
                return None, []

            payload = resp.json()
            items = payload.get("data") if isinstance(payload, dict) else payload
            if not isinstance(items, list) or not items:
                return None, []

            # Pick the most recent conversation matching this agent
            matching = [c for c in items if isinstance(c, dict) and c.get("agent_id") in (agent_id, None)]
            latest = matching[0] if matching else items[0]
            conv_id = latest.get("id")
            if not conv_id:
                return None, []

            transcript = _normalize_messages(latest.get("messages") or latest.get("transcript"))
            if transcript:
                return conv_id, transcript

            for detail_path in (
                f"/v1/conversations/{conv_id}",
                f"/v1/conversations/{conv_id}/messages",
            ):
                d_resp = await client.get(f"{base_url}{detail_path}", headers=_headers())
                if d_resp.status_code == 200:
                    d_data = d_resp.json()
                    raw_msgs = None
                    if isinstance(d_data, list):
                        raw_msgs = d_data
                    elif isinstance(d_data, dict):
                        raw_msgs = d_data.get("messages") or d_data.get("transcript") or d_data.get("data")
                    normalized = _normalize_messages(raw_msgs)
                    if normalized:
                        return conv_id, normalized

            return conv_id, []
    except Exception as exc:
        logger.warning("Could not fetch Beyond Presence transcript for %s: %s", agent_id, exc)
        return None, []


def _normalize_messages(raw: Any) -> List[Dict[str, Any]]:
    if not raw or not isinstance(raw, list):
        return []
    out: List[Dict[str, Any]] = []
    for item in raw:
        if not isinstance(item, dict):
            continue
        role_raw = str(item.get("role") or item.get("sender") or item.get("speaker") or "").lower()
        content = str(item.get("content") or item.get("text") or item.get("message") or "").strip()
        if not content:
            continue
        role = "user" if role_raw in ("user", "candidate", "human", "participant") else "assistant"
        out.append(
            {
                "role": role,
                "content": content,
                "timestamp": item.get("timestamp") or item.get("created_at"),
            }
        )
    return out
