"""Send the widget snapshot to the configured Home Assistant webhook."""

import asyncio
import http.client
import json
import logging
import os
import re
import socket
import ssl
from contextlib import asynccontextmanager, suppress
from dataclasses import dataclass, field
from datetime import datetime
from pathlib import Path
from urllib.parse import urlsplit
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from fastapi import FastAPI

from ..database import SessionLocal
from .widget_snapshot import read_widget_snapshot


ADDON_OPTIONS_PATH = Path("/data/options.json")
INTERNAL_HA_HOST = "homeassistant"
INTERNAL_HA_PORT = 8123
INTERNAL_HOME_ASSISTANT = f"http://{INTERNAL_HA_HOST}:{INTERNAL_HA_PORT}"
CONNECT_TIMEOUT = 5
REFRESH_SECONDS = 30
logger = logging.getLogger("uvicorn.error")


@dataclass(frozen=True)
class WidgetWebhook:
    host: str
    port: int | None
    tls: bool
    path: str = field(repr=False)
    profile_name: str
    timezone: str
    use_internal_host: bool = False


class InternalWidgetHTTPSConnection(http.client.HTTPSConnection):
    def __init__(self, host: str, port: int | None):
        self.tls_context = ssl.create_default_context()
        super().__init__(host, port, timeout=CONNECT_TIMEOUT, context=self.tls_context)

    def connect(self) -> None:
        # Use the internal TCP address and verify TLS against the configured URL.
        sock = socket.create_connection((INTERNAL_HA_HOST, INTERNAL_HA_PORT), self.timeout)
        try:
            self.sock = self.tls_context.wrap_socket(sock, server_hostname=self.host)
        except BaseException:
            sock.close()
            raise


def configured_webhook() -> WidgetWebhook | None:
    if os.getenv("NOKO_AUTH_MODE") != "ingress":
        return None

    try:
        options = json.loads(ADDON_OPTIONS_PATH.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None
    if not isinstance(options, dict):
        return None

    profile = options.get("widget_profile_name", "")
    if not isinstance(profile, str) or not profile.strip():
        return None

    webhook_id = options.get("widget_webhook_id", "")
    if not isinstance(webhook_id, str) or not re.fullmatch(r"[a-zA-Z0-9_-]{1,256}", webhook_id.strip()):
        logger.warning("Android-Widget: Bitte eine gültige widget_webhook_id eintragen.")
        return None

    timezone = options.get("widget_timezone", "Europe/Berlin")
    try:
        ZoneInfo(timezone)
    except (ValueError, TypeError, ZoneInfoNotFoundError):
        logger.warning("Android-Widget: widget_timezone enthält keine gültige Zeitzone.")
        return None

    origin = options.get("widget_ha_url", INTERNAL_HOME_ASSISTANT)
    try:
        if not isinstance(origin, str):
            raise ValueError
        origin = origin.strip()
        address = urlsplit(origin)
        host, port = address.hostname, address.port
        tls = address.scheme == "https"
        if (
            (not tls and origin.rstrip("/") != INTERNAL_HOME_ASSISTANT)
            or not host or address.username is not None
            or address.path not in {"", "/"} or address.netloc.endswith(":") or port == 0
            or any(char.isspace() or ord(char) < 32 or ord(char) == 127 or char in "?#\\" for char in origin)
        ):
            raise ValueError
    except ValueError:
        logger.warning("Android-Widget: widget_ha_url erwartet eine HTTPS-Adresse ohne Pfad oder http://homeassistant:8123.")
        return None

    use_internal_host = options.get("widget_ha_use_internal_host", False)
    if not isinstance(use_internal_host, bool):
        logger.warning("Android-Widget: widget_ha_use_internal_host erwartet true oder false.")
        return None

    return WidgetWebhook(
        host, port, tls, f"/api/webhook/{webhook_id.strip()}", profile.strip(), timezone,
        use_internal_host=tls and use_internal_host,
    )


def send_snapshot(webhook: WidgetWebhook, snapshot: dict) -> int:
    event = snapshot["next_event"]
    if event:
        start = datetime.fromisoformat(snapshot["next_event_at"])
        when = start.strftime("%d.%m. ganztägig" if snapshot["next_event_all_day"] else "%d.%m. %H:%M")
        event = f"{when} · {event}"
    payload = json.dumps({
        "calories": snapshot["calories"],
        "calorie_goal": snapshot["calorie_goal"],
        "protein": snapshot["protein"],
        "protein_goal": snapshot["protein_goal"],
        "carbs": snapshot["carbs"],
        "carbs_goal": snapshot["carbs_goal"],
        "fat": snapshot["fat"],
        "fat_goal": snapshot["fat_goal"],
        # Older Home Assistant sensors still reference this attribute in their templates.
        "open_todos": snapshot["open_todos"],
        "next_event": event,
    }, ensure_ascii=False, allow_nan=False).encode("utf-8")

    # http.client connects directly, checks HTTPS certificates and follows no redirects.
    if webhook.use_internal_host:
        connection = InternalWidgetHTTPSConnection(webhook.host, webhook.port)
    else:
        connection_type = http.client.HTTPSConnection if webhook.tls else http.client.HTTPConnection
        connection = connection_type(webhook.host, webhook.port, timeout=CONNECT_TIMEOUT)
    try:
        connection.request("POST", webhook.path, body=payload, headers={"Content-Type": "application/json"})
        with connection.getresponse() as response:
            return response.status
    finally:
        connection.close()


def read_snapshot(webhook: WidgetWebhook) -> dict | None:
    with SessionLocal() as db:
        return read_widget_snapshot(db, webhook.profile_name, webhook.timezone)


async def update_widget(webhook: WidgetWebhook) -> str | None:
    try:
        snapshot = await asyncio.to_thread(read_snapshot, webhook)
    except Exception:
        return "Widget-Daten konnten nicht gelesen werden."
    if snapshot is None:
        return "Das Widget-Profil wurde nicht gefunden. Prüfe widget_profile_name."

    try:
        status = await asyncio.to_thread(send_snapshot, webhook, snapshot)
    except ssl.SSLCertVerificationError:
        return "Das HTTPS-Zertifikat von Home Assistant konnte nicht geprüft werden. Prüfe Gültigkeit und Domain in widget_ha_url."
    except ssl.SSLError:
        return "TLS-Verbindungsaufbau fehlgeschlagen. Prüfe, ob Home Assistant am gewählten Ziel HTTPS anbietet."
    except socket.gaierror:
        return "Die HA-Adresse konnte nicht aufgelöst werden. Prüfe widget_ha_url und die DNS-Einstellungen."
    except ConnectionRefusedError:
        return "Home Assistant hat die Verbindung abgelehnt. Prüfe Adresse und Port in widget_ha_url."
    except TimeoutError:
        return "Die Verbindung zu Home Assistant hat das Zeitlimit erreicht. Prüfe den Netzwerkweg vom Add-on zu Home Assistant."
    except (OSError, ValueError, http.client.HTTPException):
        return "Home Assistant ist über widget_ha_url nicht erreichbar. Prüfe die Adresse und HTTPS-Verbindung."
    if not 200 <= status < 300:
        return f"Home Assistant hat den Webhook mit HTTP {status} beantwortet. Prüfe Adresse und Webhook-Konfiguration."
    return None


async def update_widget_periodically(webhook: WidgetWebhook) -> None:
    previous_error = ""
    while True:
        error = await update_widget(webhook)
        if error != previous_error:
            if error is None:
                logger.info("Android-Widget: Home Assistant hat den Webhook-POST mit HTTP 2xx beantwortet.")
            else:
                logger.warning("Android-Widget: %s", error)
            previous_error = error
        await asyncio.sleep(REFRESH_SECONDS)


@asynccontextmanager
async def widget_lifespan(_app: FastAPI):
    webhook = configured_webhook()
    task = asyncio.create_task(update_widget_periodically(webhook)) if webhook else None
    try:
        yield
    finally:
        if task is not None:
            task.cancel()
            with suppress(asyncio.CancelledError):
                await task
