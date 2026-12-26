#!/usr/bin/env python3
"""
Local-first GSCI staging checker & SHA-256 checksum recorder.
Never commits raw exports or promotes rows automatically; keeps bulk files in
data/staging/local_raw/ (gitignored) and writes only checksum summaries.

Usage:
  python3 scripts/stage_gsci.py --self-check
  python3 scripts/stage_gsci.py --input data/staging/local_raw/gsci_slice.csv
  python3 scripts/stage_gsci.py --input data/staging/local_raw/gsci_slice.json --record-checksum
"""
import argparse
import csv
import hashlib
import io
import json
import unicodedata
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List

REQUIRED_PROOFS = ("speaker_check", "audio_or_citation_match", "cross_source_witness")


def normalize_surface(value: str) -> str:
    nfc = unicodedata.normalize("NFC", value or "")
    for ch in ("\u02bc", "\u02bb", "\u2018", "\u2019", "\u2032"):
        nfc = nfc.replace(ch, "'")
    return nfc.strip().lower()


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def parse_bool(value: Any) -> bool:
    if isinstance(value, bool):
        return value
    return str(value or "").strip().lower() in ("true", "1", "yes", "y", "verified")


def load_rows(path: Path) -> List[Dict[str, Any]]:
    raw = path.read_text(encoding="utf-8")
    if path.suffix.lower() == ".json":
        data = json.loads(raw)
        if isinstance(data, list):
            return data
        if isinstance(data, dict):
            for key in ("rows", "entries", "items", "witnessCollisionCases"):
                if isinstance(data.get(key), list):
                    return data[key]
        raise ValueError("JSON staging file must be an array or contain rows/entries/items.")
    if path.suffix.lower() == ".csv":
        reader = csv.DictReader(io.StringIO(raw))
        return [dict(r) for r in reader]
    raise ValueError(f"Unsupported staging format: {path.suffix} (expected .csv or .json)")


def load_ground_surfaces(ground_path: Path) -> Dict[str, List[Dict[str, str]]]:
    if not ground_path.exists():
        return {}
    snap = json.loads(ground_path.read_text(encoding="utf-8"))
    index: Dict[str, List[Dict[str, str]]] = {}
    for cue in snap.get("situationCues", []):
        surface = str(cue.get("surface", ""))
        for part in surface.split("/"):
            key = normalize_surface(part)
            if not key:
                continue
            index.setdefault(key, []).append(
                {
                    "id": str(cue.get("id", "")),
                    "surface": part.strip(),
                    "sourceTier": str(cue.get("sourceTier", "attested_ground")),
                }
            )
    return index


def analyze_batch(
    rows: List[Dict[str, Any]],
    ground_index: Dict[str, List[Dict[str, str]]],
    required_proofs: List[str],
    default_dialect: str = "AK_Western",
    default_era: str = "unspecified",
) -> Dict[str, Any]:
    missing_counts = {k: 0 for k in required_proofs}
    missing_dialect = 0
    missing_source = 0
    collisions: List[Dict[str, Any]] = []

    for i, row in enumerate(rows, start=1):
        surface = str(row.get("surface") or row.get("headword") or "").strip()
        source_doc = str(row.get("sourceDoc") or row.get("source_doc") or "").strip()
        raw_dialect = str(row.get("dialectTag") or row.get("dialect_tag") or "").strip()
        if not source_doc:
            missing_source += 1
        if not raw_dialect:
            missing_dialect += 1
        dialect = raw_dialect or default_dialect
        era = str(row.get("orthographyEra") or row.get("orthography_era") or "").strip() or default_era

        proof_obj = row.get("proof") if isinstance(row.get("proof"), dict) else {}
        for proof_key in required_proofs:
            present = parse_bool(proof_obj.get(proof_key, row.get(proof_key)))
            if not present:
                missing_counts[proof_key] += 1

        norm = normalize_surface(surface)
        if norm and norm in ground_index:
            collisions.append(
                {
                    "row": i,
                    "normalizedKey": norm,
                    "stagedSourceDoc": source_doc or "(missing sourceDoc)",
                    "stagedDialect": dialect,
                    "dialectWasDefaulted": not bool(raw_dialect),
                    "stagedOrthographyEra": era,
                    "stagedTier": str(row.get("sourceTier") or "app_import"),
                    "groundMatches": ground_index[norm],
                }
            )

    return {
        "rowCount": len(rows),
        "missingSourceDocCount": missing_source,
        "missingDialectTagCount": missing_dialect,
        "missingProofCounts": missing_counts,
        "collisionCount": len(collisions),
        "collisions": collisions,
    }


def self_check(config_path: Path, checksums_path: Path, ground_path: Path) -> None:
    cfg = json.loads(config_path.read_text(encoding="utf-8"))
    required_proofs = list(
        cfg.get("provenance", {}).get("promotionBar", {}).get("requiredProof", REQUIRED_PROOFS)
    )
    reg = json.loads(checksums_path.read_text(encoding="utf-8"))
    if reg.get("sourceId") != "gsci_online_ak" or not isinstance(reg.get("batches"), list):
        raise SystemExit("Invalid gsci_checksums.json schema.")

    ground_index = load_ground_surfaces(ground_path)
    if not ground_index:
        raise SystemExit("Ground snapshot missing or empty; run gwichin_solo_bridge.py first.")

    # Synthetic in-memory dry run using NFD-decomposed diacritic + modifier apostrophe + omitted dialect
    nfd_sample = unicodedata.normalize("NFD", "vizrìi'").replace("'", "\u02bc")
    sample_rows = [
        {
            "surface": nfd_sample,
            "sourceDoc": "GSCI (synthetic self-check)",
            "sourceTier": "app_import",
            "speaker_check": True,
            "audio_or_citation_match": True,
            "cross_source_witness": False,
        }
    ]
    report = analyze_batch(
        sample_rows,
        ground_index,
        required_proofs,
        default_dialect=reg.get("defaultDialectTag", "AK_Western"),
        default_era=reg.get("defaultOrthographyEra", "unspecified"),
    )
    if (
        report["collisionCount"] != 1
        or report["missingProofCounts"].get("cross_source_witness") != 1
        or report["missingDialectTagCount"] != 1
        or report["collisions"][0]["stagedDialect"] != reg.get("defaultDialectTag", "AK_Western")
    ):
        raise SystemExit(f"Self-check failed unexpected report: {report}")

    print(
        f"[PASS] stage_gsci self-check clean ({len(ground_index)} ground surface keys, "
        f"NFD+glottal match & batch default verified, {len(reg['batches'])} recorded batch checksum(s))."
    )


def main() -> None:
    parser = argparse.ArgumentParser(description="Local-first GSCI staging checksum & collision checker.")
    parser.add_argument("--input", type=Path, default=None, help="Local CSV or JSON staging file")
    parser.add_argument("--config", type=Path, default=Path("workbench.config.json"))
    parser.add_argument("--ground", type=Path, default=Path("data/ground/solo_session.json"))
    parser.add_argument("--checksums", type=Path, default=Path("data/staging/gsci_checksums.json"))
    parser.add_argument("--record-checksum", action="store_true")
    parser.add_argument("--self-check", action="store_true")
    args = parser.parse_args()

    if args.self_check:
        self_check(args.config, args.checksums, args.ground)
        return

    if not args.input:
        raise SystemExit("Provide --input <path> or --self-check.")

    cfg = json.loads(args.config.read_text(encoding="utf-8"))
    reg_defaults = json.loads(args.checksums.read_text(encoding="utf-8"))
    required_proofs = list(
        cfg.get("provenance", {}).get("promotionBar", {}).get("requiredProof", REQUIRED_PROOFS)
    )
    digest = sha256_file(args.input)
    rows = load_rows(args.input)
    ground_index = load_ground_surfaces(args.ground)
    report = analyze_batch(
        rows,
        ground_index,
        required_proofs,
        default_dialect=reg_defaults.get("defaultDialectTag", "AK_Western"),
        default_era=reg_defaults.get("defaultOrthographyEra", "unspecified"),
    )

    output = {
        "fileName": args.input.name,
        "sha256": digest,
        "defaultStatus": "quarantined",
        **report,
    }
    print(json.dumps(output, ensure_ascii=False, indent=2, sort_keys=True))

    if args.record_checksum:
        reg = json.loads(args.checksums.read_text(encoding="utf-8"))
        entry = {
            "fileName": args.input.name,
            "sha256": digest,
            "rowCount": report["rowCount"],
            "collisionCount": report["collisionCount"],
            "missingProofCounts": report["missingProofCounts"],
            "recordedAtUtc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "defaultStatus": "quarantined",
        }
        reg["batches"] = [b for b in reg.get("batches", []) if b.get("sha256") != digest]
        reg["batches"].append(entry)
        args.checksums.write_text(
            json.dumps(reg, ensure_ascii=False, indent=2, sort_keys=True) + "\n",
            encoding="utf-8",
        )
        print(f"[+] Recorded checksum-only metadata in {args.checksums}")


if __name__ == "__main__":
    main()
