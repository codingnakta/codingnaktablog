# CodingNakta · Firebase

발행된 글·글 목록·RSS는 로그인 없이 읽을 수 있습니다. 초안과 글 관리는 소유자 전용입니다. 별도 회원가입 화면은 없으며, 검증된 소유자 Google 계정만 블로그 관리 세션을 만들 수 있습니다. Firebase 프로젝트는 `codingnaktablog`입니다.

## 개발 환경

Node.js 24.12 이상과 Java 21 이상을 사용합니다. Cloud Functions 런타임도 Node.js 24입니다.

```sh
npm ci
npm ci --prefix functions
npm run build
npm run test:unit
npm test
```

`test:unit`은 외부 서비스 없이 권한·발행·삭제 로직을 검사합니다. `npm test`는 별도 `demo-codingnakta` 프로젝트의 Firestore 에뮬레이터로 저장·발행·충돌·삭제와 보안 규칙을 검사합니다. 실제 Firebase DB는 사용하지 않습니다. 최초 실행에는 에뮬레이터 다운로드를 위한 `storage.googleapis.com` 접근이 필요합니다.

로컬 실행 전 Git에서 제외된 `functions/.env.local`에 테스트용 `BLOG_OWNER_EMAIL=owner@example.test`를 설정하고 `npm run preview`를 실행합니다. 이 명령은 Auth 에뮬레이터용 프런트엔드를 빌드한 뒤 Hosting·Functions·Firestore·Auth 에뮬레이터를 `demo-codingnakta` 프로젝트로 실행합니다. 브라우저의 로컬 Google 로그인 화면에서도 같은 테스트 이메일을 사용합니다. 실제 Google 로그인이나 운영 DB는 사용하지 않습니다. Auth 에뮬레이터는 로컬 개발 용도입니다.

설정·캐시 경로에 쓰기 권한이 제한된 Cloud 환경에서는 실행 전에 다음을 설정합니다.

```sh
export XDG_CONFIG_HOME=/workspace/.config
export FIREBASE_EMULATORS_PATH=/workspace/.cache/firebase/emulators
mkdir -p "$XDG_CONFIG_HOME" "$FIREBASE_EMULATORS_PATH"
```

## 글 관리

- 방문자는 발행된 글만 볼 수 있습니다. 글 목록·검색·태그·RSS도 발행본만 사용합니다.
- `/login/`에서 소유자 Google 계정으로 로그인하면 글쓰기 메뉴가 나타납니다.
- 임시저장은 공개된 본문을 바꾸지 않습니다. 수정 발행할 때 발행본이 갱신됩니다.
- 발행 취소는 현재 내용을 초안으로 저장하고 목록·본문·RSS에서 공개를 중단합니다.
- 글 삭제는 확인 후 초안·발행본을 삭제합니다. 기본 예시 글도 삭제할 수 있으며 다시 나타나지 않습니다. 삭제는 되돌릴 수 없습니다.
- 저장·발행 취소·삭제는 revision 검사로 다른 탭의 변경과 충돌할 때 중단합니다.
- 카테고리는 마이페이지의 '카테고리'에서 만들고 이름·순서·하위 카테고리(2단계까지)와 상위 카테고리의 부제(선택, 60자)를 관리합니다. 글쓰기 화면에서 글마다 카테고리를 고릅니다. 방문자는 글 페이지 왼쪽 메뉴에서 카테고리별로 볼 수 있고, 상위 카테고리는 하위 카테고리 글까지 함께 보여 줍니다. 카테고리를 삭제하면 그 글은 미분류가 됩니다. 카테고리 목록은 Firestore `settings/categories` 문서에 저장됩니다.

## 프로젝트 관리

- 프로젝트 탭에서 소유자로 로그인하면 위쪽 버튼이 '프로젝트 만들기'로 바뀝니다. `/project-editor/`에서 이름·한 줄 소개·진행 상태(기획 중/개발 중/운영 대기/운영 중/일시 중단/개발 완료/운영 종료)·기간·기술 스택·저장소/사이트 주소·소개 본문을 작성합니다.
- 'GitHub에서 불러오기'로 GitHub 사용자의 공개 저장소를 골라 이름·설명·기술 스택·저장소/홈페이지 주소·기간·상태 추정값과 README(선택)를 새 프로젝트에 채웁니다. 브라우저가 GitHub 공개 API를 토큰 없이 직접 호출하므로 비공개 저장소는 보이지 않고, IP당 시간당 60회 제한이 있습니다. 불러온 내용은 저장 전 상태이며 확인 후 저장·발행합니다.
- 글쓰기에서 프로젝트를 고른 글은 그 프로젝트의 **연재**가 됩니다. 제목에 숫자를 쓰지 않아도 처음 발행한 순서대로 1편, 2편… 번호가 붙고(`lib/series.js`), 글 상단 배지·이전/다음 글·전체 목록, 프로젝트 페이지의 연재 목록, 글 목록 칩에 표시됩니다. 프로젝트 편집의 '연재 순서'에서 번호를 입력하거나 화살표로 순서를 바꾼 뒤 저장(발행)하면 반영되고, '쓴 순서로 되돌리기'로 원래 순서로 돌아갑니다. 순서는 프로젝트의 `series`(글 id 목록)로 저장되며, 목록에 없는 새 글은 뒤에 발행 순으로 붙습니다.
- 글이 여러 프로젝트에 걸치면 번호가 붙는 '연재 프로젝트'는 하나만 고르고, 나머지는 '관련 프로젝트'(최대 10개, 체크)로 답니다. 관련 프로젝트는 글 상단에 링크로 보이고, 그 프로젝트 페이지에는 번호 없이 '관련 글'로 따로 나옵니다(글의 `related`).
- 정렬: 글 목록은 최신순·오래된순·연재순(프로젝트별로 1편부터 묶고, 최근 이어 쓴 연재 먼저), 프로젝트 목록은 추천순·최근 활동순·오래된순·이름순을 고를 수 있고 주소(`?sort=`)에 남습니다. 프로젝트 페이지의 연재는 1편부터/최신편부터로 볼 수 있습니다.
- 기술 스택은 저장소의 `package.json`(하위 폴더 포함)·`requirements.txt`/`pyproject.toml` 의존성과 `vite.config.*`, `firebase.json`, `Dockerfile` 같은 설정 파일로 React·Vite·Firebase 등을 찾고(`lib/stack.js`), 그 뒤에 주요 언어와 토픽을 붙입니다. 도구가 보이면 HTML·CSS 같은 언어는 뺍니다. 이미 만든 프로젝트는 기술 스택 옆 '저장소에서 찾기'로 같은 방식으로 다시 채울 수 있습니다(직접 입력한 항목은 유지).
- 글과 마찬가지로 임시저장·발행·발행 취소·삭제가 있고, 방문자는 발행된 프로젝트만 봅니다. 프로젝트 주소는 `/project/?id=…`입니다.
- 글쓰기 화면에서 글마다 관련 프로젝트를 고르면 프로젝트 페이지의 '이 프로젝트를 다룬 글'에 모이고, 글 페이지에는 프로젝트 링크가 표시됩니다. 프로젝트를 삭제해도 연결된 글은 남습니다.
- 프로젝트는 Firestore `projects` 컬렉션에 저장됩니다.

기본 예시 네 편은 서버 초기 데이터이며, 삭제 기록을 DB에 보존해 재등장을 막습니다. 실제 글·초안은 Firestore의 `articles` 컬렉션에 저장됩니다. 브라우저의 직접 Firestore 읽기·쓰기는 차단하고 서버 API를 사용합니다.

Google 로그인을 시도한 다른 계정은 블로그 관리 세션을 받을 수 없습니다. 다만 Firebase Authentication의 사용자 레코드 생성까지 금지하는 기능은 별개이며 이 앱에서 설정하지 않습니다. 일반 방문자에게는 로그인이나 회원가입이 필요 없습니다.

## 최초 배포

1. `npx firebase login`으로 Firebase 프로젝트 배포 권한이 있는 Google 계정에 로그인합니다.
2. Firebase 콘솔의 Authentication → Sign-in method에서 Google을 활성화하고 기본 Firestore 데이터베이스를 만듭니다. 함수는 서울(`asia-northeast3`)에서 실행됩니다. Cloud Functions에는 Blaze 요금제가 필요하며 요금제·예산은 소유자가 결정합니다.
3. `functions/.env.codingnaktablog`에 `BLOG_OWNER_EMAIL=소유자의_Google_이메일`을 설정합니다. Git에 포함하지 않습니다. 로컬 에뮬레이터의 테스트 이메일과 구분합니다.
4. `NEXT_PUBLIC_FIREBASE_EMULATORS`가 설정되지 않은 상태에서 `npm run deploy`를 실행합니다. 이 명령은 운영 설정으로 다시 빌드하고 Hosting·Functions·Firestore 규칙을 배포합니다. 기존 리소스를 운영 중이면 배포 전 구성을 확인하세요.

설정은 `firebase.json`과 `.firebaserc`에 있으므로 `firebase init`은 필요 없습니다. Analytics는 소유자 로그인 후 지원되는 운영 브라우저에서만 초기화합니다.

## GitHub 자동 배포

`main` push → 빌드·테스트 → Firebase 배포 워크플로가 `.github/workflows/firebase-deploy.yml`에 있습니다. 최초 Google Cloud 연결과 GitHub 변수 하나를 등록하는 방법은 [자동 배포 연결 안내](docs/firebase-github.md)를 참고하세요. 연결 전에는 자동 배포가 완료되지 않습니다.
