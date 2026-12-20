# Hill Dickinson Stadium 3D — Everton FC Open World

GitHub Pages 호스팅을 위한 멀티 파일 Three.js(`0.187.0`) 3D 오픈월드 프로젝트입니다.

## 프로젝트 구조

```text
.
├── .nojekyll
├── index.html
├── README.md
├── css/
│   └── styles.css
├── src/
│   ├── config.js
│   ├── main.js
│   ├── engine/
│   │   ├── photoreal.js      # PBR 절차적 텍스처(벽돌·화강암·유리 커튼월·지붕 패널·잔디)
│   │   ├── postfx.js         # MSAA4x · GTAO · Bloom · 필름 그레이딩
│   │   ├── renderer.js       # 물리 하늘 · PMREM IBL · 공유 PBR 머티리얼
│   │   └── textures.js       # 채널 레터링 · 건축 사인 · 유니폼 · 보드 텍스처
│   ├── world/
│   │   └── stadium.js        # 수직 벽돌 핀 파사드 · 곡면 지붕 트러스 · 엔진하우스 · 실내
│   └── characters/
│       └── legends.js        # 레전드 4인 스탠디 & 아바타
├── scripts/
│   └── generate_assets_nanobanana3.py
├── assets/
│   ├── legends/              # baines.png, jagielka.png, cahill.png, ferguson.png, portrait_*.jpg
│   ├── models/               # GLB/GLTF 모델 오버라이드 경로
│   └── textures/             # crest.png, crest_relief.png, crest_relief_normal.png
└── references/               # 참고 이미지 (input_file_0.png ~ 9.png)
```

## 실행 방법

ES Modules를 사용하므로 `index.html`을 직접 여는 대신 로컬 서버 또는 GitHub Pages로 실행하세요.

```bash
python3 -m http.server 8000
# 브라우저에서 http://localhost:8000 접속
```

---

## 🏗️ 실사 외관 리모델링 (v3)

첨부된 **Hill Dickinson Stadium** 외관·내부 레퍼런스 이미지를 기준으로 기존 단일 벽돌 박스 및 네온 박스 간판을 전면 재설계했습니다.

**외벽 & 파사드**
- **수직 벽돌 핀 + 유리 커튼월 리듬**: 깊고 차분한 리버풀 적갈색 벽돌(`makeDockBrickPBR`, 1024px albedo + Sobel normal + roughness)을 월드 스케일 UV 로 적용하고, 4면 외벽과 4개 코너 드럼에 수직 벽돌 필라스터·블랙 스틸 멀리언·따뜻한 호스피탈리티 실내조명이 비치는 리세스드 유리 커튼월(`makeCurtainWallGlassPBR`)을 `InstancedMesh` 로 구성
- **화강암 기단 & 안벽**: `makeDarkGranitePBR` 로 1층 블랙 스틸 포디움·로비 글레이징·브램리 무어 도크 안벽 석재를 입체적으로 구현

**곡면 지붕 & 노출 철골 트러스**
- **스탠딩심 실버 알루미늄 배럴 지붕**: 이중 쉘(외피 + 따뜻한 금빛을 반사하는 리브드 소핏)과 닫힌 다크 스틸 파시아 엣지로 실제 두께감 구현
- **강철 워런 트러스 & 반투명 폴리카보네이트 내측 밴드**: 지붕 개구부 및 캔틸레버 하부에 방사형 상·하현 트러스/대각 웨브를 배치하고, 피치 내부 레퍼런스와 동일한 반투명 폴리카보네이트 채광 밴드와 상부 클레어스토리 유리벽을 반영

**입체 채널 레터링 간판 & 청동 엠블럼 부조**
- 기존 대형 네온 박스 간판(`BoxGeometry(58,7.6,1.1)`)을 제거하고, **다층 알파 컷아웃 압출 3D 채널 레터링**(`HILL DICKINSON STADIUM`, `EVERTON`, `FOOTBALL CLUB`)을 수평 다크 스틸 지지 레일 위에 설치 (주간: 매트 화이트/실버, 노을·야간: 은은한 후광 백라이트)
- 외벽 네온 링 + 평면 스티커를 제거하고, 돌출 벽돌 파일런 위에 **`crest_relief.png` + `crest_relief_normal.png`** 기반의 조각된 청동·사암 엠블럼 부조와 상향 워싱 조명을 배치

**수변 유산 & 자산 복구**
- 브램리 무어 도크 동측에 **1883 빅토리아 수력 엔진하우스**(아치형 창호·사각 시계/축압 타워·팔각 벽돌 굴뚝·슬레이트 지붕) 추가
- 기존 압축본에서 CRC 오류가 발생했던 `references/input_file_8.png` 를 정상 디코딩 후 무손실 PNG 로 재저장해 복구
- 기존 실내 공간(팬 샵·구단 박물관·홈 라커룸·선수 터널·피치·레전드 존·프리킥 미니게임·드론·모바일 조작) 및 모든 충돌체·좌표 100% 유지

---

## 🎬 포토리얼 렌더링 (v2 → v3 유지)
- 물리 하늘 셰이더 + PMREM 환경광(IBL) + `ACESFilmicToneMapping` + `postfx.js`(MSAA 4x, GTAO, Bloom, 필름 그레이딩)
- **G 키 / 상단 버튼**으로 그래픽 품질 전환(`울트라` / `높음` / `낮음`), FPS 저하 시 자동 한 단계 하향
- **1/2/3 키** 낮 / 노을(레퍼런스 골든아워 매칭) / 야간 매치데이 전환
