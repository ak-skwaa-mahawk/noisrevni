#!/usr/bin/env python3
"""
Read-only bridge exporter connecting gwichin_solo.py paradigms to the
shared workbench.config.json contract without mutating ground sources.

Usage:
  python3 scripts/gwichin_solo_bridge.py --out data/ground/solo_session.json
  python3 scripts/gwichin_solo_bridge.py --export-check
"""
import argparse
import json
from pathlib import Path
from typing import Any, Dict, List

DEFAULT_SOLO_CUES: List[Dict[str, Any]] = [
    {
        "id": "stative-red",
        "roomState": "Object in plain view",
        "participants": "1 observer · inanimate thing",
        "cue": "Point to something red across the room",
        "stem": "-teik",
        "cadence": "daa · teik",
        "seamCue": "Stative prefix daa- opens directly onto stem -teik.",
        "surface": "daateik",
        "english": "it is red",
        "note": "Verb form, not a standalone adjective.",
        "sourceTier": "attested_ground",
        "auditStatus": "audited",
    },
    {
        "id": "stative-little",
        "roomState": "Comparing scale",
        "participants": "1 observer · small item",
        "cue": "Notice a small object beside a larger one",
        "stem": "-tsal",
        "cadence": "na · tsal  /  jidii · tsal",
        "seamCue": "Stative qualifier tsal holds steady whether standalone or following jidii.",
        "surface": "natsal / jidii tsal",
        "english": "it is little / something little",
        "note": "Modifies nouns by following them, or stands as a neuter verb.",
        "sourceTier": "attested_ground",
        "auditStatus": "audited",
    },
    {
        "id": "action-swim",
        "roomState": "Motion along water",
        "participants": "3SG person in transit",
        "cue": "Watch someone swimming steadily along",
        "stem": "-vyàa",
        "cadence": "i · vyaa",
        "seamCue": "Progressive vowel i- carries straight into voiced onset vy-.",
        "surface": "ivyaa",
        "english": "he/she is swimming (along)",
        "note": "Progressive stem; distinct from a fish swimming.",
        "sourceTier": "attested_ground",
        "auditStatus": "audited",
    },
    {
        "id": "action-swim-around",
        "roomState": "Motion around an area",
        "participants": "3SG person circling",
        "cue": "Someone swimming back and forth in the eddy",
        "stem": "-vik",
        "cadence": "nee · hii · vik",
        "seamCue": "Perambulative nee-hii- shifts aspect ahead of stem -vik.",
        "surface": "neehiivik",
        "english": "he/she is swimming around",
        "note": "Perambulative aspectual variant.",
        "sourceTier": "attested_ground",
        "auditStatus": "audited",
    },
    {
        "id": "relational-know",
        "roomState": "Shared presence",
        "participants": "3SG ↔ 3SG",
        "cue": "Two people recognizing each other in the room",
        "stem": "-ndaii",
        "cadence": "yaan · daii",
        "seamCue": "Both participants ride inside the single prefix shell yaan-.",
        "surface": "yaandaii",
        "english": "he/she is acquainted with her/him",
        "note": "Core verb carries both participants.",
        "sourceTier": "attested_ground",
        "auditStatus": "audited",
    },
    {
        "id": "possessed-knife",
        "roomState": "Item held by someone",
        "participants": "3SG possessor · tool",
        "cue": "Refer to the knife belonging to him on the bench",
        "stem": "srìi",
        "cadence": "vi · zrìi'",
        "seamCue": "Low tone lands after the second consonant cluster; close cleanly on the glottal stop.",
        "surface": "vizrìi'",
        "english": "his knife",
        "note": "Possessed low tone shifts after the second set of consonants.",
        "sourceTier": "attested_ground",
        "auditStatus": "audited",
    },
]


def load_config(config_path: Path) -> Dict[str, Any]:
    return json.loads(config_path.read_text(encoding="utf-8"))


def filter_cues(
    raw_cues: List[Dict[str, Any]], config: Dict[str, Any], include_audit: bool = False
) -> tuple[List[Dict[str, Any]], List[str]]:
    solo_cfg = config.get("soloPractice", {})
    forbidden = set(solo_cfg.get("forbiddenFieldsInPromptPayload", []))
    allowed_tiers = set(solo_cfg.get("allowedSourceTiers", ["attested_ground"]))
    audited_only = bool(solo_cfg.get("auditedOnly", True)) and not include_audit

    cues: List[Dict[str, Any]] = []
    flags: List[str] = []

    for raw in raw_cues:
        if audited_only and raw.get("auditStatus") != "audited":
            flags.append(f"Excluded non-audited cue: {raw.get('id')}")
            continue
        if not include_audit and raw.get("sourceTier") not in allowed_tiers:
            flags.append(f"Excluded non-ground sourceTier ({raw.get('sourceTier')}): {raw.get('id')}")
            continue
        sanitized = {k: v for k, v in raw.items() if k not in forbidden}
        cues.append(sanitized)

    return cues, flags


def build_snapshot(config: Dict[str, Any], include_audit: bool = False) -> Dict[str, Any]:
    cues, flags = filter_cues(DEFAULT_SOLO_CUES, config, include_audit=include_audit)
    return {
        "schemaVersion": config.get("schemaVersion", "1.0.0"),
        "latticeVersion": config.get("latticeVersion", "v1.0_athabaskan_11slot"),
        "mode": "audit_inspection" if include_audit else "ground_only",
        "situationCues": cues,
        "auditFlags": flags,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Export read-only Solo session snapshot.")
    parser.add_argument("--config", type=Path, default=Path("workbench.config.json"))
    parser.add_argument("--out", type=Path, default=None)
    parser.add_argument("--include-audit", action="store_true")
    parser.add_argument("--export-check", action="store_true")
    parser.add_argument("--fixture", type=Path, default=None)
    args = parser.parse_args()

    config = load_config(args.config)
    snapshot = build_snapshot(config, include_audit=args.include_audit)
    payload = json.dumps(snapshot, ensure_ascii=False, indent=2, sort_keys=True) + "\n"

    if args.export_check:
        forbidden = set(config.get("soloPractice", {}).get("forbiddenFieldsInPromptPayload", []))
        allowed_tiers = set(config.get("soloPractice", {}).get("allowedSourceTiers", ["attested_ground"]))
        for cue in snapshot["situationCues"]:
            leaked = sorted(forbidden.intersection(cue.keys()))
            if leaked:
                raise SystemExit(f"Forbidden field leak in cue {cue.get('id')}: {leaked}")
            if cue.get("sourceTier") not in allowed_tiers:
                raise SystemExit(f"Non-ground sourceTier leak in cue {cue.get('id')}: {cue.get('sourceTier')}")
        if args.fixture:
            fixture_data = json.loads(args.fixture.read_text(encoding="utf-8"))
            cases = fixture_data.get("tierGatingCases", [])
            filtered, _ = filter_cues(cases, config, include_audit=False)
            got_ids = {c["id"] for c in filtered}
            expected_ids = {c["id"] for c in cases if c.get("expectEligible")}
            if got_ids != expected_ids:
                raise SystemExit(
                    f"Fixture tier gating mismatch: got={sorted(got_ids)} expected={sorted(expected_ids)}"
                )
            print(
                f"[PASS] Export check clean ({len(snapshot['situationCues'])} ground cues, {len(cases)} tier fixture cases)."
            )
            return
        print(f"[PASS] Export check clean ({len(snapshot['situationCues'])} ground cues).")
        return

    if args.out:
        args.out.parent.mkdir(parents=True, exist_ok=True)
        args.out.write_text(payload, encoding="utf-8")
        print(f"[+] Wrote read-only snapshot to {args.out}")
    else:
        print(payload, end="")


if __name__ == "__main__":
    main()
