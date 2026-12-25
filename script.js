if ((document.body.classList.contains('portal-body') || document.body.classList.contains('display-body')) && !document.querySelector('link[href$="portal.css"]')) {
  const portalStyles = document.createElement('link');
  portalStyles.rel = 'stylesheet'; portalStyles.href = 'portal.css'; document.head.appendChild(portalStyles);
  const eventStyles = document.createElement('link');
  eventStyles.rel = 'stylesheet'; eventStyles.href = 'event-controls.css'; document.head.appendChild(eventStyles);
}
if (!document.querySelector('link[href$="game-timer.css"]')) { const timerStyles = document.createElement('link'); timerStyles.rel = 'stylesheet'; timerStyles.href = 'game-timer.css'; document.head.appendChild(timerStyles); }
if (!document.querySelector('link[href$="clash-assets.css"]')) { const clashStyles = document.createElement('link'); clashStyles.rel = 'stylesheet'; clashStyles.href = 'clash-assets.css'; document.head.appendChild(clashStyles); }
const notice = document.createElement('div');
notice.className = 'unofficial-notice';
notice.textContent = 'This material is unofficial and is not endorsed by Supercell.';
document.body.appendChild(notice);
if (!window.location.pathname.endsWith('index.html') && !window.location.pathname.endsWith('/it-clash/')) {
  const backButton = document.createElement('button');
  backButton.className = 'back-button'; backButton.textContent = '← BACK';
  backButton.addEventListener('click', () => window.history.length > 1 ? window.history.back() : window.location.assign('index.html'));
  document.body.appendChild(backButton);
}

const menuButton = document.querySelector('.menu-toggle');
const nav = document.querySelector('nav');
if (menuButton) menuButton.addEventListener('click', () => nav.classList.toggle('open'));

const languageButton = document.querySelector('.language');
const setLanguage = (language) => {
  document.documentElement.lang = language === 'ar' ? 'ar' : 'en';
  document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
  document.querySelectorAll('[data-en]').forEach((element) => {
    element.innerHTML = language === 'ar' ? element.dataset.ar : element.dataset.en;
  });
  if (languageButton) languageButton.textContent = language === 'ar' ? 'EN' : 'عربي';
  localStorage.setItem('itClashLanguage', language);
};

if (languageButton) {
  languageButton.addEventListener('click', () => {
    setLanguage(document.documentElement.lang === 'ar' ? 'en' : 'ar');
  });
}

setLanguage(localStorage.getItem('itClashLanguage') || 'en');

// Local event controls. These demonstrate the workflow in a static prototype.
// For a real competition, replace localStorage with a protected backend/database.
const questionKey = 'itClashQuestions';
const teamKey = 'itClashTeams';
const getQuestions = () => JSON.parse(localStorage.getItem(questionKey) || '[]');
const saveQuestions = (questions) => localStorage.setItem(questionKey, JSON.stringify(questions));
const getTeams = () => JSON.parse(localStorage.getItem(teamKey) || '[]');
const saveTeams = (teams) => localStorage.setItem(teamKey, JSON.stringify(teams));

const teamLoginForm = document.getElementById('teamLoginForm');
if (teamLoginForm) {
  teamLoginForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const name = document.getElementById('teamName').value.trim();
    const teams = getTeams();
    let team = teams.find((item) => item.name.toLowerCase() === name.toLowerCase());
    if (!team) { team = { name, score: 0, answered: [] }; teams.push(team); saveTeams(teams); }
    localStorage.setItem('itClashTeamName', name);
    showTeamDashboard(team);
  });
}

function makeQrPattern(seed) {
  let value = 0; for (const char of seed) value += char.charCodeAt(0);
  return Array.from({ length: 121 }, (_, index) => `<i style="opacity:${((value * (index + 7)) % 11) > 4 ? 1 : 0}"></i>`).join('');
}

function showTeamDashboard(team) {
  const questions = getQuestions(); const activeQuestion = questions[questions.length - 1];
  const main = document.querySelector('.portal');
  main.className = 'team-dashboard';
  main.innerHTML = `<p class="kicker">TEAM CONSOLE</p><h1>${team.name}</h1><span class="score-chip">LIVE SCORE: ${team.score}</span>${team.lastResult ? `<p class="answer-result ${team.lastResult.startsWith('Correct') ? 'correct' : 'wrong'}">${team.lastResult}</p>` : ''}<div class="qr-badge"><div class="qr-grid">${makeQrPattern(team.name)}</div><b>TEAM ACCESS QR</b><p class="admin-note">Show this unique access badge to the organizers when requested.</p></div>${activeQuestion ? renderTeamQuestion(activeQuestion, team) : '<div class="access-form"><h2>Waiting for the next question…</h2><p>The organizer will add a question from the Admin Panel.</p></div>'}`;
}

function getCurrentPoints(question) {
  const publishedAt = question.publishedAt || Date.now();
  const elapsedSeconds = Math.floor((Date.now() - publishedAt) / 1000);
  return Math.max(0, 1000 - Math.floor(elapsedSeconds * (1000 / 60)));
}

function startTimer(question) {
  const timer = document.getElementById('questionTimer');
  if (!timer) return;
  const update = () => {
    const points = getCurrentPoints(question);
    timer.querySelector('strong').textContent = `${points} PTS`;
    timer.classList.toggle('urgent', points <= 250);
  };
  update();
  setInterval(update, 1000);
}

function renderTeamQuestion(question, team) {
  const alreadyAnswered = team.answered.includes(question.id);
  const choices = question.options.map((option, index) => `<button class="answer-choice" data-answer="${index}" ${alreadyAnswered ? 'disabled' : ''}>${String.fromCharCode(65 + index)}. ${option}</button>`).join('');
  setTimeout(() => { document.querySelectorAll('[data-answer]').forEach((button) => button.addEventListener('click', () => submitAnswer(team.name, question, Number(button.dataset.answer)))); startTimer(question); }, 0);
  return `<section class="access-form"><p class="kicker">${question.round} · ${question.category}</p><div id="questionTimer" class="question-timer"><span>POINTS LEFT</span><strong>1000 PTS</strong></div><h2>${question.question}</h2><div class="answer-grid">${choices}</div>${alreadyAnswered ? '<p class="form-message">Your answer has been submitted.</p>' : ''}</section>`;
}

function submitAnswer(teamName, question, selected) {
  const teams = getTeams(); const team = teams.find((item) => item.name === teamName);
  if (!team || team.answered.includes(question.id)) return;
  team.answered.push(question.id);
  const points = getCurrentPoints(question);
  const correct = selected === Number(question.correct);
  if (correct) team.score += points;
  team.lastResult = correct ? `Correct! +${points} points` : 'Incorrect answer. +0 points';
  saveTeams(teams); showTeamDashboard(team);
}

const questionList = document.getElementById('questionList');
function renderQuestions() {
  if (!questionList) return;
  const questions = getQuestions();
  questionList.innerHTML = questions.length ? questions.map((item, index) => `<article class="question-item"><span>${item.round} · ${item.category}</span><p>${item.question}</p><small>Correct answer: ${item.options ? item.options[item.correct] : item.answer}</small><br><button data-delete="${index}">Delete</button></article>`).join('') : '<p>No questions added yet.</p>';
  questionList.querySelectorAll('[data-delete]').forEach((button) => button.addEventListener('click', () => {
    const questions = getQuestions(); questions.splice(Number(button.dataset.delete), 1); saveQuestions(questions); renderQuestions();
  }));
}
const questionForm = document.getElementById('questionForm');
if (questionForm) {
  const answerField = document.getElementById('questionAnswer');
  const optionFields = document.createElement('div');
  optionFields.innerHTML = `<label>Choice A<input id="optionA" required placeholder="First choice"></label><label>Choice B<input id="optionB" required placeholder="Second choice"></label><label>Choice C<input id="optionC" required placeholder="Third choice"></label><label>Choice D<input id="optionD" required placeholder="Fourth choice"></label><label>Correct choice<select id="correctChoice"><option value="0">A</option><option value="1">B</option><option value="2">C</option><option value="3">D</option></select></label><p class="admin-note">Every question needs four choices. Teams see choices only; the answer remains in this panel.</p>`;
  answerField.closest('label').replaceWith(optionFields);
  renderQuestions();
  questionForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const questions = getQuestions();
    questions.push({ id: Date.now(), publishedAt: Date.now(), round: document.getElementById('questionRound').value, category: document.getElementById('questionCategory').value, question: document.getElementById('questionText').value.trim(), options: [document.getElementById('optionA').value.trim(), document.getElementById('optionB').value.trim(), document.getElementById('optionC').value.trim(), document.getElementById('optionD').value.trim()], correct: document.getElementById('correctChoice').value });
    saveQuestions(questions); questionForm.reset(); renderQuestions();
  });
  document.getElementById('clearQuestions').addEventListener('click', () => { saveQuestions([]); saveTeams(getTeams().map((team) => ({ ...team, answered: [] }))); renderQuestions(); });
}
const displayQuestion = document.getElementById('displayQuestion');
if (displayQuestion) {
  const questions = getQuestions(); const lastQuestion = questions[questions.length - 1];
  if (lastQuestion) {
    displayQuestion.innerHTML = `<div class="display-layout"><div><p class="kicker">${lastQuestion.round}</p><div id="questionTimer" class="question-timer"><span>POINTS LEFT</span><strong>1000 PTS</strong></div><h1>${lastQuestion.question}</h1><div class="answer-grid">${lastQuestion.options.map((option, index) => `<div class="answer-choice">${String.fromCharCode(65 + index)}. ${option}</div>`).join('')}</div></div><aside class="live-leaderboard"><h2>LIVE LEADERBOARD</h2>${getTeams().sort((a,b) => b.score - a.score).map((team, index) => `<div class="leader-row"><span>${index + 1}. ${team.name}</span><b>${team.score}</b></div>`).join('') || '<p>No teams connected yet.</p>'}</aside></div>`;
    startTimer(lastQuestion);
    document.getElementById('displayCategory').textContent = lastQuestion.category;
  }
  // Keeps the projector view synchronized when the admin or teams update data in another tab.
  setInterval(() => window.location.reload(), 4000);
}

// Real-time mode becomes available immediately after firebase-config.js is completed.
// The existing local prototype remains usable for design/testing without credentials.
import('./firebase-game.js').then(({ game }) => {
  if (!game.enabled) return;
  game.start().then(() => {
    document.documentElement.dataset.realtime = 'connected';
    document.dispatchEvent(new CustomEvent('itclash:realtime-ready', { detail: game }));
  });
}).catch(() => { /* Firebase is optional until the event project is configured. */ });
