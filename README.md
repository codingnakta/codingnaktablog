# CodingNakta · Firebase

이 버전은 ChatGPT Sites 계정 없이 Firebase Hosting, Authentication(Google), Firestore, Cloud Functions에서 운영합니다. Firebase 프로젝트는 `codingnaktablog`입니다. 기존 비공개 범위를 유지해 소유자가 로그인해야 글을 읽거나 편집할 수 있습니다. 사이트 주소를 아는 것만으로는 초안이나 발행된 글에 접근할 수 없습니다.

## 최초 배포

1. Node.js 22 이상에서 프로젝트 폴더를 열고 `npm ci`, `npm ci --prefix functions`를 실행합니다.
2. `npx firebase login`으로 Firebase 프로젝트에 배포 권한이 있는 Google 계정에 로그인합니다.
3. Firebase 콘솔의 Authentication → Sign-in method에서 Google을 활성화하고, Firestore Database에서 기본 데이터베이스를 만듭니다. 서버 함수는 서울(asia-northeast3)에 배포됩니다. Cloud Functions 배포에는 Blaze 요금제가 필요합니다. 프로젝트의 요금제와 예산은 소유자가 직접 결정합니다.
4. `functions/.env.codingnaktablog`에 `BLOG_OWNER_EMAIL=블로그에_로그인할_Google_이메일`을 입력합니다. 이 계정의 Google 검증 이메일만 서버에서 승인합니다. 이 파일은 Git에 포함되지 않습니다.
5. `npm run deploy`로 빌드·배포합니다. 명령이 성공하면 출력된 Hosting URL을 열고 로그인합니다. 설정은 firebase.json과 .firebaserc에 저장되어 있어 firebase init을 다시 실행할 필요가 없습니다. 같은 이름의 기존 Hosting 사이트나 Firestore 규칙을 운영 중이면 배포 전에 기존 구성을 확인하세요.

## 동작

홈·글 목록·RSS·편집기는 인증된 서버를 통해 Firestore의 articles 컬렉션을 읽습니다. 새 글은 임시저장 후 다시 열 수 있으며, 발행할 때만 발행본이 갱신됩니다. 동시에 편집한 요청은 Firestore 트랜잭션의 revision 검사로 충돌을 표시합니다. 예시 글 네 편은 초기 데이터이며 프로젝트 목록은 비어 있습니다. 사용자 글과 초안은 코드 저장소에 들어가지 않습니다.

로그인 페이지와 프로그램 파일은 Hosting에서 전달합니다. 인증이 필요한 HTML, RSS, 글 데이터는 HTTPS 함수가 전달합니다. 브라우저에서 Firestore에 직접 접근하는 규칙은 닫혀 있습니다. Analytics는 지원되는 브라우저에서 소유자 로그인 뒤 초기화합니다.

## 로컬 검증

Java 21 이상에서 `npm run build` 후 `npm test`를 실행하면 별도 데모 프로젝트의 Firestore 에뮬레이터로 초안, 발행, 수정 충돌을 검사합니다. 실제 Firebase DB는 사용하지 않습니다.
