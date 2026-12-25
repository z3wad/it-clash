import { firebaseConfig } from './firebase-config.js';
import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.0.0/firebase-app.js';
import { getAuth, signInAnonymously, signInWithEmailAndPassword, signOut, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/12.0.0/firebase-auth.js';
import { getDatabase, ref, set, update, get, onValue, push, runTransaction } from 'https://www.gstatic.com/firebasejs/12.0.0/firebase-database.js';

const app = initializeApp(firebaseConfig), auth = getAuth(app), db = getDatabase(app);
const cleanPin = value => value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
const slug = value => value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '').slice(0, 40);
const pub = pin => ref(db, `games/${cleanPin(pin)}/public`), admin = pin => ref(db, `games/${cleanPin(pin)}/admin`);

export const game = {
  pin: '', uid: '', isAdmin: false,
  async anonymous() { if (!auth.currentUser) await signInAnonymously(auth); this.uid = auth.currentUser.uid; return this.uid; },
  async adminLogin(email, password) { await signInWithEmailAndPassword(auth, email, password); return this.refreshAdmin(); },
  async refreshAdmin() { this.uid = auth.currentUser?.uid || ''; this.isAdmin = this.uid && (await get(ref(db, `admins/${this.uid}`))).exists(); return this.isAdmin; },
  logout: () => signOut(auth),
  onAuth(fn) { return onAuthStateChanged(auth, async user => { await this.refreshAdmin(); fn(user, this.isAdmin); }); },
  watch(pin, callback) { this.pin = cleanPin(pin); return onValue(pub(this.pin), s => callback(s.val() || {})); },
  watchAdmin(pin, callback) { this.pin = cleanPin(pin); return onValue(admin(this.pin), s => callback(s.val() || {})); },
  async create(pin) { this.pin = cleanPin(pin); await set(ref(db, `games/${this.pin}`), { public: { pin: this.pin, status: 'lobby', round: 'Round 1 — All In', teams: {}, leaderboard: {}, settings: { maxTeams: 8 }, createdAt: Date.now() }, admin: { questions: {}, answerKeys: {} } }); },
  async saveQuestion(q, id = '') { const key = id || push(ref(db, `games/${this.pin}/admin/questions`)).key; const saved = { id: key, text: q.text, options: q.options, category: q.category, round: q.round, duration: Number(q.duration || 60), maxPoints: Number(q.maxPoints || 1000), order: Number(q.order || Date.now()) }; await update(admin(this.pin), { [`questions/${key}`]: saved, [`answerKeys/${key}`]: Number(q.correct) }); return key; },
  deleteQuestion(id) { return update(admin(this.pin), { [`questions/${id}`]: null, [`answerKeys/${id}`]: null }); },
  async publish(id, q, correct) { const activeQuestion = { id, text: q.text, options: q.options, category: q.category, round: q.round, duration: Number(q.duration), maxPoints: Number(q.maxPoints), startedAt: Date.now(), pausedAt: null, pausedMs: 0, open: true, reveal: false }; await update(pub(this.pin), { activeQuestion, status: 'question', round: q.round, answerCount: 0, revealedAnswer: null }); await update(admin(this.pin), { [`answerKeys/${id}`]: Number(correct) }); },
  control(values) { return update(pub(this.pin), values); },
  async pause() { const q = (await get(ref(db, `games/${this.pin}/public/activeQuestion`))).val(); if (q?.open && !q.pausedAt) return update(pub(this.pin), { 'activeQuestion/pausedAt': Date.now(), status: 'paused' }); },
  async resume() { const q = (await get(ref(db, `games/${this.pin}/public/activeQuestion`))).val(); if (q?.pausedAt) return update(pub(this.pin), { 'activeQuestion/pausedMs': (q.pausedMs || 0) + Date.now() - q.pausedAt, 'activeQuestion/pausedAt': null, status: 'question' }); },
  async joinTeam(name) { await this.anonymous(); const id = slug(name); if (!id) throw Error('Enter a valid team name.'); const item = { name: name.trim(), uid: this.uid, score: 0, joinedAt: Date.now(), finalRole: '' }; const result = await runTransaction(ref(db, `games/${this.pin}/public/teams/${id}`), old => old || item); if (!result.committed && result.snapshot.val()?.uid !== this.uid) throw Error('That team name is already in use.'); return id; },
  async answer(teamId, choice) { await this.anonymous(); const active = (await get(ref(db, `games/${this.pin}/public/activeQuestion`))).val(); if (!active?.open || active.reveal) throw Error('Answering is closed.'); const result = await runTransaction(ref(db, `games/${this.pin}/public/answers/${active.id}/${teamId}`), old => old || { choice: Number(choice), uid: this.uid, submittedAt: Date.now() }); if (!result.committed) throw Error('Your answer is already locked.'); },
  async scoreAndReveal() { const [s, a] = await Promise.all([get(pub(this.pin)), get(admin(this.pin))]); const state = s.val() || {}, active = state.activeQuestion, correct = a.val()?.answerKeys?.[active?.id]; if (!active) return; const elapsed = Math.max(0, Math.min(active.duration, (Date.now() - active.startedAt - (active.pausedMs || 0)) / 1000)); const points = Math.max(0, Math.round(active.maxPoints * (1 - elapsed / active.duration))), answers = state.answers?.[active.id] || {}; const updates = { 'activeQuestion/open': false, 'activeQuestion/reveal': true, revealedAnswer: correct, status: 'results' }; Object.entries(answers).forEach(([id, answer]) => { const yes = answer.choice === correct, old = state.teams?.[id]?.score || 0; updates[`teams/${id}/lastResult`] = { correct: yes, points: yes ? points : 0, questionId: active.id }; if (yes) updates[`teams/${id}/score`] = old + points; }); const rows = Object.entries(state.teams || {}).map(([id, team]) => ({ id, name: team.name, score: updates[`teams/${id}/score`] ?? team.score ?? 0 })).sort((x,y) => y.score-x.score); rows.forEach((team, i) => updates[`leaderboard/${team.id}`] = { ...team, position: i + 1 }); await update(pub(this.pin), updates); },
  reset() { return update(pub(this.pin), { status: 'lobby', activeQuestion: null, answers: null, leaderboard: {}, answerCount: 0 }); }
};
