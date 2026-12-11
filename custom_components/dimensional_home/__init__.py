"""Dimensional Home sidebar and private project storage."""

import logging
from pathlib import Path

import voluptuous as vol
from homeassistant.components import frontend, panel_custom, websocket_api
from homeassistant.components.http import StaticPathConfig
from homeassistant.core import callback
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.storage import Store

from .project import InvalidProject, Project, RevisionConflict, validate

_LOGGER = logging.getLogger(__name__)

DOMAIN = "dimensional_home"
STATIC_URL = "/dimensional_home/static/1.1.0"
# Sent to the frontend so open browser tabs notice an update and ask for a reload.
VERSION = STATIC_URL.rsplit("/", 1)[-1]
PANEL_URL = "dimensional-home"
CARD_MODULE = f"{STATIC_URL}/display-card.js"

# Configured from the UI only; YAML configuration is not supported.
CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)


async def async_setup(hass, config):
    """Register the public frontend bundle and authenticated commands."""
    await hass.http.async_register_static_paths(
        [
            StaticPathConfig(STATIC_URL, str(Path(__file__).parent / "frontend"), True),
        ]
    )
    for command in (
        get_project,
        apply_project,
        restore_project,
        subscribe,
        get_drafts,
        save_draft,
        delete_draft,
        validate_project,
        save_view,
    ):
        websocket_api.async_register_command(hass, command)
    return True


async def async_setup_entry(hass, entry):
    """Open the installation-wide project library."""
    store = Store(hass, 1, DOMAIN, private=True)
    project = Project(store, await store.async_load())
    await panel_custom.async_register_panel(
        hass,
        frontend_url_path=PANEL_URL,
        webcomponent_name="dimensional-home-editor",
        sidebar_title="Dimensional Home",
        sidebar_icon="mdi:floor-plan",
        module_url=f"{STATIC_URL}/editor-panel.js",
        require_admin=True,
    )
    hass.data[DOMAIN] = project
    frontend.add_extra_js_url(hass, CARD_MODULE)
    return True


async def async_unload_entry(hass, entry):
    """Remove the editor from the sidebar."""
    frontend.async_remove_panel(hass, PANEL_URL)
    frontend.remove_extra_js_url(hass, CARD_MODULE)
    project = hass.data.pop(DOMAIN)
    project.listeners.clear()
    return True


def _project(hass, connection, msg):
    project = hass.data.get(DOMAIN)
    if project is None:
        connection.send_error(msg["id"], "not_loaded", "Set up Dimensional Home first.")
    return project


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/get",
        vol.Optional("project_id"): str,
        vol.Optional("include_reference_images"): bool,
    }
)
@callback
def get_project(hass, connection, msg):
    if project := _project(hass, connection, msg):
        snapshot = project.snapshot(
            msg.get("project_id"),
            include_reference_images=(
                bool(msg.get("include_reference_images")) and connection.user.is_admin
            ),
        )
        connection.send_result(msg["id"], {**snapshot, "version": VERSION})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/subscribe"})
@callback
def subscribe(hass, connection, msg):
    if not (project := _project(hass, connection, msg)):
        return

    @callback
    def changed(revision):
        connection.send_event(msg["id"], {"revision": revision, "version": VERSION})

    project.listeners.add(changed)
    connection.subscriptions[msg["id"]] = lambda: project.listeners.discard(changed)
    connection.send_result(msg["id"], {"revision": project.revision, "version": VERSION})
    changed(project.revision)


async def _write(hass, connection, msg, *, restore=False):
    if not connection.user.is_admin:
        connection.send_error(
            msg["id"], "unauthorized", "Administrator access is required."
        )
        return
    if not (project := _project(hass, connection, msg)):
        return
    try:
        result = await project.commit(
            msg.get("model"),
            msg["expected_revision"],
            restore=restore,
            project_id=msg.get("project_id"),
            make_default=msg.get("make_default", False),
            owner=connection.user.id,
            draft_revision=msg.get("draft_revision"),
            expected_project_revision=msg.get("expected_project_revision"),
        )
    except RevisionConflict as error:
        connection.send_error(msg["id"], "revision_conflict", str(error))
    except InvalidProject as error:
        connection.send_error(msg["id"], "invalid_project", str(error))
    except OSError:
        _LOGGER.exception("DimensionalHome project could not be saved")
        connection.send_error(
            msg["id"], "storage_error", "The house could not be saved."
        )
    else:
        connection.send_result(msg["id"], result)


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/apply",
        vol.Optional("project_id"): str,
        vol.Required("expected_revision"): vol.All(int, vol.Range(min=0)),
        vol.Required("model"): dict,
        vol.Optional("make_default"): bool,
        vol.Optional("draft_revision"): vol.All(int, vol.Range(min=0)),
        vol.Optional("expected_project_revision"): vol.All(int, vol.Range(min=0)),
    }
)
@websocket_api.async_response
async def apply_project(hass, connection, msg):
    await _write(hass, connection, msg)


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/restore",
        vol.Optional("project_id"): str,
        vol.Required("expected_revision"): vol.All(int, vol.Range(min=0)),
    }
)
@websocket_api.async_response
async def restore_project(hass, connection, msg):
    await _write(hass, connection, msg, restore=True)


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/draft_get",
        vol.Optional("project_id"): str,
    }
)
@websocket_api.require_admin
@callback
def get_drafts(hass, connection, msg):
    if project := _project(hass, connection, msg):
        connection.send_result(
            msg["id"], project.draft_snapshot(connection.user.id, msg.get("project_id"))
        )


async def _draft_write(hass, connection, msg, delete=False):
    if not connection.user.is_admin:
        connection.send_error(
            msg["id"], "unauthorized", "Administrator access is required."
        )
        return
    if not (project := _project(hass, connection, msg)):
        return
    try:
        if delete:
            result = await project.delete_draft(
                connection.user.id, msg["project_id"], msg["expected_revision"]
            )
        else:
            result = await project.save_draft(
                connection.user.id,
                msg["project_id"],
                msg["model"],
                msg["expected_revision"],
                msg["base_revision"],
            )
        connection.send_result(msg["id"], result)
    except RevisionConflict as error:
        connection.send_error(msg["id"], "revision_conflict", str(error))
    except InvalidProject as error:
        connection.send_error(msg["id"], "invalid_project", str(error))
    except OSError:
        _LOGGER.exception("Dimensional Home draft could not be saved")
        connection.send_error(
            msg["id"],
            "storage_error",
            "The draft could not be saved. Export it before closing.",
        )


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/draft_save",
        vol.Required("project_id"): str,
        vol.Required("expected_revision"): vol.All(int, vol.Range(min=0)),
        vol.Required("base_revision"): vol.All(int, vol.Range(min=0)),
        vol.Required("model"): dict,
    }
)
@websocket_api.async_response
async def save_draft(hass, connection, msg):
    await _draft_write(hass, connection, msg)


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/draft_delete",
        vol.Required("project_id"): str,
        vol.Required("expected_revision"): vol.All(int, vol.Range(min=0)),
    }
)
@websocket_api.async_response
async def delete_draft(hass, connection, msg):
    await _draft_write(hass, connection, msg, delete=True)


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/validate",
        vol.Required("model"): dict,
    }
)
@websocket_api.require_admin
@callback
def validate_project(hass, connection, msg):
    try:
        validate(msg["model"])
    except InvalidProject as error:
        connection.send_error(msg["id"], "invalid_project", str(error))
    else:
        connection.send_result(msg["id"], {"valid": True})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/save_view",
        vol.Required("project_id"): str,
        vol.Required("view"): str,
        vol.Required("camera"): vol.Any(None, dict),
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def save_view(hass, connection, msg):
    """Save or clear the camera a dashboard opens with for the house or a floor."""
    if not (project := _project(hass, connection, msg)):
        return
    try:
        result = await project.save_view(msg["project_id"], msg["view"], msg["camera"])
    except InvalidProject as error:
        connection.send_error(msg["id"], "invalid_view", str(error))
    except OSError:
        _LOGGER.exception("Dimensional Home start view could not be saved")
        connection.send_error(
            msg["id"], "storage_error", "The start view could not be saved."
        )
    else:
        connection.send_result(msg["id"], result)
