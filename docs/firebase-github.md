# GitHub → Firebase 자동 배포 최초 연결

`main`에 push하면 빌드·단위 테스트·Firestore 에뮬레이터 테스트가 모두 통과한 뒤 Hosting, Functions, Firestore 규칙을 배포합니다. PR에서는 검사만 합니다. 배포 키를 저장하지 않고 GitHub OIDC / Google Workload Identity Federation으로 단기 권한을 받습니다.

## 1. Google Cloud에서 한 번 연결

`codingnaktablog` 프로젝트의 IAM 관리와 API 활성화 권한이 있는 계정으로 [Google Cloud Shell](https://console.cloud.google.com/cloudshell/editor?project=codingnaktablog)을 엽니다. 저장소에 아래 파일이 반영된 후 실행합니다.

```bash
git clone https://github.com/codingnakta/codingnaktablog.git
cd codingnaktablog
bash scripts/connect-github-firebase.sh
```

기존 체크아웃을 사용한다면 파일이 반영된 브랜치로 업데이트한 뒤 스크립트만 실행합니다. PR이 아직 병합되지 않았다면 PR 브랜치를 체크아웃하세요.

스크립트는 전용 서비스 계정과 `codingnakta-github` 인증 풀을 만들고 이 저장소의 `main`에서만 사용할 수 있게 제한합니다. 배포에 필요한 프로젝트별 역할과 기본 런타임 서비스 계정 사용 권한을 부여하며 기존 IAM 바인딩을 지우지 않습니다. 인증 풀·서비스 계정 이름이 같은 기존 설정이 있다면 목적을 확인한 후 실행하세요. 스크립트는 반복 실행할 수 있으나 클라우드 실행은 아직 검증하지 않았습니다.

출력되는 `GCP_PROJECT_NUMBER` 값을 복사합니다. 이 값은 프로젝트 ID(`codingnaktablog`)와 다른 숫자이며 비밀키가 아닙니다.

## 2. GitHub 변수 설정

[저장소 Settings → Secrets and variables → Actions → Variables](https://github.com/codingnakta/codingnaktablog/settings/variables/actions)에서 다음 Repository variable을 등록합니다.

| 이름 | 값 |
|---|---|
| `GCP_PROJECT_NUMBER` | 위 스크립트가 출력한 프로젝트 번호 |
| `BLOG_OWNER_EMAIL` | 선택: 소유자 Google 이메일. 생략 시 `codingnakta@gmail.com` |

서비스 계정 JSON 키나 `FIREBASE_TOKEN`은 필요하지 않습니다. `.env` 파일도 커밋하지 않습니다. 워크플로가 배포 직전 소유자 설정 파일을 생성합니다.

## 3. 첫 자동 배포

워크플로와 코드 변경을 `main`에 반영합니다. [Actions](https://github.com/codingnakta/codingnaktablog/actions)에서 **Verify and deploy Firebase** 실행을 확인합니다. 이미 `main`에 반영했다면 **Run workflow**로 실행할 수 있습니다. 테스트 실패나 연결 설정 누락 시 배포가 중단됩니다.

Blaze 요금제, Google 인증 제공업체, Firestore DB는 기존 Firebase 프로젝트에서 준비되어 있어야 합니다. 최초 성공 로그 전에는 연결·배포가 완료된 것으로 간주하지 마세요. IAM 전파에는 시간이 걸릴 수 있습니다. 비용·기존 리소스 정책을 바꾸거나 배포 오류를 피하려고 권한을 무작정 늘리지 말고 실패한 단계와 메시지를 확인하세요.
