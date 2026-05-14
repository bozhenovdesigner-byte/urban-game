(function() {
'use strict';

// ============================================================
// CONFIG
// ============================================================
const CONFIG = {
  DURATION: 30,
  CARDS_TOTAL: 10,
  SCORE_CORRECT: 10,
  SCORE_WRONG: 5,
  STAGE_BOUNDS: [40, 75], // Stage 2 at 41+, Stage 3 at 76+
  HINT_THRESHOLD: 20,
  COMBO_THRESHOLD: 3,
  SWIPE_THRESHOLD: 40,
};

// ============================================================
// DATA: 10 карточек (5 good, 5 bad)
// Замените файлы в assets/cards/ — код подхватит автоматом
// ============================================================
const ITEMS = [
  { title: 'Ржавый гараж «ракушка»', isGood: false, img: 'assets/cards/garage.svg', hint: 'Гаражи мешают пешеходам' },
  { title: 'Зона Wi-Fi и мягкие пуфы', isGood: true,  img: 'assets/cards/wifi_zone.svg', hint: 'Уютное место для встреч' },
  { title: 'Машины на газоне',       isGood: false, img: 'assets/cards/parking.svg', hint: 'Газон не для парковки' },
  { title: 'Новый скейт-парк',       isGood: true,  img: 'assets/cards/skatepark.svg', hint: 'Молодёжь будет рада!' },
  { title: 'Скамейка без спинки',    isGood: false, img: 'assets/cards/bench.svg', hint: 'Неудобно для пожилых' },
  { title: 'Умные фонари',           isGood: true,  img: 'assets/cards/lights.svg', hint: 'Экономия энергии' },
  { title: 'Нелегальная свалка',     isGood: false, img: 'assets/cards/trash.svg', hint: 'Вредит экологии' },
  { title: 'Детская площадка',       isGood: true,  img: 'assets/cards/playground.svg', hint: 'Безопасно для детей' },
  { title: 'Заброшенный забор',      isGood: false, img: 'assets/cards/graffiti.svg', hint: 'Создаёт ощущение запустения' },
  { title: 'Велодорожка',            isGood: true,  img: 'assets/cards/bike_lane.svg', hint: 'Экологичный транспорт' },
];

// Перемешиваем карточки
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ============================================================
// STATE
// ============================================================
let state = {
  cards: [],
  currentIndex: 0,
  score: 0,
  combo: 0,
  timerId: null,
  timeLeft: CONFIG.DURATION,
  isAnimating: false,
  stage: 1,
};

// ============================================================
// DOM REFS
// ============================================================
const $ = id => document.getElementById(id);

const dom = {
  preloader: $('preloader'),
  btnPlay: $('btn-play'),
  parallax: $('parallax-container'),
  objectCard: $('object-card'),
  objectImg: $('object-img'),
  objectPlaceholder: $('object-placeholder'),
  captionText: $('caption-text'),
  timerFill: $('timer-fill'),
  scoreDisplay: $('score-display'),
  btnYes: $('btn-yes'),
  btnNo: $('btn-no'),
  finalScreen: $('final-screen'),
  finalStars: $('final-stars'),
  finalTitle: $('final-title'),
  finalSubtitle: $('final-subtitle'),
  finalScore: $('final-score'),
  btnVote: $('btn-vote'),
  btnRetry: $('btn-retry'),
  swipeHint: $('swipe-hint'),
};

// ============================================================
// TELEGRAM WEBAPP
// ============================================================
// Telegram WebApp инициализация отключена для совместимости с file://

// ============================================================
// TIMER
// ============================================================
function startTimer() {
  const startTime = Date.now();
  const totalMs = CONFIG.DURATION * 1000;

  state.timerId = setInterval(() => {
    const elapsed = Date.now() - startTime;
    const remaining = Math.max(0, totalMs - elapsed);
    state.timeLeft = remaining / 1000;

    const ratio = remaining / totalMs;
    dom.timerFill.style.transform = `scaleX(${ratio})`;

    if (ratio < 0.33) {
      dom.timerFill.classList.add('danger');
    } else if (ratio < 0.5) {
      dom.timerFill.classList.add('warning');
    }

    if (remaining <= 0) {
      clearInterval(state.timerId);
      showFinal();
    }
  }, 50);
}

// ============================================================
// RENDER CARD
// ============================================================
function renderCard() {
  const card = state.cards[state.currentIndex];
  if (!card) return;

  // Reset classes
  dom.objectCard.className = 'card-enter';
  dom.objectCard.classList.remove('correct', 'wrong');

  // Image or placeholder
  dom.objectImg.src = card.img;
  dom.objectImg.onload = () => {
    dom.objectPlaceholder.classList.add('hidden');
    dom.objectImg.classList.remove('hidden');
  };
  dom.objectImg.onerror = () => {
    dom.objectImg.classList.add('hidden');
    dom.objectPlaceholder.classList.remove('hidden');
  };
  // Trigger load check
  if (dom.objectImg.complete) {
    if (dom.objectImg.naturalWidth > 1) {
      dom.objectPlaceholder.classList.add('hidden');
      dom.objectImg.classList.remove('hidden');
    } else {
      dom.objectImg.classList.add('hidden');
      dom.objectPlaceholder.classList.remove('hidden');
    }
  }

  // Caption
  dom.captionText.textContent = card.title;

  // Hint glow for struggling players
  if (state.score < (state.currentIndex * 5) && state.currentIndex >= 5) {
    if (card.isGood) {
      dom.objectCard.style.filter = 'drop-shadow(0 18px 36px rgba(0,0,0,0.28)) drop-shadow(0 0 12px var(--eco))';
    }
  } else {
    dom.objectCard.style.filter = '';
  }

  state.isAnimating = false;
}

// ============================================================
// STAGE MANAGEMENT
// ============================================================
function updateStage() {
  let newStage = 1;
  if (state.score > CONFIG.STAGE_BOUNDS[1]) {
    newStage = 3;
  } else if (state.score > CONFIG.STAGE_BOUNDS[0]) {
    newStage = 2;
  }

  if (newStage !== state.stage) {
    state.stage = newStage;
    dom.parallax.className = `stage-${newStage}`;
  }
}

// ============================================================
// FEEDBACK
// ============================================================
function showFeedback(isCorrect, wasGoodObject) {
  // Remove hint glow
  dom.objectCard.style.filter = '';

  if (isCorrect) {
    dom.objectCard.classList.add('correct');
  } else {
    dom.objectCard.classList.add('wrong');
    // Different shake feel based on error type
    if (wasGoodObject) {
      // Rejected good thing → gentle drop
      dom.objectCard.style.transform = 'translateX(-50%) translateY(8px)';
    }
  }

  // Combo burst
  if (state.combo >= CONFIG.COMBO_THRESHOLD && isCorrect) {
    showComboBurst(state.combo);
  }

  // Narrative hint
  const card = state.cards[state.currentIndex];
  showNarrative(card.hint, isCorrect);
}

function showComboBurst(count) {
  let el = $('combo-text');
  if (!el) {
    el = document.createElement('div');
    el.id = 'combo-text';
    document.getElementById('ui-layer').appendChild(el);
  }
  el.textContent = `Отличный район! x${count}`;
  el.classList.remove('show');
  void el.offsetWidth; // reflow
  el.classList.add('show');
}

function showNarrative(text, isCorrect) {
  let el = $('narrative-hint');
  if (!el) {
    el = document.createElement('div');
    el.id = 'narrative-hint';
    document.getElementById('ui-layer').appendChild(el);
  }
  el.textContent = text;
  el.style.color = isCorrect ? 'var(--eco-dark)' : 'var(--roof)';
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 1500);
}

// ============================================================
// HANDLE ANSWER
// ============================================================
function handleAnswer(userSaidYes) {
  if (state.isAnimating) return;
  state.isAnimating = true;

  const card = state.cards[state.currentIndex];
  const isCorrect = (userSaidYes === card.isGood);

  if (isCorrect) {
    state.score += CONFIG.SCORE_CORRECT;
    state.combo++;
  } else {
    state.score += CONFIG.SCORE_WRONG;
    state.combo = 0;
  }

  dom.scoreDisplay.textContent = state.score;
  updateStage();
  showFeedback(isCorrect, card.isGood);

  state.currentIndex++;

  setTimeout(() => {
    if (state.currentIndex >= CONFIG.CARDS_TOTAL || state.timeLeft <= 0) {
      clearInterval(state.timerId);
      showFinal();
    } else {
      renderCard();
    }
  }, 450);
}

// ============================================================
// FINAL SCREEN
// ============================================================
function showFinal() {
  clearInterval(state.timerId);

  let stars, title, subtitle;

  if (state.score <= 40) {
    stars = '⭐';
    title = 'Ты решил всё сломать? 😈';
    subtitle = 'Ладно, смотри, как мог бы выглядеть твой район. Ещё не поздно всё изменить!';
  } else if (state.score <= 75) {
    stars = '⭐⭐';
    title = 'Неплохой старт! 🌱';
    subtitle = 'Половина района уже в топе. Добьём до идеала?';
  } else {
    stars = '⭐⭐⭐';
    title = 'Кибер-сквер построен! 🚀';
    subtitle = '100% — ты мэр месяца. Поделись результатом!';
  }

  dom.finalStars.textContent = stars;
  dom.finalTitle.textContent = title;
  dom.finalSubtitle.textContent = subtitle;
  dom.finalScore.textContent = `${state.score} / 100`;

  dom.finalScreen.classList.remove('hidden');
  setTimeout(() => dom.finalScreen.classList.add('show'), 10);
}

// ============================================================
// VOTE CTA
// ============================================================
// Кнопка "Голосуй за благоустройство" — обычная ссылка,
// дополнительный JS не требуется.
// Ссылка: https://pos.gosuslugi.ru/lkp/fkgs/home/

// ============================================================
// PRELOADER & FULLSCREEN
// ============================================================
function startGame() {
  // Скрываем прелоадер
  dom.preloader.classList.add('hidden');

  // Фулскрин (если не в iframe и не в Telegram WebApp)
  if (!window.Telegram?.WebApp && window.innerWidth < 600) {
    try {
      document.documentElement.requestFullscreen?.() || 
      document.body.requestFullscreen?.();
    } catch(e) {}
  }

  // Telegram WebApp expand (только если доступен)
  if (typeof Telegram !== 'undefined' && Telegram.WebApp) {
    Telegram.WebApp.expand();
  }

  // Запускаем игру
  // Игра не запускается автоматически — ждем нажатия Играть
  // resetGame() вызывается из startGame() после клика
}

// ============================================================
// RESET / RESTART
// ============================================================
function resetGame() {
  clearInterval(state.timerId);
  state = {
    cards: shuffle(ITEMS),
    currentIndex: 0,
    score: 0,
    combo: 0,
    timerId: null,
    timeLeft: CONFIG.DURATION,
    isAnimating: false,
    stage: 1,
  };

  dom.parallax.className = 'stage-1';
  dom.timerFill.style.transform = 'scaleX(1)';
  dom.timerFill.classList.remove('warning', 'danger');
  dom.scoreDisplay.textContent = '0';
  dom.finalScreen.classList.remove('show');
  setTimeout(() => dom.finalScreen.classList.add('hidden'), 500);

  renderCard();
  startTimer();
}

// ============================================================
// SWIPE HANDLING
// ============================================================
let touchStartX = 0;
let touchStartY = 0;
let isDragging = false;

function onTouchStart(e) {
  touchStartX = e.touches[0].clientX;
  touchStartY = e.touches[0].clientY;
  isDragging = true;
}

function onTouchMove(e) {
  if (!isDragging) return;
  const dx = e.touches[0].clientX - touchStartX;
  const dy = e.touches[0].clientY - touchStartY;

  // Only horizontal swipes
  if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 10) {
    dom.objectCard.style.transform = `translateX(calc(-50% + ${dx * 0.3}px)) rotate(${dx * 0.02}deg)`;
  }
}

function onTouchEnd(e) {
  if (!isDragging) return;
  isDragging = false;

  const dx = e.changedTouches[0].clientX - touchStartX;
  const dy = e.changedTouches[0].clientY - touchStartY;

  // Reset transform
  dom.objectCard.style.transform = '';

  // Only horizontal, significant swipes
  if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > CONFIG.SWIPE_THRESHOLD) {
    if (dx > 0) {
      handleAnswer(true);  // swipe right = YES
    } else {
      handleAnswer(false); // swipe left = NO
    }
  }
}

// ============================================================
// KEYBOARD SUPPORT
// ============================================================
document.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
    handleAnswer(true);
  } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
    handleAnswer(false);
  }
});

// ============================================================
// EVENT LISTENERS
// ============================================================
dom.btnYes.addEventListener('click', () => handleAnswer(true));
dom.btnNo.addEventListener('click', () => handleAnswer(false));
// dom.btnVote — обычная ссылка <a>, обработчик не нужен
dom.btnRetry.addEventListener('click', resetGame);

dom.objectCard.addEventListener('touchstart', onTouchStart, { passive: true });
dom.objectCard.addEventListener('touchmove', onTouchMove, { passive: true });
dom.objectCard.addEventListener('touchend', onTouchEnd);

// Prevent double-tap zoom
document.addEventListener('dblclick', (e) => e.preventDefault());

// ============================================================
// INIT
// ============================================================
// Игра не запускается автоматически — ждем нажатия Играть
  // resetGame() вызывается из startGame() после клика

})();