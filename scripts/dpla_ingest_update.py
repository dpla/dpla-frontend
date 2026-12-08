"""Refresh the hub ingest dates on the WordPress ingest timeline page, and post
to Slack when a hub's date changes.

The dates come from the live DPLA API, so a new date only shows up once the
hub's records have been indexed, which is days after the ingest ran. The Slack
alert therefore reports hubs whose date differs from what the page showed
before this run, i.e. hubs whose new ingest has just gone live. The page is the
only stored state.

--dry-run prints what would change and posts or writes nothing.
"""

import html
import os
import re
import sys
import requests
from datetime import datetime, timedelta
from urllib.parse import quote

WP_USER = os.environ["DPLA_WP_USER"]
WP_PASSWORD = os.environ["DPLA_WP_APP_PASSWORD"]
DPLA_KEY = os.environ["DPLA_API_KEY"]
SLACK_URL = os.environ["DPLA_SLACK_WEBHOOK"]
# Optional: Incoming Webhook for a second workspace that gets a copy of the alert.
SLACK_MIRROR_URL = os.environ.get("DPLA_SLACK_MIRROR_WEBHOOK", "").strip()
# Optional: webhook from a Microsoft Teams channel's Workflows app, for another copy.
TEAMS_MIRROR_URL = os.environ.get("DPLA_TEAMS_MIRROR_WEBHOOK", "").strip()

auth = (WP_USER, WP_PASSWORD)
headers = {
    "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36"
}
now = datetime.now()
DRY_RUN = "--dry-run" in sys.argv[1:]


def annotate(level, message):
    """Print a GitHub Actions annotation ("warning" or "error") so problems show
    on the run's summary page, not just in the log."""
    print(f"::{level}::{message}")


# Read failures here and in the page fetch are left as plain tracebacks: nothing
# has been posted or written yet, so the next run simply starts over.
def get_json(url, params=None):
    resp = requests.get(url, params=params, timeout=20)
    resp.raise_for_status()
    return resp.json()


# --- Fetch DPLA data ---
providernames = get_json(
    "https://api.dp.la/v2/items",
    params={
        "facets": "provider.name",
        "api_key": DPLA_KEY,
        "page_size": 0,
        "facet_size": 100,
    },
)["facets"]["provider.name"]["terms"]

ingestdates = {}
for provider in providernames:
    data = get_json(
        "https://api.dp.la/v2/items",
        params={
            "provider.name": f'"{provider["term"]}"',
            "api_key": DPLA_KEY,
            "page_size": 1,
            "fields": "ingestDate",
        },
    )
    docs = data.get("docs", [])
    if not docs:
        annotate(
            "warning",
            f"No docs returned for provider {provider['term']!r}; it is left out of this run.",
        )
        continue
    ingestdates[provider["term"]] = docs[0]["ingestDate"][:10]

# --- Sort into groups; order must match the table blocks on the WP page ---
# (max age in days, label); None catches everything older than the last cutoff
BUCKETS = [(45, "45 days"), (105, "105 days"), (365, "365 days"), (None, "Older")]

today = now.date()
groups = [{} for _ in BUCKETS]
for hub, date in ingestdates.items():
    dt = datetime.strptime(date, "%Y-%m-%d").date()
    for group, (days, _) in zip(groups, BUCKETS, strict=True):
        if days is None or dt >= today - timedelta(days=days):
            group[hub] = date
            break

groups = [dict(sorted(g.items(), key=lambda x: x[1], reverse=True)) for g in groups]

for (_, label), group in zip(BUCKETS, groups, strict=True):
    print(f"{label}: {len(group)} hubs")


# --- Generate table blocks ---
def make_table(hubs):
    rows = ""
    for hub, date in hubs.items():
        url = "https://dp.la/search?partner=%22" + quote(hub) + "%22"
        escaped_hub = html.escape(hub)
        rows += f'<tr><td><strong><a href="{url}">{escaped_hub}</a></strong></td><td>{date}</td></tr>'
    return (
        "<!-- wp:table -->\n"
        f'<figure class="wp-block-table"><table class="has-fixed-layout"><tbody>{rows}</tbody></table></figure>\n'
        "<!-- /wp:table -->"
    )


# Reads a hub name and date back out of a row written by make_table; keep the two in step.
ROW_PATTERN = re.compile(
    r"<a href=\"[^\"]*\">(.*?)</a></strong></td><td>(\d{4}-\d{2}-\d{2})</td>"
)

new_tables = [make_table(group) for group in groups]

# --- Fetch current page raw content ---
resp = requests.get(
    "https://dpla.wpengine.com/wp-json/wp/v2/pages/27879?context=edit",
    auth=auth,
    headers=headers,
    timeout=20,
)
resp.raise_for_status()
content = resp.json()["content"]["raw"]

table_pattern = re.compile(r"<!-- wp:table -->.*?<!-- /wp:table -->", re.DOTALL)
existing_tables = table_pattern.findall(content)

# --- Which hubs have a different date from the one the page showed? ---
previous_dates = {
    html.unescape(hub): date
    for table in existing_tables
    for hub, date in ROW_PATTERN.findall(table)
}
baseline_unreadable = not previous_dates
if previous_dates:
    changed_hubs = {
        hub: (previous_dates.get(hub), date)
        for hub, date in ingestdates.items()
        if previous_dates.get(hub) != date
    }
else:
    # The page's table markup no longer matches what make_table writes, so there
    # is nothing to compare against and no way to tell which hubs changed. The
    # page is still rewritten below, which puts it back in a readable format, and
    # the run then fails so the missed announcement is noticed.
    annotate(
        "error",
        "Could not read any hub dates from the existing page tables, so this run cannot tell which hubs "
        "changed and sends no Slack alert. Check the page's revision history to see what changed.",
    )
    changed_hubs = {}

if len(existing_tables) != len(new_tables):
    annotate(
        "error",
        f"Expected {len(new_tables)} table blocks on the ingest timeline page, found {len(existing_tables)}. "
        "Page not updated and no Slack alert sent.",
    )
    sys.exit(1)


# --- Slack alert ---
def teams_card(title, rows):
    """Build a Teams webhook payload (an Adaptive Card): a bold title, then one line per row.

    Teams reads card text as markdown, so characters it would take as formatting
    are escaped in the rows.
    """
    blocks = [{"type": "TextBlock", "wrap": True, "weight": "Bolder", "text": title}]
    for row in rows:
        text = re.sub(r"([\\*_\[\]])", r"\\\1", row)
        blocks.append(
            {"type": "TextBlock", "wrap": True, "spacing": "None", "text": text}
        )
    return {
        "type": "message",
        "attachments": [
            {
                "contentType": "application/vnd.microsoft.card.adaptive",
                "content": {
                    "$schema": "http://adaptivecards.io/schemas/adaptive-card.json",
                    "type": "AdaptiveCard",
                    "version": "1.4",
                    "msteams": {"width": "Full"},
                    "body": blocks,
                },
            }
        ],
    }


def announce(changes):
    """Post the changed hubs to Slack. Exits non-zero if the primary post fails."""
    if not changes:
        print("No hub ingest dates to announce. No Slack alert sent.")
        return
    title = "DPLA hubs with a new ingest now live in the index:"
    rows = [
        f"• {hub}: {new}" + (f" (was {old})" if old else " (new hub)")
        for hub, (old, new) in sorted(
            changes.items(), key=lambda item: item[1][1], reverse=True
        )
    ]
    payload = {"text": "\n".join([f"*{title}*"] + rows)}
    print(payload["text"])
    if DRY_RUN:
        print("Dry run: Slack alert not sent.")
        return
    try:
        requests.post(SLACK_URL, json=payload, timeout=10).raise_for_status()
    except requests.RequestException as e:
        annotate(
            "error",
            f"Slack alert failed ({type(e).__name__}). The page was left unchanged, so the next run will "
            f"try again. Hubs not announced: {', '.join(sorted(changes))}",
        )
        sys.exit(1)
    print(f"Slack alert sent for {len(changes)} hub(s).")
    # Copies are best-effort: a mirror failure must not fail the job.
    mirrors = (
        ("Slack mirror", SLACK_MIRROR_URL, payload),
        ("Teams mirror", TEAMS_MIRROR_URL, teams_card(title, rows)),
    )
    for name, url, body in mirrors:
        if not url:
            continue
        try:
            requests.post(url, json=body, timeout=10).raise_for_status()
            print(f"{name} alert sent.")
        except requests.RequestException as e:
            annotate("warning", f"{name} alert failed ({type(e).__name__}).")


# The page is the record of what has been announced, so post before rewriting it:
# if the post fails, the page keeps the old dates and the next run sees the same
# differences and tries again. (If the post succeeds and the rewrite below then
# fails, the next run announces the same hubs a second time.)
announce(changed_hubs)

# --- Only publish if data has changed ---
if existing_tables == new_tables:
    print("No changes detected. WordPress update skipped.")
elif DRY_RUN:
    print("Dry run: the page tables differ and would be rewritten.")
else:

    def replacer(tables):
        it = iter(tables)

        def _replace(m):
            return next(it)

        return _replace

    new_content = table_pattern.sub(replacer(new_tables), content)
    try:
        requests.post(
            "https://dpla.wpengine.com/wp-json/wp/v2/pages/27879",
            auth=auth,
            headers=headers,
            json={"content": new_content},
            timeout=20,
        ).raise_for_status()
    except requests.RequestException as e:
        annotate(
            "error",
            f"Page update failed ({type(e).__name__}). Any Slack alert above was already sent, "
            "so the next run will announce the same hubs again.",
        )
        sys.exit(1)
    print("Data changed — page updated successfully!")

if baseline_unreadable:
    sys.exit(1)  # reported above
