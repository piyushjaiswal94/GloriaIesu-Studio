"""Report public GitHub release asset download counts. No credentials required."""
import json
import urllib.request
from pathlib import Path

repos = ["GloriaIesu-Studio", "GloriaIesu-TaskLoom", "GloriaIesu-ForgeDesk", "GloriaIesu-LocalModelDesk"]
report = {}
for repo in repos:
    try:
        request = urllib.request.Request(
            f"https://api.github.com/repos/piyushjaiswal94/{repo}/releases?per_page=100",
            headers={"Accept": "application/vnd.github+json", "User-Agent": "GloriaIesuStudio-stats"})
        with urllib.request.urlopen(request, timeout=30) as response:
            releases = json.load(response)
        report[repo] = [{"release": r["tag_name"], "assets": [
            {"name": a["name"], "downloads": a["download_count"]} for a in r["assets"]]}
            for r in releases if not r["draft"]]
    except Exception as error:
        report[repo] = {"error": str(error)}
out = Path.home() / "Library/Logs/GloriaIesuStudio"
out.mkdir(parents=True, exist_ok=True)
(out / "download-counts.json").write_text(json.dumps(report, indent=2))
print(json.dumps(report, indent=2))
