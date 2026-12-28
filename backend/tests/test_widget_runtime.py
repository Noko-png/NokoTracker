import asyncio
import json
import os
import socket
import ssl
import unittest
from unittest.mock import patch

from fastapi import FastAPI

from app.services.widget_runtime import configured_webhook, send_snapshot, update_widget, widget_lifespan


MODULE = "app.services.widget_runtime"


class WidgetRuntimeTest(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.enterContext(patch.dict(os.environ, {"NOKO_AUTH_MODE": "ingress"}))
        self.options = self.enterContext(patch(f"{MODULE}.ADDON_OPTIONS_PATH"))
        self.settings = {"widget_profile_name": "Lea", "widget_webhook_id": "test-key"}
        self.snapshot = {
            "calories": 1680, "calorie_goal": 2350,
            "protein": 106.5, "protein_goal": 146.88,
            "carbs": 152.8, "carbs_goal": 264.38,
            "fat": 56.0, "fat_goal": 78.33,
            "open_todos": 2, "next_event": "Spätschicht",
            "next_event_at": "2026-12-23T18:30:00+01:00", "next_event_all_day": False,
            "private_extra": "not for Home Assistant",
        }

    def configured(self, **overrides):
        self.options.read_text.return_value = json.dumps({**self.settings, **overrides})
        return configured_webhook()

    def test_widget_is_opt_in_and_only_runs_in_the_add_on(self):
        self.assertIsNone(self.configured(widget_profile_name=""))
        with patch.dict(os.environ, {"NOKO_AUTH_MODE": "local"}):
            self.assertIsNone(self.configured())

    def test_internal_connection_and_https_origin(self):
        internal = self.configured()
        self.assertEqual((internal.host, internal.port, internal.tls), ("homeassistant", 8123, False))
        https = self.configured(widget_ha_url="https://ha.example.test:8123/", widget_timezone="Europe/Vienna")
        self.assertEqual((https.host, https.port, https.tls), ("ha.example.test", 8123, True))
        self.assertEqual(https.timezone, "Europe/Vienna")
        self.assertFalse(https.use_internal_host)
        self.assertFalse(self.configured(widget_ha_use_internal_host=True).use_internal_host)
        self.assertNotIn("test-key", repr(https))

    def test_invalid_destinations_do_not_log_the_webhook_id(self):
        with self.assertLogs("uvicorn.error", "WARNING") as logs:
            for url in (
                "http://ha.example.test:8123", "http://homeassistant:9999",
                "https://ha.example.test/api", "https://user@ha.example.test",
                "https://ha.example.test/?a=b",
            ):
                with self.subTest(url=url):
                    self.assertIsNone(self.configured(widget_ha_url=url))
            self.assertIsNone(self.configured(widget_ha_use_internal_host="false"))
            self.assertIsNone(self.configured(widget_webhook_id="../test-key"))
        self.assertNotIn("test-key", " ".join(logs.output))

    def test_sends_exact_yaml_fields_and_does_not_follow_redirects(self):
        webhook = self.configured(widget_ha_url="https://ha.example.test")
        with patch(f"{MODULE}.http.client.HTTPSConnection") as create_connection:
            client = create_connection.return_value
            client.getresponse.return_value.__enter__.return_value.status = 307
            self.assertEqual(send_snapshot(webhook, self.snapshot), 307)
            create_connection.assert_called_once_with("ha.example.test", None, timeout=5)
            client.request.assert_called_once()
            client.close.assert_called_once()
            self.assertEqual(client.request.call_args.args, ("POST", "/api/webhook/test-key"))
            self.assertEqual(client.request.call_args.kwargs["headers"], {"Content-Type": "application/json"})
            self.assertEqual(json.loads(client.request.call_args.kwargs["body"]), {
                "calories": 1680, "calorie_goal": 2350,
                "protein": 106.5, "protein_goal": 146.88,
                "carbs": 152.8, "carbs_goal": 264.38,
                "fat": 56.0, "fat_goal": 78.33,
                "open_todos": 2, "next_event": "23.12. 18:30 · Spätschicht",
            })

    def test_internal_https_uses_local_address_and_verifies_configured_domain(self):
        webhook = self.configured(
            widget_ha_url="https://ha.example.test:4443",
            widget_ha_use_internal_host=True,
        )
        with (
            patch(f"{MODULE}.socket.create_connection") as connect,
            patch.object(ssl.SSLContext, "wrap_socket", autospec=True) as wrap_socket,
            patch(f"{MODULE}.http.client.HTTPSConnection.getresponse") as response,
        ):
            response.return_value.__enter__.return_value.status = 200
            self.assertEqual(send_snapshot(webhook, self.snapshot), 200)
            connect.assert_called_once_with(("homeassistant", 8123), 5)
            context, raw_socket = wrap_socket.call_args.args
            self.assertIs(raw_socket, connect.return_value)
            self.assertTrue(context.check_hostname)
            self.assertEqual(context.verify_mode, ssl.CERT_REQUIRED)
            self.assertEqual(wrap_socket.call_args.kwargs, {"server_hostname": "ha.example.test"})
            sent_headers = wrap_socket.return_value.sendall.call_args_list[0].args[0]
            self.assertIn(b"Host: ha.example.test:4443\r\n", sent_headers)

            wrap_socket.side_effect = ssl.SSLCertVerificationError
            with self.assertRaises(ssl.SSLCertVerificationError):
                send_snapshot(webhook, self.snapshot)
            connect.return_value.close.assert_called_once_with()

    async def test_reports_distinct_network_failures_without_secrets(self):
        webhook = self.configured()
        with patch(f"{MODULE}.read_snapshot", return_value=self.snapshot):
            for error, description in (
                (socket.gaierror, "aufgelöst"),
                (ConnectionRefusedError, "abgelehnt"),
                (TimeoutError, "Zeitlimit"),
                (ssl.SSLCertVerificationError, "Zertifikat"),
                (ssl.SSLError, "TLS-Verbindungsaufbau"),
            ):
                with self.subTest(error=error), patch(f"{MODULE}.send_snapshot", side_effect=error(webhook.path)):
                    message = await update_widget(webhook)
                    self.assertIn(description, message)
                    self.assertNotIn("test-key", message)

    async def test_only_sends_data_for_a_found_profile(self):
        webhook = self.configured()
        with (
            patch(f"{MODULE}.SessionLocal") as session,
            patch(f"{MODULE}.read_widget_snapshot", side_effect=[None, self.snapshot]) as read,
            patch(f"{MODULE}.send_snapshot", return_value=200) as send,
        ):
            self.assertIn("Profil", await update_widget(webhook))
            send.assert_not_called()
            self.assertIsNone(await update_widget(webhook))
            self.assertEqual(read.call_args.args, (session.return_value.__enter__.return_value, "Lea", "Europe/Berlin"))
            send.assert_called_once_with(webhook, self.snapshot)

    async def test_lifespan_updates_immediately_and_stops_on_exit(self):
        webhook = self.configured()
        updated = asyncio.Event()

        async def record_update(settings):
            self.assertEqual(settings, webhook)
            updated.set()

        with patch(f"{MODULE}.update_widget", side_effect=record_update) as update:
            async with widget_lifespan(FastAPI()):
                await asyncio.wait_for(updated.wait(), timeout=2)
            update.assert_awaited_once_with(webhook)


if __name__ == "__main__":
    unittest.main()
