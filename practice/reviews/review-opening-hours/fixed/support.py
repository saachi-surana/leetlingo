class Support:
    """Opening hours of the support desk."""

    def is_open(self, weekday, hour, minute):
        # Open 9:00 to 16:59 on weekdays.
        return weekday < 5 and 9 <= hour < 17
