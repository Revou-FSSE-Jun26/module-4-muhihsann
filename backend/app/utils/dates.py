"""Date helpers shared by analytics, stats, and time tracking."""
from datetime import timedelta


def week_start(now):
    """Monday 00:00 UTC of the ISO week that contains `now` (R11.2, R22.1)."""
    monday = now - timedelta(days=now.weekday())
    return monday.replace(hour=0, minute=0, second=0, microsecond=0)
