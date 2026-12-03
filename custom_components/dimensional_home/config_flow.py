"""Set up the Dimensional Home editor."""

from homeassistant import config_entries

from . import DOMAIN


class DimensionalHomeConfigFlow(config_entries.ConfigFlow, domain=DOMAIN):
    """Create the installation's shared house."""

    VERSION = 1

    async def async_step_user(self, user_input=None):
        if self._async_current_entries():
            return self.async_abort(reason="single_instance_allowed")
        return self.async_create_entry(title="Dimensional Home", data={})
