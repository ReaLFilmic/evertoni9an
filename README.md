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
│   │   ├── renderer.js
│   │   └── textures.js
│   ├── world/
│   │   └── stadium.js
│   └── characters/
│       └── legends.js
├── scripts/
│   └── generate_assets_nanobanana3.py
├── assets/
│   ├── legends/          # baines.png, jagielka.png, cahill.png, ferguson.png
│   ├── models/           # GLB/GLTF 모델 오버라이드 경로
│   └── textures/         # PBR 텍스처 오버라이드 경로
└── references/           # 참고 이미지 (input_file_0.png ~ 9.png)
```

## 실행 방법

ES Modules를 사용하므로 `index.html`을 직접 여는 대신 로컬 서버 또는 GitHub Pages로 실행하세요.

```bash
python3 -m http.server 8000
# 브라우저에서 http://localhost:8000 접속
```

---

## 🎬 포토리얼 업그레이드 (v2)

**렌더링**
- 하늘: 그라디언트 + 태양 디스크 + fbm 구름 셰이더. 같은 하늘을 PMREM 으로 구워 **환경광(IBL)** 으로 사용 → 지붕·유리·금속에 실제 하늘이 반사됨
- 포스트프로세싱(`src/engine/postfx.js`): MSAA 4x, GTAO(앰비언트 오클루전), 블룸, 필름 그레이딩(비네트/그레인/색보정), ACES 톤매핑
- **G 키 / 상단 버튼**으로 품질 변경: 울트라(AO 포함) → 높음(기본) → 낮음(후처리 없음). FPS 가 낮으면 자동으로 한 단계 낮춤
- 실내(팬샵·라커룸·터널·박물관·콘코스)에서는 하늘빛 환경광과 노출을 자동으로 낮춤

**재질/지오메트리**
- 잔디: 4096×2720 깎기 줄무늬+라인+마모 맵 × 블레이드 디테일 타일 × 매크로 변주 + 노말맵 + 시트(sheen)
- 좌석: 좌판·젖힌 등받이·팔걸이가 있는 의자 지오메트리, 실제 간격(약 0.62m)으로 밀도 3배, 의자별 미세 색 편차
- 콘크리트(트라이플래너 월드 매핑), 화강암 세트(포석) 바닥, 알루미늄 스탠딩 심 지붕 패널, 노말맵 물결 + 하늘 반사 도크 물
- 배경: 고층 타워 대신 낮은 벽돌 창고·석조 건물(대기 안개로 흐려짐)

**선수 이미지**
- `assets/legends/*.png` 컷아웃을 정리(워터마크 ✦·가장자리 번짐 제거)해 **카메라를 향하는 실사 스탠디**로 세움. 키·시간대 색조·태양 방향 그림자 반영 (원본은 `assets/legends/original/`)
- 레전드 정보창 상단에 `assets/legends/portrait_*.jpg` 사진 표시
- 파일 이름이 선수와 어긋나 있던 것을 바로잡음 (등번호 #3 은 베인스, 주장 완장은 자기엘카 기준)

**엠블럼(크레스트)**
- 제공받은 구단 엠블럼을 `assets/textures/crest.png`(1024×1024 투명 배경)로 넣어 외벽 4면·후면 부조, 라커룸 바닥, 선수 유니폼 가슴 마크에 모두 적용
- 다른 이미지로 바꾸려면 같은 파일명으로 덮어쓰면 됨. 실제 벽돌/바닥 사진은 `assets/textures/brick.png`, `plaza.png` 로 같은 방식으로 교체 가능
