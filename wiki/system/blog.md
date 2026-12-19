---
status: current
owner: fe
sources: [blog:README.md, blog:astro.config.mjs, blog:src/content.config.ts, blog:src/lib/content.mjs, blog:src/layouts/Layout.astro, blog:scripts/release.mjs, blog:scripts/verify-build.mjs, blog:scripts/preview-build.mjs]
verified: 2026-12-02
---

# 블로그

Pinnned 팀의 개발·제품·팀·일상·여행 글을 싣는 Astro 정적 블로그. 웹 서비스와 따로 돈다 (`blog:README.md`).

## 상태

- 아직 배포·도메인 연결·호스팅이 정해지지 않았고 배포 명령이 없다 (`blog:README.md`). 레포에 CI 워크플로도 없다 (2026-12-02 직접 확인).
- 원고 4개는 모두 `sample: true` 예시 글이라 정식 빌드에는 글이 없고, 그래서 지금은 릴리스 빌드가 실패한다 (`blog:README.md`, `blog:scripts/release.mjs`).
- 서브도메인 루트 배포를 전제로 만들었다. 하위 경로(`/blog`)에 붙이려면 설정을 바꿔야 한다 (`blog:README.md`).

## 글 작성 규칙

- 원고는 `content/blog/`에 소문자 영문·숫자·하이픈 파일명으로 둔다. 파일명이 주소가 되므로 발행 후 바꾸지 않는다 (`blog:README.md`).
- front matter 형식은 `blog:src/content.config.ts`가 강제한다. updated는 실제로 고쳤을 때만 쓴다 (`blog:README.md`).
- author는 등록된 작성자 이름과 같아야 빌드된다. 지금은 단체 프로필 하나이고, 실명·사진은 임의로 만들지 않는다 (`blog:README.md`).
- 본문은 H2부터 쓴다. H1은 제목에서 만들어진다 (`blog:README.md`).
- 공개 글은 draft도 sample도 아니고 date가 지난 글이다. 예약 발행이 없어서 미래 날짜 글은 그 날 이후 다시 빌드·배포해야 나온다 (`blog:src/lib/content.mjs`, `blog:README.md`).
- 예시 여행 사진은 앱 온보딩 에셋이다. 실제 글에는 원고에 맞는 이미지와 사용 권리를 확인한다 (`blog:README.md`).

## 빌드·릴리스

- 배포 전 순서는 `pnpm check` → `pnpm test` → `SITE_URL` 설정 → `pnpm build:release` → `pnpm verify:build`다 (`blog:README.md`).
- `build:release`는 `SITE_URL`이 없거나 https가 아니거나 localhost일 때, 예시 글 포함 옵션이 켜졌을 때, 발행된 실제 글이 없을 때 실패한다 (`blog:scripts/release.mjs`).
- `build:preview`는 예시 글을 넣고 전체를 noindex로 빌드한다. 이 결과물은 공개 배포하지 않는다 (`blog:scripts/preview-build.mjs`).
- canonical·og:url·RSS·사이트맵 주소는 모두 `SITE_URL`로 만든다 (`blog:src/layouts/Layout.astro`).

## 웹 서비스와의 관계

- 블로그 헤더의 시작 버튼은 `https://www.pinnned.co.kr/`을 새 탭으로 연다 (`blog:src/layouts/Layout.astro`).
- 로고·파비콘·`brand.css`는 서비스 원본의 복사본이다. 서비스 브랜드·토큰이 바뀌면 손으로 같이 고친다 (`blog:README.md`).

## 확인 필요

- 블로그 도메인과 호스팅.
