#!/usr/bin/env python3
"""data.json 을 최신 내용으로 다시 만듭니다.

- 일정: 사용자의 구글 캘린더에서 읽어 옵니다.
- 문서: scripts/sources.json 에 적어 둔 문서만 올립니다.
  (드라이브의 원래 문서명에는 다른 사람 성함이 들어 있을 수 있어,
   화면에 나갈 이름은 sources.json 의 name 을 씁니다.)
- 링크: allowLink=true 인 문서만 링크를 넣습니다. 여러 사람이 함께 쓰거나
  공개 링크가 열려 있는 문서는 false 로 두세요. 이 저장소는 PUBLIC 입니다.

사용법 (작업공간 루트에서):
    python3 projects/blue-dashboard/scripts/update-data.py            # data.json 갱신
    python3 projects/blue-dashboard/scripts/update-data.py --dry-run  # 화면에만 출력
    python3 projects/blue-dashboard/scripts/update-data.py --list-drive  # 드라이브 파일 점검용

갱신 뒤에는 git add / commit / push 만 하면 대시보드에 반영됩니다.
"""
import argparse
import datetime as dt
import json
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SOURCES = os.path.join(HERE, "sources.json")
DATA = os.path.join(ROOT, "data.json")

KST = dt.timezone(dt.timedelta(hours=9))

# 공개 저장소로 나가면 안 되는 값이 일정 제목에 섮여 있을 때를 막는 안전장치.
EMAIL_RE = re.compile(r"[\w.+-]+@[\w.-]+\.\w+")
PHONE_RE = re.compile(r"0\d{1,2}[-.\s]?\d{3,4}[-.\s]?\d{4}")
MASK = "(연락처 숨김)"
MASKED = []


def safe_text(text):
    out = EMAIL_RE.sub(MASK, text)
    out = PHONE_RE.sub(MASK, out)
    if out != text:
        MASKED.append(text)
    return out


def gog(*args):
    cmd = ["gog", "--readonly"] + list(args)
    out = subprocess.run(cmd, capture_output=True, text=True)
    text = out.stdout
    # 결과 봉투에서 JSON 본문만 꺼낸다.
    m = re.search(r"\{.*\}\s*$", text, re.S)
    if not m:
        raise SystemExit("gog 결과를 읽지 못했습니다: " + (out.stderr or text)[:300])
    payload = json.loads(m.group(0))
    if not payload.get("ok"):
        raise SystemExit("gog 호출 실패: " + json.dumps(payload, ensure_ascii=False)[:400])
    return payload.get("data", {})


def fetch_events():
    today = dt.datetime.now(KST).date()
    start = today.replace(month=1, day=1).isoformat() + "T00:00:00+09:00"
    end = (today.replace(year=today.year + 1, month=12, day=31)).isoformat() + "T23:59:59+09:00"
    data = gog(
        "calendar", "events", "--all",
        "--from", start, "--to", end,
        "--all-pages", "--max", "250", "--results-only",
        "--select", "summary,start,end",
    )
    events = []
    for ev in data.get("result", []) or []:
        summary = (ev.get("summary") or "").strip()
        if not summary:
            continue
        s = ev.get("start", {}) or {}
        date = (s.get("date") or s.get("dateTime", "")[:10] or "")[:10]
        if not date:
            continue
        timed = "dateTime" in s
        events.append({
            "date": date,
            "title": safe_text(summary),
            "note": safe_text(s.get("dateTime", "")[11:16]) if timed else "종일 일정",
        })
    events.sort(key=lambda e: e["date"])
    return events


def fetch_files(sources):
    listed = gog("drive", "search", "trashed = false", "--raw-query", "--max", "100")
    by_id = {f["id"]: f for f in listed.get("files", []) or []}
    files = []
    for src in sources.get("drive", []):
        meta = by_id.get(src["id"], {})
        entry = {
            "name": src["name"],
            "type": src.get("type", "file"),
            "category": src.get("category", "파일"),
            "note": src.get("note", ""),
        }
        modified = (meta.get("modifiedTime") or "")[:10]
        if modified:
            entry["modified"] = modified.replace("-", ".")
        link = (meta.get("webViewLink") or "").split("?")[0]
        if src.get("allowLink") and link:
            entry["url"] = link
        files.append(entry)
    known = {s["id"] for s in sources.get("drive", [])}
    unknown = [f for fid, f in by_id.items() if fid not in known]
    return files, unknown


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--list-drive", action="store_true")
    args = ap.parse_args()

    sources = json.load(open(SOURCES, encoding="utf-8"))
    current = json.load(open(DATA, encoding="utf-8")) if os.path.exists(DATA) else {}

    if args.list_drive:
        listed = gog("drive", "search", "trashed = false", "--raw-query", "--max", "100")
        for f in listed.get("files", []) or []:
            print(f"{f['id']}\t{f.get('mimeType','')}\t{f.get('name','')}")
        return

    events = fetch_events()
    files, unknown = fetch_files(sources)

    out = {
        "site": current.get("site", {"brandSub": "AI 에이전트 파트너스", "brandTitle": "땅끝 해남 컨트롤 타워"}),
        "updatedAt": dt.datetime.now(KST).replace(microsecond=0).isoformat(),
        "calendar": {"calendarName": "내 캘린더", "events": events},
        "drive": {"note": current.get("drive", {}).get("note", ""), "files": files},
        "quickLinks": current.get("quickLinks", []),
    }

    text = json.dumps(out, ensure_ascii=False, indent=2) + "\n"
    if args.dry_run:
        print(text)
    else:
        with open(DATA, "w", encoding="utf-8") as fh:
            fh.write(text)
        print(f"data.json 갱신 완료 · 일정 {len(events)}건 · 문서 {len(files)}개")

    if MASKED:
        print("\n[자동 가림] 일정 내용에서 연락처로 보이는 값을 숨겼습니다:", file=sys.stderr)
        for m in MASKED:
            print(f"  - {m}", file=sys.stderr)

    if unknown:
        print("\n[검토 필요] sources.json 에 없는 드라이브 파일이 있습니다. 공개해도 되는지 확인한 뒤"
              " 이름을 다듬어 sources.json 에 추가하세요 (개인 이름·연락처가 든 문서는 링크를 넣지 마세요):",
              file=sys.stderr)
        for f in unknown:
            print(f"  - {f['id']}  {f.get('name','')}", file=sys.stderr)


if __name__ == "__main__":
    main()
