#!/usr/bin/env python3
"""Stage a reviewed FitSync source tree or immutable image without live traffic."""
import argparse
import json
import pathlib
import re
import shutil
import subprocess

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--project", required=True)
    parser.add_argument("--service", required=True)
    parser.add_argument("--region", required=True)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument("--source", type=pathlib.Path, help="Reviewed current app root, not this repository's stale web folder")
    source.add_argument("--image", help="Reviewed Artifact Registry image pinned by sha256")
    parser.add_argument("--expected-live-revision", required=True, help="Current 100%% production revision, checked before staging")
    args = parser.parse_args()
    if args.source:
        args.source = args.source.resolve()
        for name in ("package.json", "Dockerfile", "src/lib/ai-budget.ts", "src/lib/request-user.ts"):
            if not (args.source / name).is_file():
                parser.error(f"Source is missing {name}; recover and review the current private source first.")
        artifact = ["--source", str(args.source)]
    else:
        if not re.fullmatch(re.escape(args.region) + r"-docker\.pkg\.dev/" + re.escape(args.project) + r"/[^\s@]+@sha256:[0-9a-f]{64}", args.image):
            parser.error("Use an immutable sha256 image from the specified project's regional Artifact Registry.")
        artifact = ["--image", args.image]
    gcloud = shutil.which("gcloud")
    if not gcloud:
        parser.error("Google Cloud CLI is required.")
    target = ["--project", args.project, "--region", args.region]
    result = subprocess.run([gcloud, "run", "services", "describe", args.service, *target, "--format=json"], check=True, capture_output=True, text=True)
    live = json.loads(result.stdout)
    production = [t for t in live["status"].get("traffic", []) if t.get("percent", 0) > 0]
    if len(production) != 1 or production[0].get("percent") != 100 or production[0].get("revisionName") != args.expected_live_revision:
        parser.error("Production changed or has split traffic; inspect it and record a fresh rollback target.")
    subprocess.run([
        gcloud, "run", "deploy", args.service, *target, *artifact,
        "--no-traffic", "--tag", "candidate",
    ], check=True)
    print("Candidate staged. Test it before a separate promotion. Production traffic was not requested.")
    subprocess.run([gcloud, "run", "services", "describe", args.service, *target, "--format=yaml(status.latestReadyRevisionName,status.traffic)"], check=True)


if __name__ == "__main__":
    main()
