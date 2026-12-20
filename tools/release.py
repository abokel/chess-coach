"""Publish dist/release as a GitHub release, so every installed Chess Coach offers it as an update.

  python build.py
  python tools/release.py            (needs the GitHub CLI, gh, signed in with push access)

The repository is update_repo.txt (or CHESS_COACH_REPO). The release is tagged v<version> and carries
Chess-Coach.zip and version.json; the program reads .../releases/latest/download/version.json, checks the
zip against its sha256 and installs it.
"""
import json, os, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REL = os.path.join(ROOT, "dist", "release")


def main():
    repo = os.environ.get("CHESS_COACH_REPO") or open(os.path.join(ROOT, "update_repo.txt")).read().strip()
    info = json.load(open(os.path.join(REL, "version.json")))
    cmd = ["gh", "release", "create", info["tag"], "--repo", repo, "--title", "Chess Coach " + info["version"],
           "--notes", info.get("notes") or "Chess Coach " + info["version"], "--latest",
           os.path.join(REL, "Chess-Coach.zip"), os.path.join(REL, "version.json")]
    print(" ".join(cmd[:6]), "...")
    return subprocess.call(cmd)


if __name__ == "__main__":
    sys.exit(main())
