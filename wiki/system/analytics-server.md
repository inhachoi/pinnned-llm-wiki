---
status: current
owner: fe
sources: [analytics:README.md, analytics:ANALYTICS_SPEC.md, analytics:GA4_IMPLEMENTATION.md, analytics:GA4_RETROSPECTIVE.md, analytics:cmd/server/main.go, analytics:internal/analytics/http.go, analytics:internal/analytics/model.go, analytics:internal/analytics/store.go, analytics:internal/analytics/ga4.go, analytics:internal/analytics/bots.go, analytics:internal/analytics/analytics.go, fe:src/shared/api/analytics.ts]
verified: 2026-12-02
---

# 분석 서버

웹 이벤트를 받고 GA4 보고서를 모아 관리자 대시보드를 보여 주는 별도 서버. 웹 쪽 이벤트 규칙은 [analytics](analytics.md).

## 역할과 경계

- 한 프로세스에서 자체 이벤트 수집, GA4 보고서 동기화, 관리자 대시보드를 한다 (`analytics:README.md`).
- 대시보드의 기본 출처는 GA4다. 자체 수집은 실패 격리·원본 보존·GA4 검증과 대체 집계용이다 (`analytics:ANALYTICS_SPEC.md` §1).
- 자체 수집 API는 GA4로 전달하지 않는다. GA4 지표는 웹이 GA4에도 같은 이름으로 보내야 채워진다 (`analytics:README.md`).
- GA4 수치와 자체 수치는 더하거나 섞지 않는다. 응답마다 `source`(`ga4`/`own`)가 붙고, 출처가 다른 기간끼리는 비교하지 않는다 (`analytics:ANALYTICS_SPEC.md` §1, `analytics:README.md`).
- 웹은 GA4 이벤트를 `trackEvent` 한 곳에서 보낸다. 호출부가 자체 API와 gtag를 따로 부르지 않는다 (`analytics:ANALYTICS_SPEC.md` §5.3).
- Firebase Analytics와 직접 gtag 로더는 같은 GA4 속성으로 가는 두 경로다. 함께 켜면 page_view가 중복될 수 있다 (`analytics:ANALYTICS_SPEC.md` §7.1).

## 수집 계약 (웹 → 분석 서버)

- 엔드포인트는 `POST /api/events`(1건)와 `POST /api/events/batch`(`{"events":[...]}`, 최대 100건)다 (`analytics:internal/analytics/http.go`).
- 필수 필드는 `eventName`, `anonymousId`, `sessionId`다 (`analytics:internal/analytics/store.go`).
- **모르는 최상위 필드가 오면 400이다.** 웹은 응답을 확인하지 않는 fire-and-forget이라 필드를 추가하면 이벤트가 소리 없이 전부 버려진다. 새 값은 `metadata`에 넣는다 (`analytics:internal/analytics/http.go`, `fe:src/shared/api/analytics.ts`).
- `metadata`는 JSON 4KB 이하, enum·개수·분류 값만 넣는다 (`analytics:internal/analytics/store.go`, `analytics:ANALYTICS_SPEC.md` §10).
- 필드 길이 상한을 넘거나 `occurredAt`이 서버 시각보다 5분 넘게 미래면 400이다 (`analytics:internal/analytics/store.go`).
- 서버는 `path`·`referrer`의 쿼리와 fragment를 떼고 `referrerHost`를 다시 계산한다 (`analytics:internal/analytics/store.go`).
- metadata의 개인정보 성격 키(email·password·token·phone·userId·이름 계열 등)는 서버가 지운다. 그래도 웹은 처음부터 보내지 않는다 (`analytics:internal/analytics/store.go`, [analytics](analytics.md)).
- 중복 방지 키는 `idempotencyKey`(단건은 `X-Idempotency-Key` 헤더도) → `eventId` 순이다. 재시도는 같은 eventId로 보낸다 (`analytics:internal/analytics/store.go`, `analytics:internal/analytics/http.go`).
- 응답: 저장 202, 중복 200 `duplicate:true`, 봇 202 `ignored:true`(저장 안 함). 배치는 한 건이라도 틀리면 전체 400이다 (`analytics:internal/analytics/http.go`).
- 허용 출처 밖 Origin은 403, 요청 제한을 넘으면 429와 `Retry-After`다 (`analytics:internal/analytics/http.go`).
- 봇·자동화 UA는 저장하지 않고 카카오톡·네이버 인앱 브라우저는 저장한다 (`analytics:internal/analytics/bots.go`).
- 수집 실패가 서비스 기능을 막으면 안 된다. 웹은 기다리지 않거나 짧은 제한 시간으로 부른다 (`analytics:README.md`).

## 집계 규칙

- 집계하는 이벤트 이름은 고정 목록이다. 핵심 `signup_completed`·`login_completed`·`pot_created`·`pot_joined`·`travel_record_created`, 성장 `pot_invite_shared`·`invite_link_opened`·`travel_record_started`, 방문·탐색 `page_view`·`session_started`·`map_viewed`·`travel_album_viewed`. 이름이 다르면 집계에서 빠진다 (`analytics:internal/analytics/model.go`, `analytics:README.md`).
- 서버는 우리 이벤트 이름 그대로 GA4를 조회한다. 스펙은 GA4 권장 이름(`sign_up` 등) 매핑을 권했지만, 이름을 바꾸면 지금 서버 집계에서 빠진다 (`analytics:internal/analytics/ga4.go`, `analytics:ANALYTICS_SPEC.md` §6.1).
- 퍼널은 탐색(visit→detail_view→core_action), 활성화(signup→pot→record), 초대(invite_link_opened→pot_joined) 세 가지다. visit은 GA4 자동 `session_start`도 센다 (`analytics:internal/analytics/model.go`).
- 자체 집계의 앱·웹 구분은 UA의 앱 표시(`PinnnedApp`)로 한다 (`analytics:internal/analytics/analytics.go`, [app](app.md)).
- 자체 도메인(하위 도메인 포함)과 빈 referrer는 Direct다 (`analytics:internal/analytics/analytics.go`).
- 기간 기준 시간대는 Asia/Seoul이다. MAU는 달력 월이 아니라 최근 30일이다 (`analytics:internal/analytics/analytics.go`, `analytics:README.md`).

## GA4 동기화

- 대시보드 요청은 GA4를 부르지 않는다. 백그라운드 동기화가 보고서를 하나씩 받아 스냅샷으로 저장하고 API는 그것만 읽는다 (`analytics:GA4_IMPLEMENTATION.md`).
- 이유: GA4 Core 보고서 동시 요청은 속성 전체에서 10개로 제한되고, 포기한 요청도 GA4는 계속 처리한다. 요청마다 부르던 구조에서 429와 시간 초과가 서로를 키웠다 (`analytics:GA4_RETROSPECTIVE.md`).
- 한도는 속성 전체 기준이라 같은 속성을 조회하는 다른 도구가 있으면 함께 쓴다. 그런 도구가 있는지는 확인 필요 (`analytics:GA4_RETROSPECTIVE.md`).
- 주기: 오늘 10분, 7일·30일 1시간, 한국 시간 00~07시는 1시간. 동시 요청은 항상 1개다 (`analytics:README.md`).
- 그래서 웹의 GA4 수정은 최대 10분(7일·30일은 1시간) 뒤, 게다가 GA4 처리 지연 24~48시간이 지나야 대시보드에 보인다 (`analytics:README.md`).
- "오늘"은 최근 스냅샷으로 대신하지 않는다. 7일·30일은 같은 길이 최근 스냅샷(`stale`) → 자체 수집(`degraded`) 순으로 대체한다 (`analytics:GA4_IMPLEMENTATION.md`, `analytics:internal/analytics/http.go`).
- GA4 속성 설정 전제: 시간대 Asia/Seoul(아니면 서버가 거부), 사용자 범위 측정기준 `app_platform`, 웹 스트림의 `inviteCode` 쿼리 수정(redact), 향상된 측정 "브라우저 기록 기반 페이지 변경" 켜기 (`analytics:GA4_IMPLEMENTATION.md`, `analytics:internal/analytics/ga4.go`).
- 측정 ID(`G-`)와 숫자형 속성 ID를 혼동하지 않는다. 서버는 속성 ID와 읽기 전용 서비스 계정을 쓴다 (`analytics:ANALYTICS_SPEC.md` §3.1, `analytics:GA4_IMPLEMENTATION.md`).
- GA4 퍼널은 v1alpha API라 바뀔 수 있다 (`analytics:README.md`).

## 저장·운영

- 원본 이벤트는 append-only JSONL에 두고 90일 보관한다. 시작 때와 24시간마다 정리한다 (`analytics:cmd/server/main.go`).
- 데이터 파일은 영속 볼륨에 있어야 한다. 없으면 재배포 때 이벤트와 스냅샷이 사라진다 (`analytics:README.md`).
- 단일 프로세스 전제라 인스턴스를 늘리면 안 된다 (`analytics:README.md`).
- Railway에 단일 인스턴스로 배포한다. 배포 소스 저장소 전환이 끝났는지는 확인 필요 (`analytics:README.md`, `analytics:GA4_RETROSPECTIVE.md`).
- 운영에서는 관리자 토큰과 수집 허용 출처를 반드시 설정한다. 서비스 계정 키는 배포 플랫폼 비밀 변수에만 둔다 (`analytics:README.md`).
- 관리자 대시보드는 서버에 내장된 화면이고 관리자 토큰이 필요하다. 자동 갱신은 없다 (`analytics:README.md`).

## 회고에서 나온 원칙

- 외부 API를 사용자 요청 경로에 두지 않는다. 백그라운드에서 받아 두고 요청은 저장본만 읽는다 (`analytics:GA4_RETROSPECTIVE.md`).
- 백그라운드 호출 제한 시간은 상대의 실제 응답 시간보다 길게 잡는다. GA4 응답을 짧게 끊은 것이 하루 동안 데이터를 못 받은 직접 원인이었다 (`analytics:GA4_RETROSPECTIVE.md`).
- 받은 보고서는 그때그때 저장한다. 한 바퀴 끝에 몰아 저장하면 재배포 때 잃는다 (`analytics:GA4_RETROSPECTIVE.md`).
- 재시도는 오류 종류별로 다르게 한다(502·504 짧게, 429·5xx 간격 늘리기, 응답 없음 오래 쉬기, 400·403 재시도 안 함) (`analytics:GA4_RETROSPECTIVE.md`).
