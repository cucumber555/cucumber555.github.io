54 학급 홈페이지 로그인/보드 업데이트 (구성 파일)

기존 54 폴더의 다른 파일은 삭제하지 말고 아래 파일만 추가/덮어쓰기하세요.

덮어쓰기: index.html
추가: login.html, board.html, board/index.html, profile.html, settings.html, auth.js, 404.html, supabase/schema.sql, UPDATE_README.txt

중요한 제한/설치 단계:
1) 이 ZIP은 UI와 연결 코드를 포함하지만, 실제 인증/DB 기능을 활성화하려면 Supabase 프로젝트를 설정해야 합니다.
2) Supabase Authentication에서 학생별 계정을 만들어야 합니다. 아이디는 username@class54.invalid 형태의 가상 이메일로 매핑됩니다. 예 nses20265401@class54.invalid. 엑셀의 임시 비밀번호는 공개 GitHub 저장소에 절대 업로드하지 마세요.
3) Supabase URL 및 anon key를 auth.js의 YOUR_SUPABASE_URL / YOUR_SUPABASE_ANON_KEY에 설정하세요. service-role key는 이 파일에 절대 입력하지 마세요.
4) Supabase SQL Editor에서 supabase/schema.sql을 검토 후 실행하세요. 보안 정책과 저장소 bucket 설정은 선생님/보호자 도움을 받아 점검해야 합니다.
5) Storage에 avatars, board-files bucket을 생성하세요. 공개 파일 링크는 학급 구성원 외에도 링크를 아는 사람이 접근할 수 있으므로 개인정보/얼굴 사진/학교 정보 등 민감 파일 업로드는 피하세요.
6) 23 학생 계정 + 테스트 + 선생님 계정은 Auth Dashboard에서 수동 생성 및 class_profiles 등록이 필요합니다. Auth 사용자 생성 시 synthetic email(username@class54.invalid)을 사용합니다. class_profiles id는 해당 auth user UUID와 맞아야 합니다. role은 teacher, owner, test 중 관리 권한 계정에만 지정하고 학생은 student.
7) 임시 비밀번호는 계정별로 개별 변경하세요. 엑셀의 공통 임시 비밀번호는 계정 유출 위험이 있으므로 계정 초기화 후 별도로 전달하세요.
8) 이 프런트엔드는 완전한 관리자 권한/멤버별 실시간 온라인 관리/공지 핀/댓글 삭제/좋아요 집계/방 배경 저장/방 비밀번호 해시 설정까지 완성된 운영 제품은 아닙니다. SQL/JS는 검토용 초안이며 RLS의 self-reference 문제와 권한 검증 등 추가 보안 검토가 필요합니다. 실사용 전 보안 테스트 필수.
9) GitHub Pages의 404 route fallback은 /54/board/<code> 경로가 사이트 404 처리에 걸릴 수 있습니다. Pages의 404 fallback에서 54 경로 처리가 제한되므로, 직접 링크가 안 열리면 /54/board/index.html?room=<code>로 접속하세요.
