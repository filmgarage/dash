"""Sensor names that cannot clash, renamed screens, long sensor states, settings that apply at once, and limits."""
import asyncio
import os
import re
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "app"))

import page_sensors  # noqa: E402
from app_keys import OPTIONS  # noqa: E402
from settings import APP_VERSION  # noqa: E402
from web_common import MAX_SCREENS, is_allowed  # noqa: E402
import test_api as api_tests  # noqa: E402  (module import: its test classes are not collected twice)
from test_page_sensors import FakeHa  # noqa: E402

INGRESS = api_tests.INGRESS
HTML = {"html": "<html></html>"}


class ReviewApiTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        await api_tests.ApiTests.asyncSetUp(self)

    async def asyncTearDown(self):
        await api_tests.ApiTests.asyncTearDown(self)

    publish_screen_layout = api_tests.ApiTests.publish_screen_layout

    async def save_screen(self, **body):
        return await self.editor.post("/api/screen_save", headers=INGRESS, json=body)

    def sensor_writes(self, entity_id):
        return [call[2] for call in self.ha.calls if call[0] == "set_state" and call[1] == entity_id]

    async def test_names_that_give_the_same_sensor_are_refused(self):
        self.assertEqual((await self.save_screen(name="Living Room", type="manual")).status, 200)
        clash = await self.save_screen(name="living-room", type="manual")
        self.assertEqual(clash.status, 409)
        self.assertIn("screen Living Room", (await clash.json())["error"])

    async def test_a_screen_may_change_only_the_case_of_its_own_name(self):
        den = (await (await self.save_screen(name="Den", type="manual")).json())["screen"]["id"]
        self.assertEqual((await self.save_screen(id=den, name="den")).status, 200)

    async def test_page_paths_that_give_the_same_sensor_are_refused(self):
        first = await self.editor.post("/api/publish_save?path=a/b_c", json=HTML, headers=INGRESS)
        self.assertEqual(first.status, 200)
        clash = await self.editor.post("/api/publish_save?path=a_b/c", json=HTML, headers=INGRESS)
        self.assertEqual(clash.status, 409)
        again = await self.editor.post("/api/publish_save?path=a/b_c", json=HTML, headers=INGRESS)
        self.assertEqual(again.status, 200)  # publishing the same page again is fine

    async def test_a_page_path_cannot_take_the_sensor_of_a_screen(self):
        self.assertEqual((await self.save_screen(name="Hall", type="manual")).status, 200)
        clash = await self.editor.post("/api/publish_save?path=screen/hall", json=HTML, headers=INGRESS)
        self.assertEqual(clash.status, 409)

    async def test_a_rename_marks_the_old_sensor_removed(self):
        den = (await (await self.save_screen(name="Den", type="manual")).json())["screen"]["id"]
        self.assertEqual((await self.save_screen(id=den, name="Study")).status, 200)
        self.assertEqual(self.sensor_writes("sensor.dash_screen_den")[-1], "removed")
        self.assertNotEqual(self.sensor_writes("sensor.dash_screen_study")[-1], "removed")

    async def test_an_excluded_entity_stops_reaching_screens_at_once(self):
        self.active.allowed = lambda entity_id: is_allowed(self.editor.app[OPTIONS], entity_id)
        self.publish_screen_layout()
        self.active.set_page("kitchen/morning", self.store.published_entities(["kitchen", "morning"]))
        auth = {"Authorization": f"Bearer {api_tests.TOKEN}"}
        before = await (await self.screen.get("/states", headers=auth)).json()
        self.assertIn("light.kitchen", before["states"])

        saved = await self.editor.post("/api/settings", json={"exclude_entities": ["light.kitchen"]}, headers=INGRESS)
        self.assertEqual(saved.status, 200)
        self.assertNotIn("light.kitchen", self.active.entities)
        after = await (await self.screen.get("/states", headers=auth)).json()
        self.assertNotIn("light.kitchen", after["states"])

        await self.editor.post("/api/settings", json={"exclude_entities": []}, headers=INGRESS)
        self.assertIn("light.kitchen", self.active.entities)  # allowed again: monitored again

    async def test_a_group_with_screen_ids_that_are_not_text_is_refused(self):
        resp = await self.editor.post("/api/group_save", headers=INGRESS, json={"name": "Up", "screens": [["x"]]})
        self.assertEqual(resp.status, 400)

    async def test_channels_waiting_for_their_auth_message_are_limited(self):
        self.hub.authenticating = MAX_SCREENS
        async with self.screen.ws_connect("/ws") as ws:
            await ws.receive()
            self.assertEqual(ws.close_code, 1013)


class LongStateTests(unittest.TestCase):
    def test_a_url_over_the_state_limit_goes_to_the_url_attribute(self):
        ha = FakeHa()
        url = page_sensors.screen_url("192.168.100.100", "/".join(["x" * 64] * 4), "autotoken_abc")
        self.assertGreater(len(url), page_sensors.MAX_STATE_LENGTH)
        self.assertTrue(asyncio.run(page_sensors._write(ha, "sensor.dash_screen_x", url, {"kind": "screen"})))
        _entity, state, attributes = ha.written[-1]
        self.assertEqual(state, page_sensors.LONG_STATE)
        self.assertEqual(attributes["url"], url)

    def test_a_short_url_stays_the_state(self):
        ha = FakeHa()
        asyncio.run(page_sensors._write(ha, "sensor.dash_x", "http://10.0.0.1:8092/dash/x.html", {}))
        self.assertEqual(ha.written[-1][1], "http://10.0.0.1:8092/dash/x.html")
        self.assertNotIn("url", ha.written[-1][2])


class VersionTests(unittest.TestCase):
    def test_config_yaml_and_the_app_report_the_same_version(self):
        config = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "config.yaml")
        with open(config, encoding="utf-8") as f:
            version = re.search(r'^version:\s*"?([^"\n]+)"?', f.read(), re.M).group(1)
        self.assertEqual(version, APP_VERSION)


if __name__ == "__main__":
    unittest.main()
