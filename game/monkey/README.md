# MONKEY HUNTER

3D 브라우저 아케이드 슈팅 프로토타입입니다. 몽키 캐릭터는 장난꾸러기 훈련용 드론으로 표현되며, 에너지 블래스터로 표적을 맞히는 비폭력적인 아케이드 방식입니다.

## 실행 방법
1. ZIP 압축을 풉니다.
2. `monkey-hunter` 폴더에서 로컬 웹 서버를 실행합니다.
   - VS Code의 Live Server 확장 사용
   - 또는 Python이 설치되어 있다면 터미널에서 `python -m http.server 8000`
3. 브라우저에서 `http://localhost:8000`을 엽니다.

`index.html`을 파일 탐색기에서 직접 여는 방식(`file://`)은 브라우저의 모듈 보안 정책 때문에 작동하지 않을 수 있습니다.

## 현재 포함된 기능
- Three.js 기반 3D 정글 훈련장
- 몽키 훈련 드론 생성 및 움직임
- PC: WASD 이동, 마우스 조준, 클릭 발사
- 모바일: 가상 조이스틱 이동, 화면 드래그 조준, FIRE 버튼
- 스테이지별 60초 제한 시간
- 30개 스테이지 및 단계별 목표 수 증가
- 처치 보상 코인, 스테이지 클리어 보상 코인
- 30스테이지 완주 시 추가 500코인
- 브라우저 로컬 저장(코인, 무기 레벨, 최고 기록)
- 4종 무기 구매 및 장착 상점\n- 스테이지별 목표 수, 표적 속도, 크기, 동시 출현 수 증가

## 아직 연결하지 않은 기능
- Supabase 온라인 전체 랭킹
- 계정 로그인/닉네임 연동
- Web Audio로 생성하는 오리지널 정글 아케이드 배경음악\n- 발사할 때마다 재생되는 에너지 레이저 효과음\n- 상단 SOUND ON/OFF 버튼으로 소리 제어
- 정식 3D 모델/애니메이션 에셋

온라인 랭킹을 추가하려면 Supabase 프로젝트 URL과 anon key, 테이블 및 RLS 정책을 별도로 설정해야 합니다. 비밀 키(service_role)는 브라우저 코드에 넣지 마세요.

Three.js는 CDN에서 불러오므로 실행 시 인터넷 연결이 필요합니다.


### v0.4 audio behavior
- Background music now plays only during active gameplay. It stops on the main menu, pause screen, shop/ranking overlays, and result screen, and resumes when gameplay resumes.


### v0.5 weapon update
- Each of the four weapons now has a distinct first-person 3D model and accent color.
- Pulse Blaster: balanced single-shot weapon.
- Quickshot Blaster: fast single-lane rapid fire with a twin-barrel model.
- Twin Pulsar: two simultaneous firing lanes with a dual-barrel model.
- Plasma Cannon: five spread firing lanes, slower cadence, and a large plasma-cannon model.
- Weapon-specific colored energy beams and muzzle flashes.
- Shop now displays each weapon's performance profile.
- Existing stage progression, coin economy, local saves, and gameplay-only music behavior are retained.
