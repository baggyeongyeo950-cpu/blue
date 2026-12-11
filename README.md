# 땅끝 해남 컨트롤 타워

AI 에이전트 파트너스 스타일의 개인 비서 대시보드입니다.
구글 캘린더와 드라이브의 주요 문서를 한 화면에 모아 보여 주고, 브라우저에 저장되는 메모·할 일을 함께 씁니다.

- 주소: https://baggyeongyeo950-cpu.github.io/blue/
- 검색엔진에는 노출되지 않습니다 (`<meta name="robots" content="noindex, nofollow">`, `robots.txt`).

## 화면

| 메뉴 | 내용 |
| --- | --- |
| 홈 | 오늘 날짜·인사, 요약 카드, 다가오는 일정, 빠른 바로가기 |
| 캘린더 | 구글 캘린더에 등록된 일정 요약 |
| 드라이브 | 주요 시트·문서 카드 (누르면 새 창에서 열림) |
| 메모 · 할 일 | 이 브라우저(localStorage)에 저장되는 개인 메모와 체크리스트 |

## 파일 구조

```
index.html                 화면 뼈대
styles.css                 디자인 (PC: 왼쪽 사이드바 / 모바일: 상단 한 줄 탭)
app.js                     잠금 화면·화면 전환·데이터 표시·메모 저장
data.json                  화면에 보여 줄 내용 (일정, 문서 목록, 바로가기)
robots.txt                 검색엔진 차단
manifest.webmanifest       휴대폰 홈 화면에 추가할 때 쓰는 설정
icon.svg                   앱 아이콘
scripts/sources.json       대시보드에 올릴 문서 목록 (이름·설명·링크 허용 여부)
scripts/update-data.py     data.json 자동 갱신 스크립트
```

화면은 `data.json` 만 읽습니다. 그래서 갱신할 때는 `data.json`(또는 `scripts/sources.json`)만 고치면 되고, 화면 코드는 건드릴 필요가 없습니다.

## data.json 갱신

작업공간 루트에서 실행합니다. (구글 계정 연결이 되어 있는 환경)

```bash
python3 projects/blue-dashboard/scripts/update-data.py           # data.json 새로 만듦
python3 projects/blue-dashboard/scripts/update-data.py --dry-run # 미리보기
python3 projects/blue-dashboard/scripts/update-data.py --list-drive  # 드라이브 파일 확인
```

갱신 후 커밋·푸시하면 몇 분 안에 사이트에 반영됩니다.

```bash
cd projects/blue-dashboard
git add -A && git commit -m "데이터 갱신" && git push
```

## 지켜야 할 것 (이 저장소는 PUBLIC 입니다)

- 전화번호, 생년월일, 집 주소, 이메일 주소, 다른 사람의 실명·연락처·계좌번호는 어떤 파일에도 넣지 않습니다.
- 문서 이름에 다른 사람 성함이 들어 있으면 `scripts/sources.json` 의 `name` 에서 줄여 씁니다(스크립트가 그 이름으로만 출력합니다).
- 함께 쓰는 문서나 "링크가 있는 사람 모두" 공개된 문서는 `allowLink: false` 로 두어 링크를 싣지 않습니다.
- `scripts/update-data.py` 는 `sources.json` 에 없는 새 파일을 발견하면 화면에 넣지 않고 목록만 알려 줍니다. 검토 후 직접 추가하세요.
- 일정 제목에 전화번호·이메일처럼 보이는 값이 들어 있으면 스크립트가 자동으로 `(연락처 숨김)` 으로 바꿉니다.

## 잠금 화면

처음 열면 4자리 숫자 키패드가 나옵니다. 한 번 풀면 탭을 닫을 때까지 유지되고, 사이드바(모바일은 상단)의 잠금 버튼으로 다시 잠글 수 있습니다.
PIN은 `app.js` 맨 위 `PIN` 값에서 바꿉니다.

> 이 잠금은 화면을 잠깐 가리는 용도입니다. 저장소가 공개되어 있어 파일을 직접 열면 내용을 볼 수 있으므로, 진짜 비밀번호처럼 중요한 정보는 이 대시보드에 두지 마세요.
