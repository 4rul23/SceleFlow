"""SSO UI CAS 2.0 authentication helpers and direct credential flow."""

from __future__ import annotations

import html
import os
import re
import xml.etree.ElementTree as ET
from typing import Any
from urllib.parse import parse_qsl, quote, unquote, urlencode, urljoin, urlparse, urlunparse

import httpx
from bs4 import BeautifulSoup

SSO_SESSION_COOKIE_NAME = "sceleflow_session"
SSO_SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000
CAS_DIRECT_TIMEOUT_SECONDS = 8.0
CAS_VALIDATE_TIMEOUT_SECONDS = 15.0


def get_sso_config() -> dict[str, str]:
    """Read CAS base URL, app origin, and callback URL from environment variables."""
    raw_cas = os.environ.get("SSO_CAS_BASE_URL")
    cas_base_url = (
        raw_cas if raw_cas is not None else "https://sso.ui.ac.id/cas2"
    ).rstrip("/")

    raw_origin = os.environ.get("APP_ORIGIN")
    if raw_origin is None:
        raw_origin = os.environ.get("CORS_ORIGIN")
    app_origin = (
        raw_origin if raw_origin is not None else "http://localhost:5173"
    ).rstrip("/")

    raw_callback = os.environ.get("SSO_CALLBACK_URL")
    callback_url = (
        raw_callback
        if raw_callback is not None
        else f"{app_origin}/api/auth/sso/callback"
    ).strip()

    return {
        "casBaseUrl": cas_base_url,
        "appOrigin": app_origin,
        "callbackUrl": callback_url,
    }


def sanitize_next_path(raw: str | None) -> str:
    """Ensure redirect targets stay strictly relative to the application origin."""
    if not raw:
        return "/"
    trimmed = raw.strip()
    if (
        not trimmed.startswith("/")
        or trimmed.startswith("//")
        or "\\" in trimmed
        or re.search(r"[\r\n]", trimmed)
    ):
        return "/"
    return trimmed


def get_initials(full_name: str, username: str) -> str:
    """Compute two-letter uppercase initials from full name or username."""
    words = [w for w in full_name.strip().split() if w]
    if len(words) >= 2:
        return f"{words[0][0]}{words[1][0]}".upper()
    if len(words) == 1 and len(words[0]) >= 2:
        return words[0][:2].upper()
    clean_user = username.strip()
    if len(clean_user) >= 2:
        return clean_user[:2].upper()
    return "UI"


def build_service_url(callback_base: str, next_path: str) -> str:
    """Append a non-root `next` query parameter onto the CAS callback URL."""
    parsed = urlparse(callback_base)
    if next_path and next_path != "/":
        params = dict(parse_qsl(parsed.query, keep_blank_values=True))
        params["next"] = next_path
        parsed = parsed._replace(query=urlencode(params))
    return urlunparse(parsed)


def build_sso_login_url(service_url: str) -> str:
    """Build the CAS `/login` redirect URL for the given service URL."""
    cas_base_url = get_sso_config()["casBaseUrl"]
    return f"{cas_base_url}/login?service={quote(service_url, safe='')}"


def build_sso_logout_url(return_url: str) -> str:
    """Build the CAS `/logout` URL returning to `return_url`."""
    cas_base_url = get_sso_config()["casBaseUrl"]
    return f"{cas_base_url}/logout?url={quote(return_url, safe='')}"


def _decode_xml_entities(text: str) -> str:
    return html.unescape(text).strip()


def _local_tag_name(tag: str) -> str:
    if "}" in tag:
        return tag.rsplit("}", 1)[1].lower()
    if ":" in tag:
        return tag.rsplit(":", 1)[1].lower()
    return tag.lower()


def _find_first_by_local_name(
    root: ET.Element, target_name: str
) -> ET.Element | None:
    target = target_name.lower()
    for elem in root.iter():
        if _local_tag_name(elem.tag) == target:
            return elem
    return None


def _extract_elem_text(
    parent: ET.Element, target_name: str
) -> str | None:
    elem = _find_first_by_local_name(parent, target_name)
    if elem is None:
        return None
    raw_text = "".join(elem.itertext())
    decoded = _decode_xml_entities(raw_text)
    return decoded if decoded else None


def _extract_xml_tag_regex(xml: str, tag_name: str) -> str | None:
    pattern = re.compile(
        rf"<(?:[a-zA-Z0-9_-]+:)?{re.escape(tag_name)}\b[^>]*>([\s\S]*?)</(?:[a-zA-Z0-9_-]+:)?{re.escape(tag_name)}>",
        re.IGNORECASE,
    )
    match = pattern.search(xml)
    if not match:
        return None
    decoded = _decode_xml_entities(match.group(1))
    return decoded if decoded else None


def _parse_cas_validate_xml_regex(xml: str) -> dict[str, Any]:
    failure_match = re.search(
        r"<(?:[a-zA-Z0-9_-]+:)?authenticationFailure\b([^>]*)>([\s\S]*?)</(?:[a-zA-Z0-9_-]+:)?authenticationFailure>",
        xml,
        re.IGNORECASE,
    )
    if failure_match:
        code_match = re.search(
            r'code=["\']([^"\']+)["\']', failure_match.group(1), re.IGNORECASE
        )
        message = _decode_xml_entities(failure_match.group(2))
        return {
            "ok": False,
            "code": code_match.group(1) if code_match else "AUTHENTICATION_FAILED",
            "message": message or "Validasi tiket SSO UI ditolak oleh server CAS.",
        }

    success_block = _extract_xml_tag_regex(xml, "authenticationSuccess")
    if not success_block:
        return {
            "ok": False,
            "code": "INVALID_RESPONSE",
            "message": "Respons XML dari server SSO UI tidak dikenali.",
        }

    user = _extract_xml_tag_regex(success_block, "user")
    if not user:
        return {
            "ok": False,
            "code": "MISSING_USER",
            "message": "Username SSO UI tidak ditemukan pada respons CAS.",
        }

    attributes_block = (
        _extract_xml_tag_regex(success_block, "attributes") or success_block
    )

    return {
        "ok": True,
        "user": user,
        "nama": (
            _extract_xml_tag_regex(attributes_block, "nama")
            or _extract_xml_tag_regex(attributes_block, "ldap_cn")
        ),
        "npm": _extract_xml_tag_regex(attributes_block, "npm"),
        "kdOrg": _extract_xml_tag_regex(attributes_block, "kd_org"),
        "role": (
            _extract_xml_tag_regex(attributes_block, "peran_user")
            or _extract_xml_tag_regex(attributes_block, "peran")
        ),
        "faculty": _extract_xml_tag_regex(attributes_block, "fakultas"),
        "studyProgram": _extract_xml_tag_regex(attributes_block, "study_program"),
    }


def parse_cas_validate_xml(xml: str) -> dict[str, Any]:
    """Parse CAS 2.0 `/serviceValidate` XML response into a normalized result dict."""
    try:
        root = ET.fromstring(xml)
    except ET.ParseError:
        return _parse_cas_validate_xml_regex(xml)

    failure_elem = _find_first_by_local_name(root, "authenticationFailure")
    if failure_elem is not None:
        code = None
        for attr_key, attr_val in failure_elem.attrib.items():
            if attr_key.lower() == "code":
                code = attr_val
                break
        message = _decode_xml_entities("".join(failure_elem.itertext()))
        return {
            "ok": False,
            "code": code or "AUTHENTICATION_FAILED",
            "message": message or "Validasi tiket SSO UI ditolak oleh server CAS.",
        }

    success_elem = _find_first_by_local_name(root, "authenticationSuccess")
    if success_elem is None:
        return {
            "ok": False,
            "code": "INVALID_RESPONSE",
            "message": "Respons XML dari server SSO UI tidak dikenali.",
        }

    user = _extract_elem_text(success_elem, "user")
    if not user:
        return {
            "ok": False,
            "code": "MISSING_USER",
            "message": "Username SSO UI tidak ditemukan pada respons CAS.",
        }

    attrs_elem = (
        _find_first_by_local_name(success_elem, "attributes") or success_elem
    )

    return {
        "ok": True,
        "user": user,
        "nama": (
            _extract_elem_text(attrs_elem, "nama")
            or _extract_elem_text(attrs_elem, "ldap_cn")
        ),
        "npm": _extract_elem_text(attrs_elem, "npm"),
        "kdOrg": _extract_elem_text(attrs_elem, "kd_org"),
        "role": (
            _extract_elem_text(attrs_elem, "peran_user")
            or _extract_elem_text(attrs_elem, "peran")
        ),
        "faculty": _extract_elem_text(attrs_elem, "fakultas"),
        "studyProgram": _extract_elem_text(attrs_elem, "study_program"),
    }


async def validate_cas_ticket(
    ticket: str, service_url: str
) -> dict[str, Any]:
    """Validate a CAS service ticket against `/serviceValidate`."""
    cas_base_url = get_sso_config()["casBaseUrl"]
    validate_url = (
        f"{cas_base_url}/serviceValidate"
        f"?service={quote(service_url, safe='')}"
        f"&ticket={quote(ticket, safe='')}"
    )

    async with httpx.AsyncClient(timeout=CAS_VALIDATE_TIMEOUT_SECONDS) as client:
        response = await client.get(
            validate_url,
            headers={"Accept": "application/xml, text/xml"},
        )

    if not response.is_success:
        return {
            "ok": False,
            "code": f"HTTP_{response.status_code}",
            "message": f"Server CAS SSO UI mengembalikan status {response.status_code}.",
        }

    return parse_cas_validate_xml(response.text)


def _extract_hidden_input_value(
    soup: BeautifulSoup, field_name: str
) -> str | None:
    target = field_name.lower()
    for tag in soup.find_all("input"):
        name = tag.get("name")
        if isinstance(name, str) and name.lower() == target:
            value = tag.get("value")
            if value is not None:
                return _decode_xml_entities(str(value))
    return None


def _resolve_cas_form_action(
    soup: BeautifulSoup, login_page_url: str, cas_base_url: str
) -> str:
    form = soup.find("form")
    if form is None:
        return login_page_url
    action = form.get("action")
    if not action or not isinstance(action, str):
        return login_page_url

    raw_action = _decode_xml_entities(action)
    if not raw_action:
        return login_page_url
    base_for_resolution = (
        login_page_url
        if login_page_url.endswith("/")
        else f"{cas_base_url}/login"
    )
    try:
        return urljoin(base_for_resolution, raw_action)
    except Exception:
        return login_page_url


def _has_cas_failure_marker(post_html: str) -> bool:
    soup = BeautifulSoup(post_html, "html.parser")
    msg_el = soup.find(id="msg")
    if msg_el is not None:
        classes = msg_el.get("class") or []
        if isinstance(classes, str):
            classes = classes.split()
        if any(c.lower() == "errors" for c in classes):
            return True

    for div in soup.find_all("div"):
        classes = div.get("class") or []
        if isinstance(classes, str):
            classes = classes.split()
        if any(c.lower() == "errors" for c in classes):
            return True

    if re.search(r"authenticationFailure", post_html, re.IGNORECASE):
        return True
    if re.search(r"tidak tepat|\bsalah\b|credentials", post_html, re.IGNORECASE):
        return True
    return False


async def authenticate_sso_ui_credentials(
    username: str, password: str, service_url: str
) -> dict[str, Any] | None:
    """Authenticate directly against CAS login form, returning ticket validation or None."""
    cas_base_url = get_sso_config()["casBaseUrl"]
    login_url = f"{cas_base_url}/login?service={quote(service_url, safe='')}"

    try:
        async with httpx.AsyncClient(
            timeout=CAS_DIRECT_TIMEOUT_SECONDS,
            follow_redirects=False,
        ) as client:
            login_res = await client.get(
                login_url,
                headers={"Accept": "text/html,application/xhtml+xml"},
            )
            if not login_res.is_success:
                return None

            soup = BeautifulSoup(login_res.text, "html.parser")
            lt = _extract_hidden_input_value(soup, "lt")
            execution = _extract_hidden_input_value(soup, "execution")
            if not lt or not execution:
                return None

            post_url = _resolve_cas_form_action(soup, login_url, cas_base_url)

            post_res = await client.post(
                post_url,
                data={
                    "username": username,
                    "password": password,
                    "lt": lt,
                    "execution": execution,
                    "_eventId": "submit",
                },
                headers={
                    "Content-Type": "application/x-www-form-urlencoded",
                    "Accept": "text/html,application/xhtml+xml",
                },
            )

            if post_res.status_code in (301, 302, 303):
                location = post_res.headers.get("location")
                if not location:
                    return None

                ticket: str | None = None
                try:
                    resolved_loc = urljoin(post_url, location)
                    query_params = dict(parse_qsl(urlparse(resolved_loc).query))
                    ticket = query_params.get("ticket")
                except Exception:
                    match = re.search(r"[?&]ticket=([^&#]+)", location)
                    ticket = unquote(match.group(1)) if match else None

                if not ticket:
                    return None

                return await validate_cas_ticket(ticket, service_url)

            if post_res.status_code == 200 and _has_cas_failure_marker(post_res.text):
                return {
                    "ok": False,
                    "code": "INVALID_CREDENTIALS",
                    "message": "Username atau password SSO UI salah.",
                }

        return None
    except Exception:
        return None
