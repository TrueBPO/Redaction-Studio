#!/usr/bin/env python3
"""
save_outputs.py  —  Redaction Studio CLI sidecar  v1.0
=======================================================
Called by the Tauri desktop app to save redacted output files.

Usage:
  python save_outputs.py
    --payload   <path_to_payload.json>
    --output-dir <output_directory>
    --result    <path_to_write_result.json>

Outputs written to --output-dir:
  1. [basename]_REDACTED.pdf         — multi-page redacted PDF
  2. [basename]_p0001_REDACTED.jp2   — one JP2 per page
  3. Redaction_Report_YYYYMMDD.xlsx  — colour-coded Excel report

Exit 0 on success, non-zero on error.
"""

import sys, os, json, base64, io, struct, argparse
from datetime import datetime
from pathlib import Path


# ─── dependency bootstrap ────────────────────────────────────────────────────
def ensure(pkg, import_name=None):
    try:
        __import__(import_name or pkg)
    except ImportError:
        import subprocess
        print(f"  Installing {pkg}...", flush=True)
        subprocess.run(
            [sys.executable, "-m", "pip", "install", pkg, "-q",
             "--break-system-packages"],
            check=True
        )

ensure("Pillow", "PIL")
ensure("openpyxl")

from PIL import Image
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter


# ═══════════════════════════════════════════════════════════════════════════════
#  SAVE PDF
# ═══════════════════════════════════════════════════════════════════════════════
def save_pdf(pages_pil: list, out_path: Path):
    if not pages_pil:
        return
    first = pages_pil[0].convert("RGB")
    rest  = [p.convert("RGB") for p in pages_pil[1:]]
    first.save(str(out_path), format="PDF", save_all=True,
               append_images=rest, resolution=150)
    print(f"  PDF  → {out_path.name}  ({out_path.stat().st_size // 1024:,} KB, {len(pages_pil)} pages)", flush=True)


# ═══════════════════════════════════════════════════════════════════════════════
#  SAVE JP2
# ═══════════════════════════════════════════════════════════════════════════════
def save_jp2(img_pil: Image.Image, out_path: Path, spec: dict):
    target_mode  = spec.get("mode", "L")
    q_mode       = spec.get("quality_mode", "rates")
    q_layers     = spec.get("quality_layers", [8.0])

    out_img = img_pil.convert(target_mode)
    out_img.save(str(out_path), format="JPEG2000",
                 quality_mode=q_mode, quality_layers=q_layers)
    print(f"  JP2  → {out_path.name}  ({out_path.stat().st_size // 1024:,} KB)", flush=True)


# ═══════════════════════════════════════════════════════════════════════════════
#  SAVE EXCEL REPORT
# ═══════════════════════════════════════════════════════════════════════════════
def save_excel_report(all_file_data: list, out_path: Path, jp2_spec: dict):
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Redaction Report"

    # Styles
    hdr_font  = Font(name="Calibri", bold=True, color="FFFFFF", size=11)
    hdr_fill  = PatternFill("solid", fgColor="1B3A5C")
    body_font = Font(name="Calibri", size=10)
    conf_fill = PatternFill("solid", fgColor="DCFCE7")
    rej_fill  = PatternFill("solid", fgColor="FEE2E2")
    miss_fill = PatternFill("solid", fgColor="FEF9C3")
    man_fill  = PatternFill("solid", fgColor="FCE7F3")
    thin      = Side(style="thin", color="CBD5E1")
    border    = Border(left=thin, right=thin, top=thin, bottom=thin)
    ctr       = Alignment(horizontal="center", vertical="center", wrap_text=True)
    lft       = Alignment(horizontal="left",   vertical="center", wrap_text=True)

    headers = ["File Name", "Issue Date", "OCLC", "Excel Row",
               "Page", "Paragraph", "Line", "Target (from Excel)",
               "Type", "Matched Text", "Status", "Manual?"]

    ws.append(["REDACTION REPORT — Lavender Prairie News  |  Generated: " +
               datetime.now().strftime("%Y-%m-%d %H:%M")] + [""] * 11)
    ws.merge_cells("A1:L1")
    ws["A1"].font      = Font(name="Calibri", bold=True, size=11, color="1B3A5C")
    ws["A1"].fill      = PatternFill("solid", fgColor="DBEAFE")
    ws["A1"].alignment = lft

    ws.append(headers)
    for col in range(1, len(headers) + 1):
        cell = ws.cell(row=2, column=col)
        cell.font      = hdr_font
        cell.fill      = hdr_fill
        cell.alignment = ctr
        cell.border    = border

    row_num = 3
    summary = {"confirmed": 0, "rejected": 0, "not_found": 0, "manual": 0}

    for fd in all_file_data:
        fname  = fd.get("filename", "")
        idate  = fd.get("issueDate", "")
        oclc   = fd.get("oclc", "")
        ridx   = fd.get("rowIdx", "")

        for pg in fd.get("pages", []):
            pnum = pg.get("page", "")
            for t in pg.get("targets", []):
                para    = t.get("para", "")
                line    = t.get("line", "")
                target  = t.get("target", "")
                typ     = t.get("type", "")
                matched = t.get("matched", "")
                status  = t.get("status", "undetected")
                is_man  = t.get("isManual", False)

                ws.append([fname, idate, oclc, ridx,
                            pnum, para, line, target,
                            typ, matched, status.upper(),
                            "Yes" if is_man else ""])

                fill = None
                if is_man:                    fill = man_fill;  summary["manual"] += 1
                elif status == "confirmed":   fill = conf_fill; summary["confirmed"] += 1
                elif status == "rejected":    fill = rej_fill;  summary["rejected"] += 1
                else:                         fill = miss_fill; summary["not_found"] += 1

                for col in range(1, len(headers) + 1):
                    cell = ws.cell(row=row_num, column=col)
                    cell.font      = body_font
                    cell.border    = border
                    cell.alignment = ctr if col in (1, 5, 6, 7, 9, 11, 12) else lft
                    if fill:
                        cell.fill = fill
                row_num += 1

    widths = [22, 13, 12, 10, 7, 10, 10, 24, 10, 24, 14, 9]
    for i, w in enumerate(widths, 1):
        ws.column_dimensions[get_column_letter(i)].width = w
    ws.row_dimensions[1].height = 18
    ws.row_dimensions[2].height = 20
    ws.freeze_panes = "A3"

    # ── Summary sheet ────────────────────────────────────────────────────────
    ws2 = wb.create_sheet("Summary")
    ws2.column_dimensions["A"].width = 30
    ws2.column_dimensions["B"].width = 16
    conf_f = PatternFill("solid", fgColor="DCFCE7")
    rej_f  = PatternFill("solid", fgColor="FEE2E2")
    miss_f = PatternFill("solid", fgColor="FEF9C3")
    man_f  = PatternFill("solid", fgColor="FCE7F3")
    for r, row in enumerate([
        ["REDACTION SUMMARY", ""],
        ["Generated", datetime.now().strftime("%Y-%m-%d %H:%M")],
        ["", ""],
        ["Total files processed", len(all_file_data)],
        ["✓ Confirmed (redacted)", summary["confirmed"]],
        ["✗ Rejected (skipped)",   summary["rejected"]],
        ["? Not detected",         summary["not_found"]],
        ["✏ Manual boxes",         summary["manual"]],
    ], start=1):
        ws2.cell(r, 1).value = row[0]
        ws2.cell(r, 2).value = row[1]
        ws2.cell(r, 1).font  = Font(name="Calibri", bold=(r in (1, 4, 5, 6, 7, 8)),
                                     size=11 + (2 if r == 1 else 0))
        ws2.cell(r, 2).font  = Font(name="Calibri", size=11)
        ws2.cell(r, 2).alignment = Alignment(horizontal="center")
        if r in (5, 6, 7, 8):
            fm = {5: conf_f, 6: rej_f, 7: miss_f, 8: man_f}[r]
            ws2.cell(r, 1).fill = fm
            ws2.cell(r, 2).fill = fm

    # ── JP2 Spec sheet ────────────────────────────────────────────────────────
    ws3 = wb.create_sheet("JP2 Spec Used")
    ws3.column_dimensions["A"].width = 26
    ws3.column_dimensions["B"].width = 30
    ws3.append(["JP2 OUTPUT SPECIFICATIONS", ""])
    ws3["A1"].font = Font(name="Calibri", bold=True, size=12, color="1B3A5C")
    ws3.merge_cells("A1:B1")
    spec = jp2_spec or {}
    for row in [
        ["Reference file",    spec.get("source_file", "built-in default")],
        ["Mode",              spec.get("mode", "L") + (" (Greyscale)" if spec.get("mode") == "L" else "")],
        ["Bit depth",         str(spec.get("bit_depth", 8)) + " bits"],
        ["Colorspace",        str(spec.get("colorspace", 17)) + " (17 = Greyscale)"],
        ["DPI",               f"{spec.get('dpi', [400,400])[0]} × {spec.get('dpi', [400,400])[1]}"],
        ["Compression ratio", f"{(spec.get('quality_layers') or [8])[0]:.1f}:1"],
        ["Quality mode",      spec.get("quality_mode", "rates")],
        ["Num components",    str(spec.get("num_components", 1))],
    ]:
        ws3.append(row)
    for r in range(2, 11):
        ws3.cell(r, 1).font = Font(name="Calibri", bold=True, size=10)
        ws3.cell(r, 2).font = Font(name="Calibri", size=10)

    wb.save(str(out_path))
    print(f"  XLSX → {out_path.name}  ({out_path.stat().st_size // 1024:,} KB)", flush=True)


# ═══════════════════════════════════════════════════════════════════════════════
#  MAIN
# ═══════════════════════════════════════════════════════════════════════════════
def main():
    parser = argparse.ArgumentParser(description="Redaction Studio — save outputs")
    parser.add_argument("--payload",    required=True, help="Path to payload JSON file")
    parser.add_argument("--output-dir", required=True, help="Directory to write output files")
    parser.add_argument("--result",     required=True, help="Path to write result JSON")
    args = parser.parse_args()

    result_path = Path(args.result)

    try:
        payload = json.loads(Path(args.payload).read_text(encoding="utf-8"))
        output_dir = Path(args.output_dir)
        output_dir.mkdir(parents=True, exist_ok=True)

        files_data   = payload.get("files", [])
        jp2_spec_raw = payload.get("jp2_spec", {}) or {}

        # Build JP2 spec
        jp2_spec: dict = {
            "mode":           jp2_spec_raw.get("mode", "L"),
            "dpi":            jp2_spec_raw.get("dpi", [400, 400]),
            "colorspace":     jp2_spec_raw.get("colorspace", 17),
            "bit_depth":      jp2_spec_raw.get("bit_depth", 8),
            "num_components": jp2_spec_raw.get("num_components", 1),
            "quality_mode":   jp2_spec_raw.get("quality_mode", "rates"),
            "quality_layers": jp2_spec_raw.get("quality_layers", [8.0]),
            "source_file":    jp2_spec_raw.get("source_file", "built-in default"),
        }

        saved        = []
        all_for_report = []

        for fd in files_data:
            fname      = fd.get("filename", "file.pdf")
            base       = Path(fname).stem
            pages_data = fd.get("pages", [])
            if not pages_data:
                continue

            # Decode page images
            pages_pil = []
            for pg in pages_data:
                b64 = pg.get("imageBase64", "")
                if not b64:
                    continue
                if "," in b64:
                    b64 = b64.split(",", 1)[1]
                img = Image.open(io.BytesIO(base64.b64decode(b64)))
                pages_pil.append(img)

            if not pages_pil:
                continue

            print(f"\n  Processing: {fname} ({len(pages_pil)} page(s))", flush=True)

            # 1. PDF
            pdf_path = output_dir / f"{base}_REDACTED.pdf"
            save_pdf(pages_pil, pdf_path)
            saved.append(str(pdf_path))

            # 2. JP2 per page
            for i, img in enumerate(pages_pil, 1):
                jp2_path = output_dir / f"{base}_p{i:04d}_REDACTED.jp2"
                save_jp2(img, jp2_path, jp2_spec)
                saved.append(str(jp2_path))

            all_for_report.append({
                "filename":  fname,
                "issueDate": fd.get("issueDate", ""),
                "oclc":      fd.get("oclc", ""),
                "rowIdx":    fd.get("rowIdx", ""),
                "pages":     [{"page": pg.get("page"), "targets": pg.get("targets", [])}
                               for pg in pages_data],
            })

        # 3. Excel report
        ts       = datetime.now().strftime("%Y%m%d_%H%M%S")
        rpt_path = output_dir / f"Redaction_Report_{ts}.xlsx"
        save_excel_report(all_for_report, rpt_path, jp2_spec)
        saved.append(str(rpt_path))

        n_pdf = sum(1 for s in saved if s.endswith(".pdf"))
        n_jp2 = sum(1 for s in saved if s.endswith(".jp2"))
        print(f"\n  ✅ Done — {n_pdf} PDF, {n_jp2} JP2, 1 Excel → {output_dir}", flush=True)

        result = {
            "status":    "ok",
            "outputDir": str(output_dir),
            "saved":     saved,
            "counts":    {"pdfs": n_pdf, "jp2s": n_jp2, "report": 1},
            "message":   f"Saved {n_pdf} PDF, {n_jp2} JP2, 1 Excel report",
        }

    except Exception as e:
        import traceback
        tb = traceback.format_exc()
        result = {"status": "error", "error": str(e), "traceback": tb}
        print(f"ERROR: {e}\n{tb}", file=sys.stderr, flush=True)
        result_path.write_text(json.dumps(result), encoding="utf-8")
        sys.exit(1)

    result_path.write_text(json.dumps(result), encoding="utf-8")
    sys.exit(0)


if __name__ == "__main__":
    main()
