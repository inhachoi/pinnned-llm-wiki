---
status: current
owner: fe
sources: [app:README.md, app:App.tsx, fe#194, app:app.json, app:eas.json, app:src/url-policy.ts, app:docs/deeplink.md, app:docs/deploy.md, app:docs/app-store.md, app:docs/store-listing.md, app:docs/qa-checklist.md, app:TODO.md, app:app.config.ts, app:src/native-login.ts, app@496a0a8, app@7e5034d, fe:public/.well-known/apple-app-site-association, fe:vercel.json, fe#193, fe#195, fe#223]
verified: 2026-12-30
---

# 앱 (iOS·Android 래퍼)

앱이 웹을 어떻게 감싸고 무엇을 웹에 기대는지. 웹↔앱 메시지·로그인 계약은 [app-bridge](../contract/app-bridge.md).

## 구조와 경계

- 앱은 `https://www.pinnned.co.kr`를 띄우는 Expo + react-native-webview 래퍼다. 웹만 바뀌는 수정은 앱을 다시 배포하지 않는다 (`app:README.md`).
- 스토어 빌드가 필요한 경우는 네이티브 코드, `app.json`(권한·아이콘·딥링크), 패키지 변경뿐이다 (`app:docs/deploy.md`).
- 그래서 웹 `main` 병합은 웹과 앱 화면에 동시에 반영된다. 웹 배포 전 확인은 `dev` 환경에서 한다 ([infra](infra.md)).
- 웹만으로 서비스 성격을 크게 바꾸면 App Store 가이드라인 2.3.1(숨겨진 기능) 위반 소지가 있다 (`app:docs/app-store.md`).
- 시작 URL은 www로 고정한다. apex(`pinnned.co.kr`)는 www로 308 리다이렉트된다 (`app:src/url-policy.ts`).
- 앱 WebView는 User-Agent 끝에 `PinnnedApp`을 붙인다. 웹 GA의 `app_platform` 판별과 분석 서버의 앱·웹 집계가 이 문자열에 기댄다. 바꾸면 전부 웹으로 집계된다 (`app:App.tsx`, [analytics-server](analytics-server.md)).
- 웹의 GA·Clarity·에러 수집은 운영 호스트(www)에서만 켜진다. 앱도 www를 열므로 앱 사용도 집계된다 (fe#193, fe#195, 시작 URL은 `app:src/url-policy.ts`).

## 웹이 지켜야 할 앱 전제

- 상단 상태바 여백은 iOS·Android 모두 앱이 띄운다. 웹이 `env(safe-area-inset-top)`으로 또 띄우면 두 배가 될 수 있다. Galaxy S26 앱에서 상태바 높이만큼 여백이 남아 드러났다(기기 값은 재지 않고 스크린샷으로 추정). 웹은 앱(`PinnnedApp`)에서 `--safe-top`을 0으로 둔다 (fe#223, `app:App.tsx`, `fe:src/app/styles.css`, 판별은 `fe:src/app/routes/__root.tsx`).
- iOS 하단 safe area는 웹이 `env(safe-area-inset-bottom)`로 직접 처리한다. Android 하단만 앱이 띄운다 (`app:App.tsx`).
- WebView는 `textZoom=100`이고 웹은 `user-scalable=no` 전제다. 시스템 글꼴 크기가 레이아웃을 깨지 않게 하려는 것이다 (`app:App.tsx`).
- 랜딩 영상(muted autoplay)이 인라인 재생되도록 앱이 설정해 둔다 (`app:App.tsx`).
- 최상위 프레임의 `blob:`·`data:` 이동은 앱 화면을 덮어서 막는다. 웹의 이미지 저장은 Web Share API(앱 공유 브리지)로 가야 한다 (`app:App.tsx`, [app-bridge](../contract/app-bridge.md)).
- 첫 로드가 8초를 넘으면 스플래시를 내리고, 로드 오류면 재시도 화면을 띄운다. 렌더 프로세스가 죽으면 다시 로드한다 (`app:App.tsx`).

## 어디서 열리나 (URL 정책)

- WebView 안에서 여는 호스트는 서비스 도메인, 백엔드 origin, 카카오 도메인과 각 하위 도메인이다. 그 밖의 최상위 이동은 시스템 브라우저로 연다 (`app:src/url-policy.ts`).
- API 서버의 `/oauth2/authorization/*` 이동은 앱이 항상 가로채 네이티브 SDK로 넘기거나 막는다. WebView 안에서 웹 OAuth 흐름은 일어나지 않는다 (`app:App.tsx`, `app:src/native-login.ts`, [app-bridge](../contract/app-bridge.md)).
- Apple 로그인은 네이티브 SDK로 처리해서 `appleid.apple.com`은 허용 목록에 없다 (`app:src/url-policy.ts`, `app:docs/app-store.md`).
- iframe 로드는 검사 없이 허용한다(지도·분석 스크립트) (`app:App.tsx`).
- `intent://`는 앱 스킴으로 바꿔 연다. 실패하면 fallback URL이 있으면 그것을, 없으면 스토어를 연다(카카오톡 로그인 등) (`app:src/url-policy.ts`).
- 마이페이지 약관·개인정보 링크는 시스템 브라우저로 열려야 한다 (`app:docs/qa-checklist.md`).

## 딥링크·유니버설 링크·App Links

- 앱 스킴은 `pinnned`이다 (`app:app.config.ts`). iOS 번들 ID `kr.co.pinnned`, Android 패키지 `kr.co.pinnned.app`으로 서로 다르다 (`app:app.json`).
- 대상 호스트는 www 하나다. Apple·Android 모두 리다이렉트를 따라가지 않으므로 초대 링크는 반드시 www로 만든다 (`app:docs/deeplink.md`).
- 앱으로 여는 경로는 `/pot-start`, `/pot-join`, `/i/`, `/I/`다. 웹 AASA와 Android intentFilter가 같은 경로를 써야 한다 (`app:app.json`, `fe:public/.well-known/apple-app-site-association`).
- 앱은 모든 초대 입력(`/i/<코드>`, `/pot-start?inviteCode=`, `/pot-join?inviteCode=`, `pinnned://i/<코드>` 등)을 `https://www.pinnned.co.kr/pot-start?inviteCode=<소문자 코드>`로 정규화한다. `/pot-start`가 초대 진입점이라는 약속이다 (`app:src/url-policy.ts`).
- 정규화는 초대 코드가 영숫자 6자이고 inviteCode가 하나일 때만 한다. 형식이 맞지 않는 `pinnned://` 초대 링크와 외부 호스트는 버리고, www 링크는 정규화하지 못하면 원래 주소 그대로 연다. 코드 형식을 바꾸면 앱도 바꿔야 한다 (`app:src/url-policy.ts`, `app:App.tsx`).
- `pinnned://` 초대 스킴 처리는 1.0.1부터 들어갔다. 초대 화면 이동을 확인한 것도 iOS 1.0.1뿐이고, 1.0.0 이하가 처리하지 못하는지는 확인 필요 (`app@496a0a8`, `app@7e5034d`, fe#194).
- well-known 파일 두 개는 www에서 리다이렉트 없이 200, `application/json`으로 응답해야 한다. AASA는 확장자가 없어 웹이 헤더를 따로 지정한다 (`app:docs/deeplink.md`, `fe:vercel.json`).
- Android `assetlinks.json`은 웹에 있다(fe#225, 2026-12-30 운영 200·`application/json` 확인). 패키지 `kr.co.pinnned.app`, 지문 3개다. 앱 서명 키가 바뀌면 지문도 바꿔야 하고, 틀리면 링크가 앱 대신 브라우저로 열린다 (`app:docs/deeplink.md`, `fe:public/.well-known/assetlinks.json`).
- iOS AASA 반영은 Apple CDN 캐시 때문에 최대 하루 걸린다. 딥링크·네이티브 로그인은 Expo Go에서 확인할 수 없고 빌드한 앱에서만 된다 (`app:docs/deeplink.md`, `app:docs/qa-checklist.md`).
- iOS 로그인 복귀 경로 `pinnned://login/callback?code=`는 초대 스킴과 별개다. 초대 링크 처리를 바꿀 때 이 경로를 유지한다 (`app:src/url-policy.ts`, [app-bridge](../contract/app-bridge.md)).
- 앱 안에서는 앱 실행 유도 팝업을 띄우지 않는다. 판별은 위 `PinnnedApp` 표시를 쓴다 (fe#194).

## 버전·빌드·출시

- 사용자에게 보이는 버전은 `app.json`의 `version`(2026-12-02 기준 1.0.1)이고, 빌드 번호는 EAS가 production 빌드마다 올린다 (`app:app.json`, `app:eas.json`).
- 설치·업데이트 링크는 같은 앱(App Store ID `6826485099`)을 가리켜야 한다 (fe#194, `app:eas.json`).
- EAS 프로필: `preview`는 Android APK 내부 배포, `production`은 AAB·IPA다. Android 제출 기본값은 internal 트랙의 draft다 (`app:eas.json`, `app:docs/deploy.md`).
- Android 첫 AAB는 API 제약으로 Play Console에서 직접 올린다. Android 서명 키는 EAS에 있다 (`app:docs/deploy.md`).
- 권한 문구(카메라·사진)는 `app.json`에 있어서 바꾸면 다시 빌드한다. 세로 고정이고 iOS는 태블릿을 지원하지 않는다 (`app:app.json`).
- Android 개인 계정 출시 순서: 내부 테스트 → 비공개 테스트(테스터 12명 이상, 14일 연속) → 프로덕션 액세스 신청 → 출시 (`app:docs/deploy.md`).
- 현재 심사·출시 상태는 레포 문서가 낡아 확인 필요 (`app:TODO.md`).

## 심사 함정 (웹·BE에도 걸림)

- 4.8: Apple 로그인 버튼은 카카오와 같은 크기·위치여야 한다 (`app:docs/app-store.md`).
- 4.2: 웹 래핑만으로는 거절될 수 있어 공유 시트·유니버설 링크·푸시로 보강한다 (`app:docs/app-store.md`).
- 5.1.1: 앱 안에서 탈퇴할 수 있어야 한다. Apple 로그인(4.8) 작업에는 탈퇴 시 서버의 Apple 토큰 revoke 호출이 들어 있다 (`app:docs/app-store.md`).
- 1.2: 사용자 생성 콘텐츠 신고 기능을 요구받을 수 있다 (`app:docs/app-store.md`, `app:TODO.md`).
- 심사 중에는 API 서버를 켜 두고 점검하지 않는다 (`app:docs/app-store.md`).
- Play는 웹에서 계정 삭제를 요청할 URL을 요구한다 — 미완 (`app:docs/store-listing.md`, `app:TODO.md`).
- 광고를 붙이면 스토어 개인정보 설문을 바로 고친다. 분석 도구는 개인정보처리방침에 들어 있는지 확인한다. WebView 안 AdSense는 정책상 불가하다 (`app:docs/store-listing.md`, `app:docs/app-store.md`).

## QA 함정

- 카카오 로그인은 카카오톡 설치·미설치 기기 모두 확인한다 (`app:docs/qa-checklist.md`).
- Android 뒤로가기는 첫 화면에서 앱 종료, 그 외에는 WebView 뒤로가기다 (`app:docs/qa-checklist.md`).
- Android SPA 이동은 loadStart만 올 수 있어 이미 표시된 화면 위에 전체 로딩을 다시 띄우지 않는다 (`app:App.tsx`).
- 키보드가 입력창을 가리는지(Android)와 노치·홈 인디케이터 겹침을 확인한다 (`app:docs/qa-checklist.md`).

## 확인 필요

- 현재 iOS·Android 심사·출시 상태와 출시된 최소 앱 버전.
- `assetlinks.json` 지문 3개가 실제 서명 키와 맞는지, Android 기기에서 링크가 앱으로 열리는지 (fe#225).
- 앱 개인정보처리방침에 Clarity 명시 여부, 분석 데이터와 로그인 사용자 연결 여부 (`app:TODO.md`).
