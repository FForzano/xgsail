"""Distance lost in a tack or gybe, from the track alone.

Progress is measured along the bisector of the steady courses before and after
the turn (the wind axis, or its reverse, for a symmetrically sailed
manoeuvre), so no wind source is needed. The loss is the progress the boat
would have made over a fixed window at its settled rate, minus what it made;
negative means the manoeuvre gained ground. The settled rate averages entry and
exit, so a puff or a lull across the window largely cancels out.

Speed and course are integrated rather than differencing positions: the
receiver's velocity is much less noisy than two fixes.
"""

import numpy as np

from .angles import angular_diff, circular_mean, circular_std
from .models import GpsPoint

LEAD_SEC = 3  # the boat starts slowing before the detected turn
ENTRY_SEC = 10  # entry reference, ending where the measurement starts
WINDOW_SEC = 30  # fixed, so manoeuvres are comparable
EXIT_SEC = 8  # tail of the window, which must be on a settled course
MAX_GAP_SEC = 3.0
MAX_COURSE_STD_DEG = 12.0
MIN_ENTRY_SPEED_KTS = 1.5
# Outside this range the bisector says nothing about the wind axis.
MIN_ANGLE_DEG = 20.0
MAX_ANGLE_DEG = 150.0
_KTS_TO_MS = 0.514444


def distance_lost_m(gps: list[GpsPoint], times: np.ndarray, t_start: float) -> "float | None":
    """Metres lost by the manoeuvre starting at ``t_start``; ``None`` when the
    track around it can't support the measurement (gaps, an unsettled course
    before or after, an angle with no usable bisector)."""
    t0 = t_start - LEAD_SEC
    first, last = t0 - ENTRY_SEC, t0 + WINDOW_SEC
    if len(times) == 0 or times[0] > first or times[-1] < last:
        return None

    i0 = int(np.searchsorted(times, first, side="right")) - 1
    i1 = int(np.searchsorted(times, last, side="left")) + 1
    t = times[i0:i1]
    if len(t) < 2 or np.diff(t).max() > MAX_GAP_SEC:
        return None
    courses = np.array([p.heading_deg for p in gps[i0:i1]])
    speeds = np.array([p.speed_kts for p in gps[i0:i1]])

    entry = (t >= first) & (t <= t0)
    leaving = (t >= last - EXIT_SEC) & (t <= last)
    if entry.sum() < 2 or leaving.sum() < 2:
        return None
    if speeds[entry].mean() < MIN_ENTRY_SPEED_KTS:
        return None
    if max(circular_std(courses[entry]), circular_std(courses[leaving])) > MAX_COURSE_STD_DEG:
        return None

    course_in = circular_mean(courses[entry])
    course_out = circular_mean(courses[leaving])
    if not MIN_ANGLE_DEG <= abs(angular_diff(course_out, course_in)) <= MAX_ANGLE_DEG:
        return None
    axis = circular_mean(np.array([course_in, course_out]))

    progress_rate = speeds * _KTS_TO_MS * np.cos(np.radians(courses - axis))
    settled_rate = (progress_rate[entry].mean() + progress_rate[leaving].mean()) / 2
    grid = np.linspace(t0, last, WINDOW_SEC + 1)
    deficit = settled_rate - np.interp(grid, t, progress_rate)
    return float(((deficit[1:] + deficit[:-1]) / 2 * np.diff(grid)).sum())
