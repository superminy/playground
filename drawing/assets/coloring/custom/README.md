# 사용자 도안 추가하기

1. 색칠 도안 SVG 파일을 이 폴더에 넣습니다.
2. manifest.json에 도안 정보를 한 항목 추가합니다.
3. GitHub Pages에 변경 내용을 배포합니다.

이 프로젝트를 index.html 파일로 직접 열어 로컬 테스트할 때는 file:// 제약 때문에 manifest.json 대신 offline.js 묶음을 읽습니다. 새 도안을 추가한 뒤 로컬에서도 확인하려면 offline.js에도 목록과 SVG를 함께 묶어야 합니다.

예시:

    [
      {
        "file": "custom/my-cat.svg",
        "title": "우리 고양이",
        "categories": ["animals"],
        "difficulty": { "totalAreas": 8 }
      }
    ]

file은 assets/coloring/ 폴더 기준 경로입니다. 지원 분류는 animals, sea, nature, fantasy, food, mandala, seasonal, characters, shapes, letters, art입니다.

SVG는 viewBox가 있어야 하고, 흰 배경에 검은 윤곽선을 권장합니다. 색칠 칸이 나뉘도록 윤곽선 경로는 닫혀 있어야 합니다. 기본 형식은 다음과 같습니다.

    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 560">
      <path d="M100 100 H700 V460 H100 Z"
            fill="white" stroke="#222" stroke-width="8"
            stroke-linecap="round" stroke-linejoin="round"/>
    </svg>

SVG, PNG, JPG를 추가할 수 있습니다. PNG/JPG는 원본 모양과 색을 유지하므로 SVG 변환 과정에서 생기는 깨짐을 피할 수 있습니다. 다만 원본에 색이 들어 있으면 색칠할 영역이 이미 채워져 보일 수 있습니다.
