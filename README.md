# INUnity — 화면은 Next.js 한 벌, 앱은 웹뷰 셸만 있는 대학 커뮤니티 앱

> 커스텀 SNS 경진대회 출품작인 인천대 커뮤니티 앱의 프론트엔드 모노레포입니다.
> 적은 FE 인원으로 웹·앱을 함께 유지하려고 **네이티브 전용 화면 코드 없이** 앱을 만들었습니다. 새 화면은 Next.js 페이지 하나만 쓰면 앱에서도 동작합니다.

## 핵심 성과

- 네이티브 전용 화면 코드 **0** — 앱의 모든 화면이 웹(Next.js)
- 웹뷰↔앱 메시지 payload 타입을 컴파일 타임에 검사 (`packages/message-type`)
- 로그인은 웹 한 곳에서 처리하고, 앱은 그 결과를 SecureStore·쿠키로 동기화

## 기간 / 인원 / 기술 스택

- 기간: 2024-09 ~ 2025-01
- 역할: 최경민 Frontend Lead
- 스택: `Next.js 14 (App Router, SSR)` `Expo 51 (Expo Router)` `TypeScript` `TanStack Query 5` `Yarn Workspaces` `Tailwind CSS / NativeWind` `PWA`

## 구조

```text
packages/
├── inunity-web     # Next.js — 모든 화면. entities · features · widgets · shared 레이어
├── inunity-native  # Expo — 웹뷰 컨테이너, 인증 저장, 푸시, 네이티브 스택
├── message-type    # 웹↔앱 메시지 타입 (양쪽이 같은 타입을 import)
└── ui              # 공통 UI 컴포넌트
```

공통 의존성(TanStack Query 등)은 루트 `resolutions`로 버전을 하나로 고정합니다. React처럼 양쪽이 같이 쓰는 모듈의 버전이 어긋나면 런타임에서 깨지기 때문입니다.

## 설계 판단

| 문제 | 고른 방법 | 버린 대안과 이유 |
|---|---|---|
| 적은 인원으로 웹·앱 두 벌 유지 | 화면은 Next.js, 앱은 웹뷰 컨테이너만 갖는 하이브리드 | 웹·네이티브 각각 구현 → 기능마다 두 번 개발 |
| 웹뷰 앱의 전환이 웹처럼 보임 | `useNativeRouter` 훅: 웹뷰 안에서는 `router.push()` 대신 브릿지 메시지로 네이티브 Stack Navigation에 위임 (`inunity-web/hooks/useNativeRouter.ts`) | 웹 라우팅 그대로 → 스와이프 뒤로 가기·네이티브 전환 없음 |
| 브릿지 메시지가 문자열이라 오타·payload 불일치가 런타임에야 드러남 | `MessageEventType` enum + 제네릭 `Message<T>`로 이벤트별 payload 타입 강제, 받는 쪽은 `safeParseJson` | 문자열 이벤트 + `any` payload |
| 웹뷰 로그인과 앱 인증이 따로 놂 | 웹뷰 로그인 → 브릿지 → `AuthManager`가 SecureStore 저장 + 쿠키 동기화, 앱 생명주기에 맞춰 저장·복원 (`inunity-native/lib/AuthManager.ts`) | 앱에 로그인 화면을 따로 구현 |
| 같은 코드가 브라우저·모바일 웹·앱 웹뷰에서 다르게 동작해야 함 | User-Agent 식별자로 플랫폼 판별 (`inunity-web/lib/PlatformProvider.tsx`) | 화면마다 개별 분기 |
| 웹뷰마다 같은 API를 다시 호출 | SSR + TanStack Query dehydrate/hydrate(`lib/getDehydratedQuery.tsx`), `broadcastQueryClient`로 웹뷰 간 캐시 공유, PWA 에셋 캐싱 | 웹뷰별 독립 캐시 |

## 핵심 기능

- 게시판(카테고리·글·댓글), 공지, 알림, 프로필·내 활동, 온보딩
- 앱: 푸시 알림, 네이티브 스택 전환, 상태바 색(`ThemeColor` 메시지)

## 트러블슈팅

- **웹뷰 간 캐시 불일치**: 한 웹뷰에서 글을 쓰면 다른 웹뷰 목록에 반영되지 않음 → `broadcastQueryClient`로 쿼리 캐시를 웹뷰끼리 동기화
- **Expo 서버만 띄우면 환경 변수가 주입되지 않음**: 실행 스크립트에서 `EXPO_PUBLIC_WEB_URL`을 명령 앞에 직접 지정하도록 정리 (아래 실행 방법)
## 내가 한 일 (최경민)

- 역할: Frontend Lead · 커밋 187/216 (GitHub API author 기준, 2026-12-02)
- 모노레포 구조 설계, 메시지 타입 시스템, `useNativeRouter`, 통합 인증, 플랫폼 판별, SSR 캐시 공유
- 팀원이 웹·앱을 나눠 병렬로 개발할 수 있게 패키지 경계를 나눔

## 실행 방법

```bash
yarn install
yarn nextapp run dev       # Next.js 단독 실행
yarn run-ios-sim           # Next.js + iOS 시뮬레이터 (웹뷰 URL을 localhost로 고정)
yarn run-ios               # Next.js + iOS 실기기 (같은 Wi-Fi의 맥 IP 사용)
yarn run-android           # Next.js + 안드로이드 실기기
```

앱은 웹뷰로 Next.js 서버를 띄우므로 웹뷰 URL을 지정해야 합니다.

```env
# packages/inunity-native/.env.local
EXPO_PUBLIC_WEB_URL=http://<개발 머신 IP>:3000
```

Expo 서버만 띄울 때는 env가 주입되지 않아 직접 지정합니다: `EXPO_PUBLIC_WEB_URL=http://localhost:3000 yarn nativeapp start`

API 서버는 쿠키 인증 테스트 서버([inunity-cookie-test](https://github.com/INUnity-for-UNI/inunity-cookie-test))를 띄운 뒤 지정합니다.

```env
# packages/inunity-web/.env.local
NEXT_PUBLIC_API_URL=http://<API 서버 호스트>:8888
```
