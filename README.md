# Nightbot Fishing Game

유튜브 Nightbot `$(urlfetch URL)` 기반 낚시 게임. Next.js 15.5 / Prisma 6 / PostgreSQL.

## 기능
- `!낚시`: 5분 서버 쿨다운, 50종 물고기
- 등급 확률: 일반 70%, 희귀 20%, 영웅 8%, 전설 2%
- `!판매`: 보관한 미판매 물고기를 전부 판매하고 포인트 지급
- `!내정보`: 보유 포인트 및 보관 물고기 확인
- `!도감`: 발견한 물고기 도감 확인
- `!랭킹`: 포인트 TOP 5
- 플레이어 식별은 Nightbot-User 헤더의 provider + providerId 사용

## 초보자 설치 안내
1. GitHub에서 새 저장소를 만들고 이 폴더의 파일을 업로드합니다.
2. Vercel에서 해당 GitHub 저장소를 Import 합니다.
3. PostgreSQL 데이터베이스를 만들고 연결 주소를 복사합니다.
4. Vercel > Settings > Environment Variables 에 다음 값을 등록합니다.
   - `DATABASE_URL`: PostgreSQL 연결 주소
   - `NIGHTBOT_API_KEY`: 길고 무작위인 비밀 문자열
5. 로컬 터미널에서 `npm install` 후 `.env` 파일을 만들고 `DATABASE_URL`을 입력합니다.
6. `npx prisma migrate dev --name init` 실행 후 `prisma/migrations` 폴더를 GitHub에 업로드합니다.
7. Vercel에 재배포합니다. 빌드 스크립트가 Prisma Client를 생성합니다.
8. Nightbot 명령어를 등록합니다.

## Nightbot 명령어
각 URL의 `YOUR-DOMAIN`을 Vercel 도메인으로, `YOUR-KEY`를 NIGHTBOT_API_KEY 값으로 교체합니다.

- `낚시` 응답: `$(urlfetch https://YOUR-DOMAIN/api/fish/catch?key=YOUR-KEY)`
- `판매` 응답: `$(urlfetch https://YOUR-DOMAIN/api/fish/sell?key=YOUR-KEY)`
- `내정보` 응답: `$(urlfetch https://YOUR-DOMAIN/api/fish/me?key=YOUR-KEY)`
- `도감` 응답: `$(urlfetch https://YOUR-DOMAIN/api/fish/collection?key=YOUR-KEY)`
- `랭킹` 응답: `$(urlfetch https://YOUR-DOMAIN/api/fish/leaderboard?key=YOUR-KEY)`

Nightbot 명령어 이름은 `낚시`, `판매`, `내정보`, `도감`, `랭킹`으로 각각 등록합니다. 이름 입력 시 느낌표는 붙이지 않습니다. `낚시`는 서버에서 5분 제한을 적용하므로 Nightbot 명령어 쿨다운은 0~1초로 둡니다. 나머지는 5초 권장.

## 주의
- API 키를 GitHub에 올리지 마세요. Vercel 환경변수에만 저장하세요.
- Nightbot의 `Nightbot-User` 요청 헤더가 있어야 플레이어별 저장이 됩니다. Nightbot 명령어를 실제 YouTube 라이브 채팅에서 테스트하세요.
- 현재 구현은 간단한 첫 버전입니다. 동일 계정 다중 동시 요청의 강한 동시성 제어, 관리자 초기화, 장비/상점 기능은 포함하지 않았습니다.
