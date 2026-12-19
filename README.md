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
