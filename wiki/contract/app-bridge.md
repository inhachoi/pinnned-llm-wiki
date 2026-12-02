---
status: current
owner: fe
sources: [app:NATIVE_LOGIN.md, app:src/native-login.ts, app:src/share-bridge.ts, app:src/haptics.ts, app:src/notifications.ts, app:src/notification-url.ts, app:App.tsx, app:docs/push-notifications.md, app:docs/haptics.md, fe:src/shared/lib/app-login.ts, app:src/url-policy.ts, app:docs/haptics.md, be:src/main/kotlin/udumeoli/tripphoto/auth/service/AppleTokenValidator.kt]
verified: 2026-12-02
---

# 웹↔앱 계약

앱(WebView)과 웹·API 서버가 맞춰야 하는 약속. 앱 구조는 [app](../system/app.md), 토큰 규칙은 [auth](auth.md).

## 네이티브 로그인

- 앱은 두 이동만 가로채 네이티브 SDK를 실행한다. API 서버의 `/oauth2/authorization/(apple|google|kakao)`와 웹의 `/login/app-start?provider=(apple|google|kakao)`다. 경로나 provider 값을 바꾸면 앱 업데이트가 필요하다 (`app:src/native-login.ts`).
- 가로채기는 현재 페이지가 정확히 `https://www.pinnned.co.kr`일 때만 동작한다. dev·미리보기 웹에서는 앱 로그인을 시험할 수 없다 (`app:App.tsx`).
- 네이티브 설정이 없으면 브라우저 OAuth로 조용히 넘어가지 않고 오류를 보여 준다 (`app:NATIVE_LOGIN.md`).
- SDK 결과는 API 서버로 보낸다: Apple `/api/auth/login/apple` `{identityToken}`, Google `/api/auth/login/google` `{idToken}`, Kakao `/api/auth/login/kakao` `{accessToken}`. 타임아웃 20초 (`app:src/native-login.ts`).
- API 서버 응답은 `{status:'AUTHENTICATED', tokens:{accessToken, refreshToken}}` 또는 `{status:'SIGNUP_REQUIRED', signupToken}`이어야 한다. 앱은 `/exchange`를 부르지 않는다 (`app:NATIVE_LOGIN.md`).
- Google은 Web 타입 Client ID를 서버 audience로 쓴다. 이 값은 API 서버의 Google Client ID와 같아야 한다 (`app:NATIVE_LOGIN.md`).
- Apple 네이티브 로그인은 서버가 audience `kr.co.pinnned`(앱)과 `kr.co.pinnned.web`(웹)을 모두 받아야 한다. 서버 코드는 두 값을 받고, 배포 환경변수에 둘 다 설정됐는지는 확인 필요 (`app:NATIVE_LOGIN.md`, `be:src/main/kotlin/udumeoli/tripphoto/auth/service/AppleTokenValidator.kt`).
- 카카오는 REST 키가 아니라 Native App Key를 쓰고, 콘솔에 번들 ID·패키지·서명 키 해시를 등록한다 (`app:NATIVE_LOGIN.md`).
- Apple 로그인은 iOS에서만 된다. Android에서 웹의 Apple 버튼을 어떻게 다루는지는 확인 필요 (`app:src/native-login.ts`).
- Google 로그인은 SDK에 남은 세션이 있으면 끊고 다시 로그인한다 (`app:src/native-login.ts`).
- 레거시: iOS는 `pinnned://login/callback?code=`를 받아 `https://www.pinnned.co.kr/login/callback?code=`로 넘긴다. 호환용으로 남아 있다 (`app:App.tsx`, `app:src/url-policy.ts`, `fe:src/shared/lib/app-login.ts`).

## 로그인 결과를 웹에 넣는 약속

- 앱은 www origin에서만 스크립트를 주입해 결과를 웹 저장소에 쓴다. 자격 증명은 URL·로그에 남기지 않는다 (`app:src/native-login.ts`).
- 저장소 키: localStorage `udumeoli:access-token`, `udumeoli:refresh-token`, sessionStorage `udumeoli:signup-token`, `udumeoli:pending-invite-code`. 웹이 이 키를 바꾸면 앱 브리지와 테스트도 함께 바꿔야 한다 (`app:src/native-login.ts`, `app:NATIVE_LOGIN.md`).
- 주입 스크립트는 이전 계정 토큰을 먼저 지우고 새 결과를 쓴 뒤 `location.replace`로 다시 연다. 메모리에 남은 이전 사용자를 버리려는 것이다 (`app:NATIVE_LOGIN.md`).
- 이동 경로: 가입 필요면 `/signup`, 대기 중 초대(6자)가 있으면 `/pot-join?inviteCode=`, 그 외 `/map-google`. 웹이 이 경로를 바꾸면 앱도 바꿔야 한다 (`app:src/native-login.ts`).

## 브리지 공통

- 브리지(공유·알림·햅틱)는 문서 시작 전에 주입되고 알림·햅틱은 로드가 끝날 때마다 다시 주입된다. 웹은 API 존재를 호출 시점에 확인한다 (`app:App.tsx`, `app:docs/push-notifications.md`, `app:docs/haptics.md`).
- 햅틱·알림 메시지는 보낸 페이지와 현재 페이지가 모두 정확히 `https://www.pinnned.co.kr`일 때만 처리한다 (`app:App.tsx`).
- 햅틱·알림은 새 네이티브 빌드에만 있다. 일반 브라우저와 이전 앱에는 없으므로 웹은 기능 감지를 한다 (`app:docs/haptics.md`, `app:docs/push-notifications.md`).

## 공유

- 앱이 `navigator.share`·`canShare`를 네이티브 공유 시트로 덮어쓴다. 웹은 표준 Web Share API 호출을 유지한다. Android WebView에 Web Share API와 blob 다운로드가 없어서다 (`app:src/share-bridge.ts`).
- 텍스트는 `text`와 `url`을 줄바꿈으로 합쳐 보내고, 파일은 첫 번째 하나만 보낸다 (`app:src/share-bridge.ts`).
- 파일 공유는 시트를 띄우면 성공으로 처리해 취소와 구분되지 않는다. 텍스트 공유는 iOS에서 닫으면 실패(`AbortError`)이고 Android는 닫아도 성공으로 처리된다 (`app:src/share-bridge.ts`).

## 햅틱

- API: `window.PinnnedHaptics?.selection()`, `.impact('light'|'medium'|'heavy'|'soft'|'rigid')`, `.notification('success'|'warning'|'error')`. 응답 없는 호출이다 (`app:docs/haptics.md`).
- 50ms 안의 중복 호출과 숨은 문서의 호출은 무시한다. 실제 진동은 보장하지 않는다 (`app:docs/haptics.md`).

## 푸시 알림

- API: `window.PinnnedNotifications.getPermission()`, `requestPermission()`, `getToken()`. 타임아웃 60초 (`app:src/notifications.ts`).
- 앱은 실행만으로 권한을 묻거나 토큰을 보내지 않는다. 웹이 사용자 클릭에 맞춰 부른다 (`app:docs/push-notifications.md`).
- `getToken()`은 허용된 경우에만 Expo 푸시 토큰을 준다(APNs·FCM 원본 아님). 서버가 APNs에 직접 보내려면 계약을 바꿔야 한다 (`app:docs/push-notifications.md`).
- `canAskAgain:false`면 다시 요청하지 않고 기기 설정 안내를 보여 준다 (`app:docs/push-notifications.md`).
- 발송 payload의 `data.url`에는 우리 웹 절대 주소, 상대 경로, 검증된 초대 스킴만 넣는다. 그 밖은 차단되고 홈이 열린다 (`app:src/notification-url.ts`).
- Android 채널 id는 `default`다 (`app:docs/push-notifications.md`).
- 웹·API 서버는 로그인 때 토큰을 갱신하고, 로그아웃·탈퇴·계정 전환 때 이전 계정의 기기 연결을 해제해야 한다 (`app:docs/push-notifications.md`).
- 서버 토큰 등록·해제 API와 발송은 아직 없다 (`app:docs/push-notifications.md`).

## 확인 방법

- 앱 레포는 비공개다. 권한 있는 계정에서 `gh api repos/Pinnned/pinnned-app/contents/<경로> --jq .content | base64 -d`로 위 출처 파일을 연다.
- 저장소 키 대조: `grep -rn "udumeoli:" src/shared/api/token-storage.ts src/features/auth/lib/signup-token.ts src/entities/travel-pot/lib/pending-invite.ts` (FE 레포)에 위 네 키가 모두 나와야 한다.
- `PinnnedApp` 대조: FE 레포에서 `grep -rn PinnnedApp src`.
