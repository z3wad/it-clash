import { firebaseConfig } from './firebase-config.js';
import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.0.0/firebase-app.js';
import { getDatabase, ref, set, update, onValue, runTransaction, push } from 'https://www.gstatic.com/firebasejs/12.0.0/firebase-database.js';

const configured = firebaseConfig.apiKey && firebaseConfig.databaseURL && firebaseConfig.projectId;

// A game is isolated by a six-character game PIN, allowing multiple events later.
const pin = new URLSearchParams(location.search).get('pin') || localStorage.getItem('itClashPin') || 'CLASH1';
localStorage.setItem('itClashPin', pin);

export const game = {
  enabled: Boolean(configured), pin,
  async start() {
    if (!configured) return false;
    const app = initializeApp(firebaseConfig);
    this.db = getDatabase(app);
    this.root = ref(this.db, `games/${pin}`);
    return true;
  },
  state(callback) { if (this.enabled && this.root) onValue(this.root, snap => callback(snap.val() || {})); },
  create(data) { return set(this.root, data); },
  publishQuestion(question) {
    return update(this.root, { activeQuestion: { ...question, publishedAt: Date.now(), open: true }, phase: 'question' });
  },
  endQuestion() { return update(this.root, { 'activeQuestion/open': false, phase: 'results' }); },
  async joinTeam(name) {
    const teamId = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
    await runTransaction(ref(this.db, `games/${pin}/teams/${teamId}`), team => team || ({ name, score: 0, answered: {} }));
    return teamId;
  },
  async answer(teamId, question, selected) {
    const answerRef = ref(this.db, `games/${pin}/teams/${teamId}`);
    const elapsed = Math.max(0, (Date.now() - question.publishedAt) / 1000);
    const points = Math.max(0, 1000 - Math.floor((elapsed / 60) * 1000));
    await runTransaction(answerRef, team => {
      if (!team || team.answered?.[question.id] || !question.open) return team;
      team.answered ||= {}; team.answered[question.id] = { selected, correct: selected === Number(question.correct), points: selected === Number(question.correct) ? points : 0 };
      team.score = (team.score || 0) + (selected === Number(question.correct) ? points : 0);
      return team;
    });
  }
};
