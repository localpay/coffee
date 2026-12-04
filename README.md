# 에떼 사이렌오더 (Cloudflare 버전)

고객 화면과 바리스타 화면을 모두 Cloudflare Workers에서 서비스해요. 주문 저장과 실시간 전달은 Durable Object(SQLite) 하나가 맡고, 화면은 Workers 정적 자산으로 제공합니다. 결제는 픽업할 때 카운터에서 진행해요.

## 1. 로컬에서 먼저 실행

```bash
npm install
npx wrangler dev        # http://localhost:8787
```

- 고객 화면: http://localhost:8787
- 바리스타 화면: http://localhost:8787/barista
- 로컬 바리스타 PIN은 `.dev.vars` 파일의 `BARISTA_PIN` 값이에요 (기본 `0000`, 개발용이라 Git에는 올라가지 않아요).

## 2. Cloudflare에 배포

```bash
npx wrangler login                      # 브라우저에서 Cloudflare 로그인
npx wrangler secret put BARISTA_PIN     # 운영용 바리스타 PIN 입력 (0000 쓰지 마세요)
npx wrangler deploy
```

배포가 끝나면 `https://ette-sirenorder.<계정>.workers.dev` 주소가 나와요. 이 주소가 고객·바리스타 공용 주소이고, 바리스타는 뒤에 `/barista`를 붙여 접속해요.

> `BARISTA_PIN`을 설정하지 않으면 바리스타 기능은 모두 거부돼요 (안전한 기본값).

## 3. GitHub 저장소와 연결 (push 하면 자동 배포)

1. 이 폴더를 GitHub 저장소에 올려요 (`node_modules`, `.dev.vars`는 `.gitignore`로 제외돼요).
2. Cloudflare 대시보드 → **Workers & Pages** → 해당 Worker → **Settings → Builds** 에서 GitHub 저장소를 연결해요.
3. 배포 명령은 `npx wrangler deploy`, 루트 디렉터리는 저장소 최상위로 설정해요.
4. 대시보드의 **Settings → Variables and Secrets** 에서 `BARISTA_PIN`을 Secret으로 등록해요.

## 4. 접속 제한 (Cloudflare Access)

지금 앱의 사번 입력은 형식만 확인해서 본인 확인이 되지 않아요. 사내 직원만 쓰게 하려면 Cloudflare Zero Trust의 Access를 붙이세요.

1. 회사 도메인을 Cloudflare에 연결하고, Worker의 **Settings → Domains & Routes** 에서 `order.회사도메인.com` 같은 커스텀 도메인을 추가해요.
2. **Zero Trust → Access → Applications → Add an application → Self-hosted** 로 위 도메인 전체를 보호해요.
3. 정책(Policy)은 사내 이메일 도메인(예: `@회사도메인.com`) 또는 사내 IdP(Google Workspace, Microsoft Entra 등) 로그인을 허용하도록 설정해요.
4. 바리스타 화면은 별도 Application으로 `order.회사도메인.com/barista*` 경로를 만들고, 바리스타 계정만 허용해요.
5. 요금과 사용 인원 한도는 Cloudflare Zero Trust 요금 페이지에서 확인하세요.

바리스타 API는 Access와 별개로 PIN(`x-pin` 헤더)으로도 보호돼요.

## 5. 주문 상태 (고객 ↔ 바리스타)

| 코드 | 고객 화면 | 바리스타 열 | 바뀌는 시점 |
|---|---|---|---|
| 0 | 주문 접수중 | 접수 대기 | 고객이 주문하기를 누름 |
| 1 | 주문 접수 | 접수 완료 | 바리스타가 '접수' 클릭 |
| 2 | 제조 중 | 제조 중 | '제조 시작' 클릭 |
| 3 | 제조 완료 | 제조 완료 | '제조 완료' 클릭 |
| 4 | 픽업 대기 | 픽업 대기 | '픽업 호출' 클릭 (고객에게 알림) |
| 5 | 수령 완료 | (목록에서 사라짐) | 고객 또는 바리스타가 수령 확인 |
| 6 | 취소 | (목록에서 사라짐) | 고객은 코드 0에서만, 바리스타는 0~1에서 취소 / 픽업 대기 30분 경과 시 자동 취소 |

서버가 순서와 권한을 검증해요. 상태가 바뀌면 WebSocket으로 두 화면에 바로 전달돼요.

## 6. 구조

```
ette-cloudflare/
├─ wrangler.jsonc       Worker, 정적 자산, Durable Object 설정
├─ package.json
├─ .dev.vars            로컬 개발용 PIN (Git 제외)
├─ src/
│  ├─ index.js          /api/* → Durable Object, 그 외 → 정적 화면
│  └─ hub.js            주문 API, 저장, 실시간 전달, 30분 자동 취소
└─ public/
   ├─ index.html        고객 화면 (사번 로그인, 메뉴, 장바구니, 주문 상태)
   ├─ barista.html      바리스타 화면 (주문 보드, 품절, 접수 중지)
   ├─ common.js         공통 (상태 이름, API 호출, WebSocket 연결)
   └─ vendor/bootstrap.min.css   Bootstrap 5.3.3
```

## 7. 알아둘 점

- **사용량**: Durable Object는 무료 플랜에서도 쓸 수 있지만 하루 요청 한도가 있어요. 한도를 넘으면 그날은 요청이 실패해요. 처음 며칠은 대시보드에서 사용량을 확인하고, 부족하면 Workers 유료 플랜으로 올리세요.
- **데이터**: 최근 주문 500건까지만 보관해요. 장기 매출·정산이 필요하면 D1(SQL)이나 외부 DB로 내보내는 기능을 추가하세요.
- **메뉴와 가격**: `src/hub.js` 의 `MENU` 배열을 수정하세요.
- **로그인 교체**: `/api/login` 과 주문 API의 `emp` 를 Access가 전달하는 로그인 정보나 인사 DB 조회로 바꾸면 사번 위조를 막을 수 있어요.
- **알림**: 지금은 화면 안내와 진동이에요. 사내 메신저 알림은 `setSt()` 에서 연동하면 됩니다.
