<div align="center">

### 인천대학교 학생 커뮤니티, INUnity

게시판 · 공지 · 알림 · 프로필을 하나의 앱에서.<br/>
이 저장소는 INUnity의 **웹 화면과 네이티브 셸을 함께 담은 프론트엔드 모노레포**입니다.

<br/>

![Next.js 14](https://img.shields.io/badge/Next.js-14-000000?logo=nextdotjs&logoColor=white)
![Expo SDK 51](https://img.shields.io/badge/Expo-SDK%2051-000020?logo=expo&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![TanStack Query](https://img.shields.io/badge/TanStack%20Query-5-FF4154?logo=reactquery&logoColor=white)
![Yarn Workspaces](https://img.shields.io/badge/Yarn-Workspaces-2C8EBB?logo=yarn&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-06B6D4?logo=tailwindcss&logoColor=white)

<sub>커스텀 SNS 경진대회 출품작 · 2024.09 – 2025.01</sub>

</div>

---

### 목차

- [한 줄 요약](#한-줄-요약)
- [패키지 구성](#패키지-구성)
- [아키텍처 — 화면은 웹, 셸은 네이티브](#아키텍처--화면은-웹-셸은-네이티브)
- [타입 안전한 메시지](#타입-안전한-메시지)
- [이런 문제를 이렇게 풀었습니다](#이런-문제를-이렇게-풀었습니다)
- [프로젝트 구조](#프로젝트-구조)
- [시작하기](#시작하기)
- [관련 저장소](#관련-저장소)

---

## 한 줄 요약

INUnity는 **하이브리드 앱**입니다. 모든 화면은 Next.js 웹으로 만들고, Expo 앱은 그 웹을
띄우는 웹뷰 컨테이너와 네이티브만 할 수 있는 일(푸시, 인증 저장, 화면 전환)을 맡습니다.
화면을 네이티브로 따로 구현한 곳은 없습니다. **새 화면은 Next.js 페이지 하나만 만들면 앱에서도 동작합니다.**

적은 프론트엔드 인원으로 웹과 앱을 두 벌 유지할 수 없어서 고른 구조입니다.

---

## 패키지 구성

```mermaid
flowchart LR
    subgraph repo["inunity-front (Yarn Workspaces)"]
        direction TB
        W["🌐 inunity-web<br/>Next.js — 모든 화면"]
        N["📱 inunity-native<br/>Expo — 웹뷰 컨테이너 · 푸시 · 인증"]
        M["🔗 message-type<br/>웹↔앱 메시지 타입"]
        U["🧩 ui<br/>공통 UI 컴포넌트"]
    end

    server["🗄️ inunity-server"]

    W --> M
    N --> M
    W --> U
    N <-->|"postMessage"| W
    W -->|REST| server
```

| 패키지 | 맡는 일 |
| --- | --- |
| `inunity-web` | 게시판 · 글 · 댓글 · 공지 · 알림 · 프로필 · 온보딩. `entities` · `features` · `widgets` · `shared` 레이어로 나눔 |
| `inunity-native` | 웹뷰 컨테이너, 네이티브 스택 전환, FCM 푸시, SecureStore · 쿠키 인증 동기화 |
| `message-type` | 두 패키지가 같이 import하는 메시지 타입과 안전한 JSON 파싱 |
| `ui` | 공통 컴포넌트 · 스타일 |

React · TanStack Query처럼 두 앱이 같이 쓰는 모듈은 루트 `resolutions`로 버전을 하나로 고정합니다.
버전이 어긋나면 런타임에서 깨지기 때문입니다.

---

## 아키텍처 — 화면은 웹, 셸은 네이티브

웹뷰 하나 안에서 모든 화면이 바뀌면 앱처럼 느껴지지 않습니다. 그래서 웹의 화면 이동을
네이티브 스택에 맡깁니다.

```mermaid
flowchart TD
    A["웹에서 화면 이동"] --> B{"웹뷰 안인가?<br/>(User-Agent 식별자)"}
    B -->|"아니오 (브라우저)"| C["Next.js router.push()"]
    B -->|"예"| D["useNativeRouter → 브릿지 Navigation 메시지"]
    D --> E["셸이 새 웹뷰 화면을 Stack에 push"]
    E --> F["네이티브 전환 · 스와이프 백"]
```

- `useNativeRouter` 훅(`inunity-web/hooks/useNativeRouter.ts`)이 환경에 따라 웹 라우팅과 네이티브 위임을 나눕니다. 페이지 코드는 환경을 신경 쓰지 않습니다.
- 플랫폼 판별은 User-Agent 식별자로 합니다(`inunity-web/lib/PlatformProvider.tsx`) — 브라우저 / 모바일 웹 / 앱 웹뷰.

---

## 타입 안전한 메시지

웹뷰와 앱은 `postMessage`로 문자열만 주고받습니다. 문자열 이벤트에 `any` payload를 쓰면
오타나 payload 불일치가 런타임에야 드러나므로, 메시지 타입을 별도 패키지로 떼어 양쪽이 같이 씁니다.

```ts
// packages/message-type/message-type.ts
export enum MessageEventType {
  Login = "login",
  Logout = "logout",
  Auth = "auth",
  Navigation = "navigation",
  ThemeColor = "themeColor",
  Page = "page",
  // …
}
```

- 이벤트 종류는 `MessageEventType` enum, payload는 제네릭 `Message<T>`로 이벤트별 타입을 컴파일 타임에 강제합니다.
- 받는 쪽은 `safeParseJson`으로 파싱해, 모르는 메시지가 와도 앱이 죽지 않습니다.

---

## 이런 문제를 이렇게 풀었습니다

### 1. 웹뷰에서 로그인해도 앱은 모른다

#### **문제**
로그인은 웹 화면에서 일어나는데, 푸시 토큰 등록처럼 앱이 직접 해야 하는 일에도 인증이 필요했습니다.
앱에 로그인 화면을 따로 만들면 인증 로직이 두 벌이 됩니다.

#### **해결**
웹뷰 로그인 결과를 브릿지로 앱에 넘기고, `AuthManager`(`inunity-native/lib/AuthManager.ts`)가
**SecureStore에 저장하고 쿠키를 동기화**합니다. 앱 생명주기(백그라운드 · 복귀)에 맞춰 저장 · 복원하므로,
인증 로직은 웹 한 곳에만 있습니다.

### 2. 웹뷰마다 같은 API를 다시 부른다

#### **문제**
화면을 push할 때마다 새 웹뷰가 떠서, 앞 화면에서 이미 받은 데이터를 다시 요청했습니다.
한 웹뷰에서 글을 써도 다른 웹뷰의 목록에는 반영되지 않았습니다.

#### **해결**
- Next.js SSR + TanStack Query dehydrate/hydrate(`lib/getDehydratedQuery.tsx`, `shared/ui/Hydration.tsx`)로 첫 화면을 서버에서 데이터와 함께 그립니다.
- `broadcastQueryClient`로 **웹뷰끼리 쿼리 캐시를 공유**합니다(`shared/ui/Providers.tsx`).
- PWA 에셋 캐싱으로 웹뷰가 새로 떠도 정적 리소스를 다시 받지 않습니다.

### 3. 웹 페이지가 앱의 상태바 · 화면 영역을 모른다

앱마다 상단 상태바 색과 세이프에어리어가 다릅니다. 웹이 `ThemeColor` 메시지로 현재 화면의 색을
앱에 알리고, 세이프에어리어는 웹의 `SafeAreaView` 위젯이 처리합니다.

---

## 프로젝트 구조

```
packages/
├── inunity-web/
│   ├── app/              # Next.js App Router 페이지
│   ├── entities/         # article · comment · notice · notification · profile …
│   ├── features/         # board · home · notice · notification · onboarding · profile
│   ├── widgets/          # AppBar · SafeAreaView · NavItem
│   ├── shared/           # ui(Providers · Hydration) · types · utils
│   ├── hooks/useNativeRouter.ts
│   └── lib/              # PlatformProvider · getDehydratedQuery
├── inunity-native/
│   ├── app/              # Expo Router 화면 (탭 · 웹뷰 스택)
│   ├── components/CustomWebView.tsx
│   ├── lib/              # AuthManager · MessageManager
│   └── hooks/            # useNotification · useCookies
├── message-type/         # MessageEventType · Message<T> · safeParseJson
└── ui/                   # 공통 컴포넌트
```

---

## 시작하기

```bash
yarn install

yarn nextapp run dev     # Next.js 단독 실행
yarn run-ios-sim         # Next.js + iOS 시뮬레이터 (웹뷰 URL을 localhost로 고정)
yarn run-ios             # Next.js + iOS 실기기 (같은 Wi-Fi의 개발 머신 IP 사용)
yarn run-android         # Next.js + 안드로이드 실기기
yarn lint
```

앱은 웹뷰로 Next.js 서버를 띄우므로 웹뷰 URL을 지정해야 합니다.

```env
# packages/inunity-native/.env.local
EXPO_PUBLIC_WEB_URL=http://<개발 머신 IP>:3000
```

Expo 서버만 띄울 때는 env가 주입되지 않아 직접 지정합니다.

```bash
EXPO_PUBLIC_WEB_URL=http://localhost:3000 yarn nativeapp start
```

API는 쿠키 인증 테스트 서버([`inunity-cookie-test`](https://github.com/INUnity-for-UNI/inunity-cookie-test))를 띄운 뒤 지정합니다.

```env
# packages/inunity-web/.env.local
NEXT_PUBLIC_API_URL=http://<API 서버 호스트>:8888
```

> 모노레포 의존성은 조심해서 다뤄야 합니다. 특히 React처럼 두 앱이 같이 쓰는 모듈의 버전을 바꿀 때는 루트 `resolutions`를 먼저 확인하세요.

---

## 관련 저장소

| 저장소 | 역할 |
| --- | --- |
| [`inunity-server`](https://github.com/INUnity-for-UNI/inunity-server) | 백엔드 API |
| [`inunity-ai-server`](https://github.com/INUnity-for-UNI/inunity-ai-server) | AI 서버 |
| [`inunity-cookie-test`](https://github.com/INUnity-for-UNI/inunity-cookie-test) | 개발용 쿠키 인증 테스트 서버 |

<div align="center">

**INUnity** · INUnity for UNI

</div>
