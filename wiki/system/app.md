---
status: draft
owner: fe
sources: [fe#194, app:App.tsx, app:src/url-policy.ts, app:app.json, app:eas.json, fe:src/shared/lib/app-login.ts, fe:src/shared/api/google-analytics.ts]
verified: 2026-12-02
---

# 모바일 앱 기반 정보

## 출처

- 앱 레포는 [Pinnned/pinnned-app](https://github.com/Pinnned/pinnned-app)이며, 이 쪽의 `app:`는 해당 레포 경로다. 앱 레포 출처는 로컬 커밋 `7e5034d`에서 확인했으며 접근 권한이 없는 리뷰어는 FE 출처와 구분해 재검증한다 (앱 레포 Git origin, `app:App.tsx`).

## 웹과 앱 사이의 약속

| 항목 | 약속·확인 범위 | 출처 |
| --- | --- | --- |
| 앱 구조 | Expo/React Native 앱이 운영 웹 `https://www.pinnned.co.kr`를 WebView로 표시한다. 운영 웹 변경은 새 앱 배포 없이 앱 화면에도 반영된다 | `app:App.tsx`, `app:src/url-policy.ts`의 `HOME_URL` |
| 초대 진입 | `pinnned://pot-start?inviteCode=<초대코드>`로 앱을 열고 초대 코드를 웹 참여 흐름에 전달한다. 앱 실행과 초대 화면 이동은 별개이므로 구버전 호환을 가정하지 않는다 | fe#194, `app:src/url-policy.ts`의 `appInviteUrl` |
| iOS 로그인 복귀 | `pinnned://login/callback?code=<교환코드>`는 초대 링크와 별개인 iOS 로그인 복귀 경로다. 초대 링크 처리 변경 시 이 경로를 유지한다 | `fe:src/shared/lib/app-login.ts`, `fe:src/pages/login-callback/ui/LoginCallbackPage.tsx`, `app:App.tsx`, `app:src/url-policy.ts`의 `appLoginCallbackUrl` |
| 앱 내부 판별 | 웹은 User-Agent의 `PinnnedApp` 표시로 앱 WebView를 구분한다. 앱 내부에 앱 실행 유도 팝업을 다시 표시하지 않는다 | `app:App.tsx`, `fe:src/shared/api/google-analytics.ts`, fe#194 |
| 설치·업데이트 | App Store ID는 `6826485099`이며 설치·업데이트 링크가 같은 앱을 가리켜야 한다 | fe#194, `app:eas.json`의 `ascAppId` |
| 초대 지원 버전 | 초대 스킴으로 화면 이동을 확인한 버전은 iOS `1.0.1`이다. 이전 모든 버전의 지원 여부까지 입증한 최소 버전 비교는 아니다 | fe#194 본문, `app:app.json` |

## 확인 필요

- Android의 현재 내부·비공개 테스트 및 정식 출시 상태는 코드·EAS 설정으로 확정할 수 없다. Play Console에서 확인한다 (`app:eas.json`은 제출 설정만 포함).
- 비공개 앱 레포의 배포 바이너리와 로컬 코드 일치 여부, 버전별 초대 지원 범위는 앱 릴리스 근거로 재검증한다 (fe#194의 확인 범위는 iOS `1.0.1`).
