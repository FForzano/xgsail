"""Distance lost in a tack/gybe: measured along the bisector of the courses
before and after, against the entry rate, over a fixed window."""

import numpy as np
import pytest

from processing.maneuver_loss import distance_lost_m
from processing.maneuvers import compute_manual_maneuver, detect_maneuvers
from processing.models import GpsPoint, ManeuverType

TURN = 100
# 10 s at 3 kn instead of 6, on a course 45° off the axis.
EXPECTED_LOSS_M = 10 * 3 * 0.514444 * 0.7071


def _track(courses=(45, -45), speed=6.0, slow=3.0, slow_for=10, length=200):
    gps = []
    for i in range(length):
        course = courses[0] if i < TURN else courses[1]
        kts = slow if TURN <= i < TURN + slow_for else speed
        gps.append(GpsPoint(timestamp=float(i), lat=45.0, lon=9.0,
                            speed_kts=kts, heading_deg=course % 360))
    return gps


def _loss(gps, t_start=TURN - 1):
    return distance_lost_m(gps, np.array([p.timestamp for p in gps]), t_start)


def test_speed_dip_is_lost_distance():
    assert _loss(_track()) == pytest.approx(EXPECTED_LOSS_M, abs=0.1)


def test_axis_wraps_around_north():
    assert _loss(_track(courses=(315, 45))) == pytest.approx(EXPECTED_LOSS_M, abs=0.1)


def test_building_breeze_is_not_counted_as_a_gain():
    gps = _track(slow=6.0)
    for i, p in enumerate(gps):
        p.speed_kts += 0.02 * i
    assert abs(_loss(gps)) < 1.5  # against the entry rate alone it reads -4 m


def test_accelerating_through_the_turn_is_a_gain():
    assert _loss(_track(slow=7.0)) < 0


@pytest.mark.parametrize("track", [
    _track(courses=(45, -150)),            # no usable bisector
    _track(courses=(45, 40)),              # not a turn
    _track(speed=1.0, slow=0.5),           # barely moving
    _track(length=TURN + 15),              # track ends inside the window
    _track()[:TURN + 5] + _track()[TURN + 12:],  # GPS gap
], ids=["too-wide", "too-narrow", "stopped", "truncated", "gap"])
def test_unmeasurable(track):
    assert _loss(track) is None


def test_unsettled_exit_is_unmeasurable():
    gps = _track()
    for i in range(TURN + 20, len(gps)):
        gps[i].heading_deg = 315.0 if (i // 3) % 2 else 20.0  # still manoeuvring
    assert _loss(gps) is None


def test_detected_tack_carries_the_loss():
    (tack,) = detect_maneuvers(_track(), None, 0.0)
    assert tack.maneuver_type == ManeuverType.TACK
    assert tack.distance_lost_m == pytest.approx(EXPECTED_LOSS_M, abs=0.1)


@pytest.mark.parametrize("kind, measured", [
    (ManeuverType.TACK, True),
    (ManeuverType.GYBE, True),
    (ManeuverType.COURSE_CHANGE, False),
])
def test_manual_maneuver_loss_depends_on_type(kind, measured):
    m = compute_manual_maneuver(_track(), None, 0.0, None, TURN - 1.0, TURN + 8.0, kind)
    assert (m.distance_lost_m is not None) is measured
