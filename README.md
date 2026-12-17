# DocuFlow — 3-in-1 Offline Document Suite (Sheets · PDF · Docs)

100% 오프라인에서 동작하는 **스프레드시트 + PDF 뷰어/에디터 + 리치 문서 편집기** 3-in-1 웹/PWA 종합 오피스 앱입니다.
계정 로그인이나 클라우드 전송 없이 브라우저와 설치형 PWA 앱(PC · iOS · Android)에서 즉시 사용할 수 있습니다.

## 주요 기능

### 1. 스프레드시트 (Sheets)
- **55+ 구글 스프레드시트 호환 함수**: `SUM`, `AVERAGE`, `COUNT`, `COUNTA`, `COUNTIF`, `COUNTIFS`, `SUMIF`, `SUMIFS`, `AVERAGEIF`, `XLOOKUP`, `VLOOKUP`, `HLOOKUP`, `INDEX`, `MATCH`, `IF`, `IFS`, `IFERROR`, `PMT`, `RANK`, `LARGE`, `SMALL`, `MEDIAN`, `STDEV`, `CONCAT`, `SUBSTITUTE`, `TODAY`, `NOW` 등
- **수식 UX**: `=` 입력 시 함수 자동 완성, 수식 편집 중 셀 클릭 참조 삽입, 참조 범위 색상 하이라이트, 다른 시트 참조(`='시트1'!A1`), 순환 참조 감지(`#CIRC!`)
- **그리드 & 편집**: 자동 채우기 핸들(한글 요일·월·분기·날짜·등차수열·상대/절대 참조 이동), `⌘D`/`⌘R` 채우기, 행/열 크기 드래그 조절 및 자동 맞춤, 행/열 고정(Freeze), 셀 병합, 멀티 시트 탭, 체크박스, 하이퍼링크(`⌘K`), 자동 합계(`Σ`), 교차 색상, 조건부 서식, 데이터 확인(드롭다운), 자동 필터, 정렬(A→Z / Z→A), 찾기 및 바꾸기(`⌘F`), 중복 행 제거
- **차트 & 파일 호환**: 막대·꺾은선·영역·원형 실시간 SVG 차트, Excel(`.xlsx`), CSV(`.csv` UTF-8 BOM), JSON 백업 가져오기/내보내기

### 2. PDF 뷰어 & 에디터 (PDF Studio)
- **100% 로컬 PDF 렌더링**: `pdfjs-dist` 워커 로컬 번들링, 대용량 PDF(180p+) 지연 렌더링(`IntersectionObserver`) 썸네일, 페이지 직접 입력 점프, 화면 너비 맞춤, **PDF 전체 텍스트 검색(`⌘F`)**
- **암호화 PDF 지원**: 소유자 권한 암호화 PDF 즉시 열람 + 비밀번호 보호 PDF 전용 잠금 해제 모달(세션 1회 입력)
- **주석 & 전자서명**: 마우스·터치·스타일러스(Pointer Events) 펜 그리기, 형광펜, 한글 텍스트 주석, 전자서명 패드 & 드래그 배치
- **페이지 & 병합 도구**: 90° 회전, 페이지 삭제, 현재 페이지 추출(`.pdf`), 다중 PDF 병합, 이미지(JPG/PNG) → PDF 변환, `pdf-lib` 기반 실제 PDF 저장

### 3. 리치 문서 편집기 (Docs)
- Google Docs 스타일 A4 페이지 뷰, 좌측 자동 **문서 개요(H1~H3 목차)**, 확대/축소
- 문단 스타일, 글꼴/크기, 서식(굵게/기울임/밑줄/취소선/색상/형광펜), 정렬, 체크리스트, 목록, 인용구, 구분선, 표 삽입, 오프라인 이미지 삽입, 찾기 및 바꾸기(`⌘F`)
- 실시간 단어 수 / 글자 수(공백 포함·제외) 집계
- **내보내기**: Word(`.doc`), Markdown(`.md`), HTML(`.html`), 텍스트(`.txt`), 멀티페이지 A4 PDF 인쇄/저장

### 4. 전 기기 오프라인 PWA
- IndexedDB 로컬 자동 저장 + Service Worker 오프라인 캐싱 + 다크/라이트 모드
- macOS / Windows / iOS Safari / Android Chrome 앱 설치 지원

## 실행 방법

```bash
npm install
npm run dev
```

프로덕션 빌드:

```bash
npm run build
npm run preview
```
