class Support:
    """Opening hours of the support desk."""

    def is_open(self, weekday, hour, minute):
        # Open 9 to 17 on weekdays.
        return weekday < 5 and 9 <= hour <= 17
