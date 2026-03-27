# 웹 기반 슬라이드 프레젠테이션 구현 종합 리서치 보고서

**생성일:** 2026-03-27  
**리서치 범위:** HTML + CSS + Vanilla JavaScript (순수 바닐라)  
**참조 소스:** reveal.js, impress.js, CSS-Tricks, MDN, LogRocket

---

## 목차

1. 핵심 아키텍처 패턴
2. 슬라이드 전환 방식 비교
3. DOM 구조 설계
4. 상태 관리 패턴
5. CSS 최신 기법
6. JavaScript 핵심 패턴
7. 성능 최적화
8. 추천 아키텍처 설계도
9. reveal.js / impress.js 차용 아이디어
10. 주의사항 및 브라우저 호환성
11. 즉시 사용 가능한 완전 구현 예시

---

## 1. 핵심 아키텍처 패턴

### 1.1 세 가지 주요 슬라이드 전환 방식

| 방식 | 성능 | 구현 복잡도 | 유연성 |
|------|------|------------|--------|
| CSS transform translateX | 최상 (GPU) | 낮음 | 높음 |
| CSS scroll-snap | 최상 (네이티브) | 최소 | 중간 |
| CSS opacity + absolute | 높음 (GPU) | 낮음 | 높음 |
| 3D transform (impress.js 방식) | 높음 (GPU) | 높음 | 최고 |

### 1.2 방식별 핵심 원리

**방식 A: translateX 슬라이드 (권장)**
- 모든 슬라이드를 가로로 나열
- currentIndex * 100%만큼 컨테이너를 이동
- GPU 가속으로 매우 부드러운 전환

**방식 B: CSS scroll-snap (가장 간단)**
- JS 없이 CSS만으로 동작 가능
- 브라우저 네이티브 스크롤 사용
- 접근성 자동 확보

**방식 C: opacity + position:absolute (크로스페이드)**
- 슬라이드가 같은 위치에 겹쳐 있음
- opacity와 visibility로 전환
- fade 효과에 최적

---

## 2. 슬라이드 전환 방식 — 코드 패턴

### 2.1 translateX 패턴 (reveal.js 핵심 원리)

```html
<div class="deck">
  <div class="slides-wrapper">
    <section class="slide">슬라이드 1</section>
    <section class="slide">슬라이드 2</section>
    <section class="slide">슬라이드 3</section>
  </div>
</div>
```

```css
.deck {
  width: 100vw;
  height: 100vh;
  overflow: hidden;
  position: relative;
}

.slides-wrapper {
  display: flex;
  width: 100%;
  height: 100%;
  /* GPU 레이어 강제 생성 */
  will-change: transform;
  transition: transform 0.4s cubic-bezier(0.25, 0.46, 0.45, 0.94);
}

.slide {
  min-width: 100vw;
  height: 100vh;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}
```

```javascript
let currentIndex = 0;
const slides = document.querySelectorAll('.slide');
const wrapper = document.querySelector('.slides-wrapper');

function goTo(index) {
  // 범위 클램프
  currentIndex = Math.max(0, Math.min(index, slides.length - 1));
  wrapper.style.transform = `translateX(-${currentIndex * 100}vw)`;
  
  // URL 해시 동기화
  history.pushState(null, '', `#${currentIndex + 1}`);
  
  // aria 접근성 업데이트
  slides.forEach((slide, i) => {
    slide.setAttribute('aria-hidden', i !== currentIndex);
  });
}

function next() { goTo(currentIndex + 1); }
function prev() { goTo(currentIndex - 1); }
```

### 2.2 각 슬라이드 개별 transform 패턴 (LogRocket 방식)

```javascript
// 모든 슬라이드를 각자의 위치로 배치
const adjustSlidePosition = () => {
  slides.forEach((slide, i) => {
    // 현재 슬라이드는 0%, 이전은 -100%, 다음은 100%
    slide.style.transform = `translateX(${100 * (i - currentIndex)}%)`;
  });
};
```

```css
.slide {
  position: absolute;
  width: 100%;
  height: 100%;
  transition: transform 0.5s ease-in-out;
  /* GPU 가속 */
  will-change: transform;
  backface-visibility: hidden;
}
```

### 2.3 CSS scroll-snap 패턴 (CSS-Tricks 방식)

```css
/* 컨테이너 */
.presentation {
  display: grid;
  grid-auto-flow: column;      /* 가로 배열 */
  grid-auto-columns: 100vw;    /* 각 슬라이드 너비 */
  height: 100vh;
  overflow-x: auto;
  overflow-y: hidden;
  scroll-snap-type: x mandatory;
  scroll-behavior: smooth;
  /* 스크롤바 숨기기 */
  scrollbar-width: none;
}
.presentation::-webkit-scrollbar { display: none; }

/* 슬라이드 */
.slide {
  width: 100vw;
  height: 100vh;
  scroll-snap-align: center;
  scroll-snap-stop: always;   /* 슬라이드 건너뜀 방지 */
}
```

```javascript
// scroll-snap에서 JS로 슬라이드 이동
function goToSlide(index) {
  const slide = slides[index];
  slide.scrollIntoView({ behavior: 'smooth', inline: 'center' });
  currentIndex = index;
  updateURL(index);
}

// 현재 슬라이드 감지 (IntersectionObserver 활용)
const observer = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting && entry.intersectionRatio >= 0.5) {
      currentIndex = Array.from(slides).indexOf(entry.target);
      updateURL(currentIndex);
    }
  });
}, { threshold: 0.5 });

slides.forEach(slide => observer.observe(slide));
```

### 2.4 Crossfade (opacity) 패턴

```css
.slide {
  position: absolute;
  inset: 0;
  opacity: 0;
  visibility: hidden;
  transition: opacity 0.5s ease, visibility 0.5s ease;
  pointer-events: none;
}

.slide.active {
  opacity: 1;
  visibility: visible;
  pointer-events: auto;
}
```

```javascript
function goTo(index) {
  slides[currentIndex].classList.remove('active');
  currentIndex = index;
  slides[currentIndex].classList.add('active');
}
```

### 2.5 impress.js 방식: 카메라 역변환 패턴 (3D)

```css
/* impress.js의 핵심: 슬라이드를 고정하고 카메라(뷰포트)를 움직임 */
#canvas {
  position: absolute;
  transform-origin: 0 0;
  /* 카메라 역변환이 여기 적용됨 */
  transition: transform 1s ease-in-out;
}

.step {
  position: absolute;
  /* 각 슬라이드는 data-x, data-y, data-z로 위치 결정 */
  transform-style: preserve-3d;
}
```

```javascript
// 카메라 역변환 계산 (impress.js 핵심 알고리즘)
function getTargetTransform(step) {
  const dx = step.dataset.x || 0;
  const dy = step.dataset.y || 0;
  const dz = step.dataset.z || 0;
  const rotateZ = step.dataset.rotate || 0;
  const scale = step.dataset.scale || 1;
  
  // 카메라를 슬라이드 위치로 이동시키는 역변환
  return [
    `perspective(1000px)`,
    `scale(${1 / scale})`,
    `rotateZ(${-rotateZ}deg)`,
    `translate3d(${-dx}px, ${-dy}px, ${-dz}px)`
  ].join(' ');
}
```

---

## 3. DOM 구조 설계

### 3.1 권장 시맨틱 HTML 구조

```html
<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>프레젠테이션</title>
</head>
<body>
  <!-- 전체 덱 컨테이너 -->
  <div id="deck" role="presentation" aria-label="슬라이드 프레젠테이션">
    
    <!-- 슬라이드 뷰포트 (overflow: hidden) -->
    <div id="viewport">
      
      <!-- 슬라이드 래퍼 (transform 대상) -->
      <div id="slides-wrapper">
        
        <!-- 개별 슬라이드 -->
        <section class="slide" 
                 id="slide-1" 
                 role="region" 
                 aria-label="슬라이드 1"
                 aria-hidden="false"
                 data-slide-index="0">
          <div class="slide-content">
            <h2>제목</h2>
            <p>내용</p>
          </div>
          <!-- 프레젠터 노트 (숨겨진 상태) -->
          <aside class="presenter-notes" hidden>
            발표자 노트 내용
          </aside>
        </section>
        
        <!-- 슬라이드 2, 3 ... -->
      </div>
    </div>
    
    <!-- 네비게이션 UI -->
    <nav id="slide-nav" aria-label="슬라이드 네비게이션">
      <button id="btn-prev" aria-label="이전 슬라이드">&#8592;</button>
      <span id="slide-counter" aria-live="polite">1 / 5</span>
      <button id="btn-next" aria-label="다음 슬라이드">&#8594;</button>
    </nav>
    
    <!-- 진행률 표시 -->
    <div id="progress-bar" role="progressbar" 
         aria-valuenow="1" aria-valuemin="1" aria-valuemax="5">
      <div id="progress-fill"></div>
    </div>
    
    <!-- 썸네일 네비게이터 (선택) -->
    <div id="thumbnails" role="tablist" aria-label="슬라이드 목록">
      <!-- JS로 동적 생성 -->
    </div>
  </div>
</body>
</html>
```

### 3.2 슬라이드 레이아웃 CSS Grid 패턴

```css
/* 기본 슬라이드 레이아웃 (16:9 비율 유지) */
.slide {
  width: 100vw;
  height: 100vh;
  display: grid;
  grid-template-rows: auto 1fr auto;  /* 헤더, 본문, 푸터 */
  grid-template-columns: 1fr;
  padding: clamp(20px, 5vw, 80px);
  box-sizing: border-box;
}

/* 2단 레이아웃 슬라이드 */
.slide.layout-two-col .slide-content {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 40px;
  align-items: center;
}

/* 이미지 중심 레이아웃 */
.slide.layout-image-full {
  grid-template-rows: 1fr;
  padding: 0;
}
```

---

## 4. 상태 관리 패턴

### 4.1 단일 상태 객체 패턴 (권장)

```javascript
// 중앙 집중식 상태 관리
const Presentation = (() => {
  // 단일 진실의 원천 (Single Source of Truth)
  const state = {
    currentIndex: 0,
    totalSlides: 0,
    isFullscreen: false,
    isPresenterMode: false,
    history: [],
  };

  // CSS 커스텀 프로퍼티로 상태를 CSS에 노출
  function applyStateToCss() {
    const root = document.documentElement;
    root.style.setProperty('--current-slide', state.currentIndex);
    root.style.setProperty('--total-slides', state.totalSlides);
    root.style.setProperty('--progress', `${(state.currentIndex / (state.totalSlides - 1)) * 100}%`);
  }

  function setState(newState) {
    Object.assign(state, newState);
    applyStateToCss();
    render();
  }

  function getState() {
    return { ...state };  // 불변 복사본 반환
  }

  function goTo(index) {
    const clamped = Math.max(0, Math.min(index, state.totalSlides - 1));
    if (clamped === state.currentIndex) return;
    
    state.history.push(state.currentIndex);
    setState({ currentIndex: clamped });
    
    // URL 해시 업데이트
    window.history.pushState({ slideIndex: clamped }, '', `#${clamped + 1}`);
  }

  return { goTo, getState, setState };
})();
```

### 4.2 CSS 커스텀 프로퍼티로 슬라이드 상태 제어

```css
:root {
  --current-slide: 0;
  --total-slides: 5;
  --slide-transition-duration: 0.4s;
  --slide-transition-easing: cubic-bezier(0.25, 0.46, 0.45, 0.94);
  --progress: 0%;
  --theme-hue: 220;
}

/* CSS 변수로 슬라이드 위치 계산 */
#slides-wrapper {
  transform: translateX(calc(var(--current-slide) * -100vw));
  transition: transform var(--slide-transition-duration) var(--slide-transition-easing);
}

/* 진행률 바 자동 업데이트 */
#progress-fill {
  width: var(--progress);
  transition: width var(--slide-transition-duration) ease;
}

/* 슬라이드 번호 표시 (CSS counter 방식) */
.slide-number::before {
  content: counter(slide-counter);
  counter-increment: slide-counter;
}
```

---

## 5. JavaScript 핵심 패턴

### 5.1 키보드 네비게이션

```javascript
document.addEventListener('keydown', (e) => {
  // 입력 요소에서는 무시
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
  
  switch (e.key) {
    case 'ArrowRight':
    case 'ArrowDown':
    case ' ':          // 스페이스바
    case 'PageDown':
      e.preventDefault();
      Presentation.goTo(state.currentIndex + 1);
      break;
      
    case 'ArrowLeft':
    case 'ArrowUp':
    case 'PageUp':
      e.preventDefault();
      Presentation.goTo(state.currentIndex - 1);
      break;
      
    case 'Home':
      e.preventDefault();
      Presentation.goTo(0);
      break;
      
    case 'End':
      e.preventDefault();
      Presentation.goTo(state.totalSlides - 1);
      break;
      
    case 'f':
    case 'F':
      toggleFullscreen();
      break;
      
    case 'Escape':
      // 풀스크린 해제 또는 개요 보기 닫기
      if (document.fullscreenElement) exitFullscreen();
      break;
      
    case 'o':
    case 'O':
      toggleOverview();       // 슬라이드 개요 토글
      break;
      
    case 'p':
    case 'P':
      togglePresenterMode();  // 프레젠터 모드 토글
      break;
  }
});
```

### 5.2 터치/스와이프 제스처

```javascript
class SwipeDetector {
  constructor(element, { threshold = 50, onSwipeLeft, onSwipeRight, onSwipeUp, onSwipeDown } = {}) {
    this.startX = null;
    this.startY = null;
    this.threshold = threshold;
    
    element.addEventListener('touchstart', this.onTouchStart.bind(this), { passive: true });
    element.addEventListener('touchend', this.onTouchEnd.bind(this), { passive: true });
    
    // 마우스 드래그도 지원 (데스크톱)
    element.addEventListener('mousedown', this.onTouchStart.bind(this));
    element.addEventListener('mouseup', this.onTouchEnd.bind(this));
    
    this.callbacks = { onSwipeLeft, onSwipeRight, onSwipeUp, onSwipeDown };
  }
  
  // 통합 이벤트 처리 (touch + mouse)
  getPoint(e) {
    return e.changedTouches ? e.changedTouches[0] : e;
  }
  
  onTouchStart(e) {
    const pt = this.getPoint(e);
    this.startX = pt.clientX;
    this.startY = pt.clientY;
  }
  
  onTouchEnd(e) {
    if (this.startX === null) return;
    const pt = this.getPoint(e);
    const dx = pt.clientX - this.startX;
    const dy = pt.clientY - this.startY;
    const absDx = Math.abs(dx);
    const absDy = Math.abs(dy);
    
    if (Math.max(absDx, absDy) < this.threshold) return; // 임계값 미만 무시
    
    if (absDx > absDy) {
      // 수평 스와이프
      if (dx < 0) this.callbacks.onSwipeLeft?.();
      else this.callbacks.onSwipeRight?.();
    } else {
      // 수직 스와이프
      if (dy < 0) this.callbacks.onSwipeUp?.();
      else this.callbacks.onSwipeDown?.();
    }
    
    this.startX = null;
    this.startY = null;
  }
}

// 사용 예시
const swipe = new SwipeDetector(document.getElementById('deck'), {
  threshold: 50,
  onSwipeLeft: () => Presentation.goTo(state.currentIndex + 1),
  onSwipeRight: () => Presentation.goTo(state.currentIndex - 1),
});
```

### 5.3 풀스크린 API

```javascript
// 크로스브라우저 풀스크린
const FullscreenManager = {
  enter(element = document.documentElement) {
    const fn = element.requestFullscreen 
      || element.webkitRequestFullscreen 
      || element.mozRequestFullScreen 
      || element.msRequestFullscreen;
    return fn?.call(element);
  },
  
  exit() {
    const fn = document.exitFullscreen 
      || document.webkitExitFullscreen 
      || document.mozCancelFullScreen 
      || document.msExitFullscreen;
    return fn?.call(document);
  },
  
  toggle(element) {
    return document.fullscreenElement ? this.exit() : this.enter(element);
  },
  
  isActive() {
    return !!(document.fullscreenElement 
      || document.webkitFullscreenElement 
      || document.mozFullScreenElement);
  },
  
  onChange(callback) {
    document.addEventListener('fullscreenchange', callback);
    document.addEventListener('webkitfullscreenchange', callback);
    document.addEventListener('mozfullscreenchange', callback);
  }
};
```

### 5.4 URL 해시 기반 라우팅

```javascript
const HashRouter = {
  // 해시에서 슬라이드 인덱스 파싱
  getIndexFromHash() {
    const hash = window.location.hash.replace('#', '');
    // #3 형식 (1-based) 또는 #slide-id 형식 지원
    const num = parseInt(hash, 10);
    if (!isNaN(num) && num > 0) return num - 1;
    
    // ID 기반: #section-title
    const el = document.getElementById(hash);
    if (el?.classList.contains('slide')) {
      return parseInt(el.dataset.slideIndex, 10);
    }
    return 0;
  },
  
  // 해시 업데이트 (history API)
  update(index, slideId = null) {
    const hash = slideId ? `#${slideId}` : `#${index + 1}`;
    window.history.pushState({ slideIndex: index }, '', hash);
  },
  
  // 뒤로가기/앞으로가기 지원
  listen(callback) {
    window.addEventListener('popstate', (e) => {
      const index = e.state?.slideIndex ?? this.getIndexFromHash();
      callback(index);
    });
    
    window.addEventListener('hashchange', () => {
      callback(this.getIndexFromHash());
    });
  }
};

// 초기화 시 해시에서 시작 슬라이드 복원
const startIndex = HashRouter.getIndexFromHash();
Presentation.goTo(startIndex);
HashRouter.listen((index) => Presentation.goTo(index));
```

### 5.5 프레젠터 노트 구현 (postMessage 방식)

```javascript
const PresenterMode = {
  notesWindow: null,
  
  open() {
    // 새 창을 별도 노트 뷰어로 열기
    this.notesWindow = window.open(
      'presenter-notes.html', 
      'presenterNotes',
      'width=800,height=600,menubar=no,toolbar=no'
    );
    
    // 노트 창이 로드되면 현재 슬라이드 정보 전송
    this.notesWindow.addEventListener('load', () => {
      this.syncNotes(state.currentIndex);
    });
  },
  
  syncNotes(index) {
    if (!this.notesWindow || this.notesWindow.closed) return;
    
    const slide = slides[index];
    const notes = slide.querySelector('.presenter-notes')?.innerHTML || '';
    const nextSlide = slides[index + 1];
    const nextTitle = nextSlide?.querySelector('h2')?.textContent || '';
    
    // postMessage로 안전하게 통신
    this.notesWindow.postMessage({
      type: 'SLIDE_CHANGE',
      payload: {
        currentIndex: index,
        totalSlides: slides.length,
        notes: notes,
        nextSlideTitle: nextTitle,
        slideTitle: slide.querySelector('h2')?.textContent || '',
      }
    }, window.location.origin);  // origin 검증으로 보안 확보
  }
};

// presenter-notes.html에서 수신
window.addEventListener('message', (e) => {
  // origin 검증 필수!
  if (e.origin !== window.location.origin) return;
  if (e.data.type !== 'SLIDE_CHANGE') return;
  
  const { notes, currentIndex, totalSlides, nextSlideTitle } = e.data.payload;
  document.getElementById('notes-content').innerHTML = notes;
  document.getElementById('slide-counter').textContent = `${currentIndex + 1} / ${totalSlides}`;
  document.getElementById('next-slide').textContent = `다음: ${nextSlideTitle}`;
});
```

---

## 6. 최신 CSS 기법

### 6.1 @keyframes 전환 패턴

```css
/* 슬라이드 인 - 오른쪽에서 */
@keyframes slideInFromRight {
  from {
    transform: translateX(100%);
    opacity: 0;
  }
  to {
    transform: translateX(0);
    opacity: 1;
  }
}

/* 슬라이드 아웃 - 왼쪽으로 */
@keyframes slideOutToLeft {
  from {
    transform: translateX(0);
    opacity: 1;
  }
  to {
    transform: translateX(-100%);
    opacity: 0;
  }
}

/* 줌 인 효과 */
@keyframes zoomIn {
  from { transform: scale(0.8); opacity: 0; }
  to   { transform: scale(1);   opacity: 1; }
}

/* 뒤집기 효과 */
@keyframes flipIn {
  from { transform: perspective(800px) rotateY(-90deg); opacity: 0; }
  to   { transform: perspective(800px) rotateY(0deg);   opacity: 1; }
}

.slide.enter-next { animation: slideInFromRight 0.4s ease forwards; }
.slide.exit-prev  { animation: slideOutToLeft 0.4s ease forwards; }
.slide.enter-prev { animation: slideInFromLeft 0.4s ease forwards; }
.slide.exit-next  { animation: slideOutToRight 0.4s ease forwards; }
```

### 6.2 CSS Grid 슬라이드 레이아웃

```css
/* 반응형 슬라이드 그리드 시스템 */
.slide {
  display: grid;
  width: 100%;
  height: 100%;
  
  /* 슬라이드 타입별 레이아웃 */
  &.layout-default {
    grid-template:
      "header" auto
      "body"   1fr
      "footer" auto / 1fr;
  }
  
  &.layout-two-col {
    grid-template:
      "header header" auto
      "left   right"  1fr
      "footer footer" auto / 1fr 1fr;
    gap: 2rem;
  }
  
  &.layout-three-col {
    grid-template:
      "header header header" auto
      "col1   col2   col3"   1fr / 1fr 1fr 1fr;
  }
  
  &.layout-image-right {
    grid-template:
      "header  image" auto
      "body    image" 1fr / 1fr 1fr;
  }
}
```

### 6.3 CSS @property 애니메이션 (최신 기법)

```css
/* @property로 숫자 애니메이션 가능 */
@property --slide-progress {
  syntax: '<number>';
  initial-value: 0;
  inherits: true;
}

:root {
  transition: --slide-progress 0.4s ease;
}

/* 프로그레스 바 애니메이션 */
#progress-fill {
  width: calc(var(--slide-progress) * 1%);
}
```

---

## 7. 성능 최적화

### 7.1 GPU 가속 전략

```css
/* 전환 대상 요소에만 will-change 적용 */
.slides-wrapper {
  will-change: transform;
  /* 또는 transform3d(0,0,0)으로 컴포지트 레이어 강제 생성 */
  transform: translate3d(0, 0, 0);
}

/* 개별 슬라이드: 전환 중에만 GPU 사용 */
.slide {
  backface-visibility: hidden;  /* 3D 렌더링 최적화 */
  -webkit-backface-visibility: hidden;
}

/* 주의: will-change를 모든 슬라이드에 적용하면 메모리 낭비 */
/* 나쁜 예: */
.slide { will-change: transform; } /* X - 모든 슬라이드에 적용 금지 */

/* 좋은 예: 전환 중에만 동적으로 적용 */
function startTransition() {
  wrapper.style.willChange = 'transform';
}
function endTransition() {
  wrapper.style.willChange = 'auto'; // 반드시 해제
}
```

### 7.2 슬라이드 Lazy Rendering

```javascript
// IntersectionObserver로 뷰포트 근처 슬라이드만 렌더링
const lazyObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    const slide = entry.target;
    
    if (entry.isIntersecting) {
      // 슬라이드 활성화: 이미지 로드, 비디오 재생 등
      loadSlideContent(slide);
      slide.classList.add('loaded');
    } else {
      // 멀리 떨어진 슬라이드 비활성화
      if (isSlidefarAway(slide)) {
        unloadSlideContent(slide);
      }
    }
  });
}, {
  root: document.querySelector('#viewport'),
  rootMargin: '0px 100%',  // 좌우 한 슬라이드씩 미리 로드
  threshold: 0
});

slides.forEach(slide => lazyObserver.observe(slide));

function loadSlideContent(slide) {
  // 지연 로드 이미지
  slide.querySelectorAll('img[data-src]').forEach(img => {
    img.src = img.dataset.src;
    img.removeAttribute('data-src');
  });
  
  // 지연 로드 비디오
  slide.querySelectorAll('video[data-src]').forEach(video => {
    video.src = video.dataset.src;
    video.load();
  });
}
```

### 7.3 트랜지션 성능 측정

```javascript
// Performance API로 슬라이드 전환 성능 측정
function measureTransition(fromIndex, toIndex) {
  const startTime = performance.now();
  
  goTo(toIndex);
  
  // requestAnimationFrame으로 렌더 완료 감지
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      const duration = performance.now() - startTime;
      if (duration > 16.67) { // 60fps 기준
        console.warn(`Slide transition took ${duration}ms (frame budget: 16.67ms)`);
      }
    });
  });
}
```

---

## 8. 추천 아키텍처 설계도

```
┌─────────────────────────────────────────────────────────────────┐
│                    Presentation App                              │
│                                                                 │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │                    State Manager                          │  │
│  │  { currentIndex, totalSlides, isFullscreen, history }     │  │
│  │         ↕ CSS Custom Properties (--current-slide)         │  │
│  └─────────────────────┬────────────────────────────────────┘  │
│                         │ goTo(index) / getState()              │
│         ┌───────────────┼────────────────────┐                 │
│         ↓               ↓                    ↓                 │
│  ┌─────────────┐  ┌──────────────┐  ┌──────────────────────┐  │
│  │  Renderer   │  │  Navigation  │  │   Event Handlers     │  │
│  │             │  │              │  │                      │  │
│  │ - DOM 업데이트│  │ - goTo()     │  │ - KeyboardHandler    │  │
│  │ - CSS 클래스 │  │ - next()     │  │ - SwipeDetector      │  │
│  │ - 애니메이션 │  │ - prev()     │  │ - HashRouter         │  │
│  └─────────────┘  └──────────────┘  │ - FullscreenManager  │  │
│                                     │ - PresenterMode      │  │
│                                     └──────────────────────┘  │
│                                                                 │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │                    DOM Structure                          │  │
│  │  #deck > #viewport > #slides-wrapper > .slide[]          │  │
│  │  #progress-bar, #slide-nav, #thumbnails                  │  │
│  └──────────────────────────────────────────────────────────┘  │
│                                                                 │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │               Performance Layer                           │  │
│  │  - will-change 동적 적용/해제                              │  │
│  │  - IntersectionObserver 기반 Lazy Loading                 │  │
│  │  - GPU 컴포지트 레이어 (translate3d, backface-visibility)  │  │
│  └──────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
```

### 8.1 모듈 구조 (ES Modules)

```
presentation/
├── index.html              # 메인 HTML
├── presenter.html          # 프레젠터 노트 창
├── css/
│   ├── base.css            # 리셋, 기본 스타일
│   ├── slides.css          # 슬라이드 레이아웃
│   ├── transitions.css     # 전환 애니메이션
│   └── themes/
│       ├── default.css
│       └── dark.css
└── js/
    ├── main.js             # 진입점, 초기화
    ├── state.js            # 상태 관리
    ├── renderer.js         # DOM 렌더링
    ├── keyboard.js         # 키보드 핸들러
    ├── swipe.js            # 터치 제스처
    ├── hash-router.js      # URL 해시 라우팅
    ├── fullscreen.js       # 풀스크린 API
    ├── presenter.js        # 프레젠터 모드
    └── lazy-loader.js      # 레이지 로딩
```

---

## 9. reveal.js에서 차용할 수 있는 바닐라 구현 아이디어

### 9.1 Auto-Animate (FLIP 기법)

```javascript
// FLIP (First, Last, Invert, Play) 애니메이션 - reveal.js auto-animate의 원리
function flipAnimate(fromEl, toEl) {
  // 1. First: 시작 위치 기록
  const first = fromEl.getBoundingClientRect();
  
  // 2. Last: 끝 위치로 이동
  toEl.style.display = 'block';
  const last = toEl.getBoundingClientRect();
  
  // 3. Invert: 차이만큼 역변환 (시작 위치에 있는 것처럼 보이게)
  const invertX = first.left - last.left;
  const invertY = first.top - last.top;
  const invertScaleX = first.width / last.width;
  const invertScaleY = first.height / last.height;
  
  toEl.style.transform = `translate(${invertX}px, ${invertY}px) scale(${invertScaleX}, ${invertScaleY})`;
  toEl.style.transition = 'none';
  
  // 4. Play: 다음 프레임에 트랜지션 시작
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      toEl.style.transition = 'transform 0.5s ease, opacity 0.5s ease';
      toEl.style.transform = '';
    });
  });
}
```

### 9.2 data-id 기반 요소 매칭 (Auto-Animate 패턴)

```javascript
// 동일한 data-id를 가진 요소 간에 자동으로 위치 애니메이션
function autoAnimateSlides(fromSlide, toSlide) {
  const fromElements = fromSlide.querySelectorAll('[data-id]');
  const toElements = toSlide.querySelectorAll('[data-id]');
  
  fromElements.forEach(fromEl => {
    const id = fromEl.dataset.id;
    const toEl = toSlide.querySelector(`[data-id="${id}"]`);
    if (toEl) {
      flipAnimate(fromEl, toEl);
    }
  });
}
```

### 9.3 슬라이드 개요 모드 (Overview Mode)

```css
/* 개요 모드: 모든 슬라이드를 축소하여 표시 */
.deck.overview-mode #slides-wrapper {
  transform: none !important;
  display: flex;
  flex-wrap: wrap;
  gap: 20px;
  padding: 40px;
  overflow-y: auto;
  height: auto;
}

.deck.overview-mode .slide {
  width: 300px;
  height: 168px; /* 16:9 비율 */
  transform: scale(1) !important;
  cursor: pointer;
  flex-shrink: 0;
  transition: box-shadow 0.2s ease;
  
  /* 내용 축소 */
  font-size: 0.3em;
  overflow: hidden;
}

.deck.overview-mode .slide:hover {
  box-shadow: 0 0 0 3px #4CAF50;
}

.deck.overview-mode .slide.current {
  box-shadow: 0 0 0 3px #2196F3;
}
```

```javascript
function toggleOverview() {
  const deck = document.getElementById('deck');
  deck.classList.toggle('overview-mode');
  
  if (deck.classList.contains('overview-mode')) {
    // 개요 모드에서 슬라이드 클릭 시 해당 슬라이드로 이동
    slides.forEach((slide, i) => {
      slide.addEventListener('click', () => {
        deck.classList.remove('overview-mode');
        goTo(i);
      }, { once: true });
    });
  }
}
```

### 9.4 중첩 슬라이드 (Vertical Slides)

```html
<!-- 수평 슬라이드 안에 수직 슬라이드 포함 -->
<section class="slide-group">
  <section class="slide">메인 슬라이드 1</section>
  <section class="slide slide-vertical">서브 슬라이드 1-1</section>
  <section class="slide slide-vertical">서브 슬라이드 1-2</section>
</section>
```

```javascript
// 2D 네비게이션 상태
const state = {
  h: 0,  // 수평 인덱스
  v: 0,  // 수직 인덱스
};

function goTo2D(h, v = 0) {
  state.h = h;
  state.v = v;
  
  // 수평 이동
  horizontalWrapper.style.transform = `translateX(-${h * 100}vw)`;
  
  // 수직 이동 (해당 그룹 내)
  const verticalWrapper = slideGroups[h].querySelector('.vertical-wrapper');
  if (verticalWrapper) {
    verticalWrapper.style.transform = `translateY(-${v * 100}vh)`;
  }
}
```

---

## 10. 주의사항 및 브라우저 호환성

### 10.1 CSS scroll-snap 호환성

| 기능 | Chrome | Firefox | Safari | Edge |
|------|--------|---------|--------|------|
| scroll-snap-type | 69+ | 68+ | 11+ | 79+ |
| scroll-snap-align | 69+ | 68+ | 11+ | 79+ |
| scroll-snap-stop | 75+ | 103+ | 15+ | 79+ |
| scrollsnapchange 이벤트 | 129+ | 미지원 | 18.2+ | 129+ |

### 10.2 CSS @property 호환성

| 기능 | Chrome | Firefox | Safari | Edge |
|------|--------|---------|--------|------|
| @property | 85+ | 128+ | 16.4+ | 85+ |

### 10.3 Fullscreen API 접두사

```javascript
// 모든 브라우저 지원 풀스크린
element.requestFullscreen?.()        // 표준
  || element.webkitRequestFullscreen?.()  // Safari/구형 Chrome
  || element.mozRequestFullScreen?.()     // 구형 Firefox
  || element.msRequestFullscreen?.();     // IE11
```

### 10.4 주요 주의사항

1. **will-change 남용 금지**: 모든 슬라이드에 적용 시 메모리 폭증. 전환 중에만 동적 적용.

2. **scroll-snap + JS 충돌**: scrollIntoView와 scroll-snap 동시 사용 시 Safari에서 충돌 가능. scroll-snap-stop: always로 해결.

3. **iOS Safari 스크롤 문제**: `-webkit-overflow-scrolling: touch` 레거시 속성 충돌 주의. 최신 iOS에서는 불필요.

4. **CSS transform과 position:fixed 충돌**: transform이 적용된 조상 요소 내의 position:fixed는 뷰포트 기준이 아닌 transform 컨테이너 기준으로 변함.

5. **키보드 포커스 관리**: aria-hidden="true"인 슬라이드의 포커스 가능 요소에 tabindex="-1" 설정 필수.

6. **프레젠터 노트 postMessage 보안**: 반드시 e.origin 검증. '*' 사용 금지.

7. **해시 라우팅 + 뒤로가기**: pushState 사용 시 popstate 이벤트 처리 필수. 새로고침 시 서버 설정 불필요(정적 파일).

---

## 11. 즉시 사용 가능한 최소 완전 구현

```html
<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Vanilla Slides</title>
<style>
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  
  :root {
    --slide-index: 0;
    --total: 1;
    --duration: 0.4s;
    --ease: cubic-bezier(0.25, 0.46, 0.45, 0.94);
  }
  
  body { overflow: hidden; background: #1a1a2e; color: #eee; font-family: system-ui, sans-serif; }
  
  #deck { width: 100vw; height: 100vh; overflow: hidden; position: relative; }
  
  #wrapper {
    display: flex;
    width: 100%;
    height: 100%;
    will-change: transform;
    transition: transform var(--duration) var(--ease);
    transform: translateX(calc(var(--slide-index) * -100vw));
  }
  
  .slide {
    min-width: 100vw;
    height: 100vh;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 60px;
    text-align: center;
    flex-shrink: 0;
    backface-visibility: hidden;
  }
  
  .slide h2 { font-size: clamp(1.5rem, 5vw, 3rem); margin-bottom: 1rem; }
  .slide p  { font-size: clamp(0.9rem, 2vw, 1.3rem); opacity: 0.8; max-width: 60ch; }
  
  /* 슬라이드 배경 */
  .slide:nth-child(1) { background: linear-gradient(135deg, #1a1a2e, #16213e); }
  .slide:nth-child(2) { background: linear-gradient(135deg, #0f3460, #533483); }
  .slide:nth-child(3) { background: linear-gradient(135deg, #e94560, #0f3460); }
  .slide:nth-child(4) { background: linear-gradient(135deg, #533483, #e94560); }
  
  /* 네비게이션 */
  #nav {
    position: fixed;
    bottom: 30px;
    left: 50%;
    transform: translateX(-50%);
    display: flex;
    align-items: center;
    gap: 16px;
    z-index: 100;
  }
  
  #nav button {
    background: rgba(255,255,255,0.2);
    border: 1px solid rgba(255,255,255,0.3);
    color: white;
    width: 44px; height: 44px;
    border-radius: 50%;
    cursor: pointer;
    font-size: 1.2rem;
    transition: background 0.2s;
    backdrop-filter: blur(10px);
  }
  #nav button:hover { background: rgba(255,255,255,0.4); }
  #nav button:disabled { opacity: 0.3; cursor: not-allowed; }
  
  #counter { color: rgba(255,255,255,0.7); font-size: 0.9rem; min-width: 50px; text-align: center; }
  
  /* 진행률 바 */
  #progress {
    position: fixed;
    top: 0; left: 0;
    width: 100%; height: 3px;
    background: rgba(255,255,255,0.1);
    z-index: 100;
  }
  #progress-fill {
    height: 100%;
    background: #e94560;
    transition: width var(--duration) var(--ease);
    width: calc((var(--slide-index) / (var(--total) - 1)) * 100%);
  }
  
  /* 점 네비게이터 */
  #dots {
    position: fixed;
    right: 20px;
    top: 50%;
    transform: translateY(-50%);
    display: flex;
    flex-direction: column;
    gap: 8px;
    z-index: 100;
  }
  .dot {
    width: 8px; height: 8px;
    border-radius: 50%;
    background: rgba(255,255,255,0.3);
    cursor: pointer;
    transition: background 0.2s, transform 0.2s;
    border: none;
  }
  .dot.active {
    background: white;
    transform: scale(1.4);
  }
</style>
</head>
<body>

<div id="deck">
  <div id="wrapper">
    <section class="slide">
      <h2>Vanilla Slides</h2>
      <p>순수 HTML + CSS + JavaScript로 만든 프레젠테이션</p>
    </section>
    <section class="slide">
      <h2>CSS Transform</h2>
      <p>translateX와 CSS 커스텀 프로퍼티로 GPU 가속 슬라이드 전환</p>
    </section>
    <section class="slide">
      <h2>키보드 지원</h2>
      <p>← → 방향키, 스페이스바, Page Up/Down으로 네비게이션</p>
    </section>
    <section class="slide">
      <h2>터치 지원</h2>
      <p>스와이프 제스처로 모바일에서도 동작</p>
    </section>
  </div>
</div>

<div id="progress"><div id="progress-fill"></div></div>
<nav id="nav">
  <button id="btn-prev" aria-label="이전">&#8592;</button>
  <span id="counter">1 / 4</span>
  <button id="btn-next" aria-label="다음">&#8594;</button>
</nav>
<div id="dots"></div>

<script>
(function() {
  const root = document.documentElement;
  const slides = document.querySelectorAll('.slide');
  const N = slides.length;
  let cur = 0;
  
  // CSS 변수 초기화
  root.style.setProperty('--total', N);
  
  // 점 네비게이터 생성
  const dotsContainer = document.getElementById('dots');
  slides.forEach((_, i) => {
    const btn = document.createElement('button');
    btn.className = 'dot' + (i === 0 ? ' active' : '');
    btn.setAttribute('aria-label', `슬라이드 ${i + 1}로 이동`);
    btn.addEventListener('click', () => goTo(i));
    dotsContainer.appendChild(btn);
  });
  
  function goTo(index) {
    if (index < 0 || index >= N || index === cur) return;
    cur = index;
    
    // CSS 변수 업데이트 → CSS가 자동으로 위치/진행률 계산
    root.style.setProperty('--slide-index', cur);
    
    // UI 업데이트
    document.getElementById('counter').textContent = `${cur + 1} / ${N}`;
    document.getElementById('btn-prev').disabled = cur === 0;
    document.getElementById('btn-next').disabled = cur === N - 1;
    
    // 점 업데이트
    document.querySelectorAll('.dot').forEach((d, i) => {
      d.classList.toggle('active', i === cur);
    });
    
    // aria
    slides.forEach((s, i) => s.setAttribute('aria-hidden', i !== cur));
    
    // 해시 업데이트
    history.pushState({ i: cur }, '', `#${cur + 1}`);
  }
  
  // 초기화
  goTo(parseInt(location.hash.slice(1) || '1', 10) - 1 || 0);
  
  // 키보드
  document.addEventListener('keydown', e => {
    if (['ArrowRight','ArrowDown',' ','PageDown'].includes(e.key)) {
      e.preventDefault(); goTo(cur + 1);
    } else if (['ArrowLeft','ArrowUp','PageUp'].includes(e.key)) {
      e.preventDefault(); goTo(cur - 1);
    } else if (e.key === 'Home') {
      goTo(0);
    } else if (e.key === 'End') {
      goTo(N - 1);
    }
  });
  
  // 버튼
  document.getElementById('btn-prev').addEventListener('click', () => goTo(cur - 1));
  document.getElementById('btn-next').addEventListener('click', () => goTo(cur + 1));
  
  // 스와이프
  let sx = null;
  document.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true });
  document.addEventListener('touchend', e => {
    if (sx === null) return;
    const dx = e.changedTouches[0].clientX - sx;
    if (Math.abs(dx) > 50) dx < 0 ? goTo(cur + 1) : goTo(cur - 1);
    sx = null;
  }, { passive: true });
  
  // 뒤로가기 지원
  window.addEventListener('popstate', e => {
    if (e.state?.i !== undefined) goTo(e.state.i);
  });
})();
</script>
</body>
</html>
```

---

## 참고 소스

- reveal.js 공식 문서: https://revealjs.com/transitions/
- impress.js GitHub: https://github.com/impress/impress.js
- CSS scroll-snap MDN: https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Scroll_snap
- CSS-Tricks scroll-snap 슬라이드: https://css-tricks.com/css-scroll-snap-slide-deck/
- LogRocket 캐러셀 구현: https://blog.logrocket.com/build-image-carousel-scratch-vanilla-javascript/
- CSS-Tricks 스와이프: https://css-tricks.com/simple-swipe-with-vanilla-javascript/
- GPU 가속 가이드: https://www.lexo.ch/blog/2025/01/boost-css-performance-with-will-change-and-transform-translate3d-why-gpu-acceleration-matters/
- Smashing Magazine scroll-snap: https://www.smashingmagazine.com/2023/12/css-scroll-snapping-aligned-global-page-layout-case-study/
