import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "app"))

from ha_bridge import view_attributes  # noqa: E402
from settings import DEFAULT_DOMAINS  # noqa: E402


class ViewAttributesTests(unittest.TestCase):
    def test_media_player_sends_the_track_and_the_volume(self):
        attrs = {"volume_level": 0.4, "media_title": "Teardrop", "media_artist": "Massive Attack",
                 "app_name": "Spotify", "entity_picture": "/api/media_player_proxy/media_player.x?token=secret"}
        out = view_attributes("media_player.living", attrs)
        self.assertEqual(out["volume_level"], 0.4)
        self.assertEqual(out["media_title"], "Teardrop")
        self.assertEqual(out["media_artist"], "Massive Attack")
        self.assertEqual(out["app_name"], "Spotify")

    def test_the_picture_is_a_marker_without_the_token(self):
        attrs = {"entity_picture": "/api/media_player_proxy/media_player.x?token=secret"}
        out = view_attributes("media_player.living", attrs)
        self.assertTrue(out["entity_picture"].startswith("art-"))
        self.assertNotIn("secret", out["entity_picture"])
        other = view_attributes("media_player.living", {"entity_picture": "/api/media_player_proxy/x?token=other"})
        self.assertNotEqual(out["entity_picture"], other["entity_picture"])

    def test_camera_gets_the_marker_and_no_media_attributes(self):
        attrs = {"entity_picture": "/api/camera_proxy/camera.front?token=secret", "volume_level": 1}
        out = view_attributes("camera.front", attrs)
        self.assertTrue(out["entity_picture"].startswith("art-"))
        self.assertNotIn("volume_level", out)

    def test_camera_is_an_allowed_domain_by_default(self):
        self.assertIn("camera", DEFAULT_DOMAINS)


if __name__ == "__main__":
    unittest.main()
