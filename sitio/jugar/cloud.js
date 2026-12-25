// Accounts and cloud saves. With FIREBASE = null the game runs as a guest on this device only.
import { FIREBASE, SITE_URL } from './config.js';
export const enabled = !!FIREBASE;
const V = 'https://www.gstatic.com/firebasejs/13.5.1/';
let A, S, auth, db;

export async function init(onUser) {
  if (!enabled) return;
  const app = await import(V + 'firebase-app.js');
  [A, S] = await Promise.all([import(V + 'firebase-auth.js'), import(V + 'firebase-firestore.js')]);
  const a = app.initializeApp(FIREBASE);
  auth = A.getAuth(a); auth.languageCode = 'es'; db = S.getFirestore(a);
  A.onAuthStateChanged(auth, onUser);
}
export async function google() {
  if (!window.Android) return A.signInWithPopup(auth, new A.GoogleAuthProvider());
  // Google refuses its sign-in page inside an app's WebView: entrar.html does it in the real browser and sends the token back.
  // The random state proves that the answer belongs to a sign-in that this phone started.
  const state = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
  localStorage.setItem('pokehuevo-login', state);
  window.Android.openBrowser(SITE_URL + 'entrar.html#' + state);
}
/** Finishes an Android sign-in when the browser has sent the player back to the app. */
export async function finishGoogle() {
  const back = enabled && auth && window.Android?.takeLogin(); if (!back) return false;
  const q = new URLSearchParams(back), state = localStorage.getItem('pokehuevo-login'); localStorage.removeItem('pokehuevo-login');
  if (!state || q.get('state') !== state) return false;
  await A.signInWithCredential(auth, A.GoogleAuthProvider.credential(q.get('token')));
  return true;
}
export const signUp = (mail, pass) => A.createUserWithEmailAndPassword(auth, mail, pass);
export const signIn = (mail, pass) => A.signInWithEmailAndPassword(auth, mail, pass);
export const recover = mail => A.sendPasswordResetEmail(auth, mail);
export async function remove() { const u = auth.currentUser; await wait(S.deleteDoc(ref(u.uid))); await A.deleteUser(u); }
/** For online.js. */
export const fs = () => ({ S, db, uid: auth.currentUser.uid });
export const signOut = () => A.signOut(auth);
const ref = uid => S.doc(db, 'saves', uid);
export async function load(uid) { const d = await S.getDocFromServer(ref(uid)); return d.exists() ? JSON.parse(d.data().json) : null; }
// Without a connection Firestore waits for ever, so give up and let the game try again later.
const wait = (p, ms = 10000) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(Object.assign(new Error('offline'), { code: 'unavailable' })), ms))]);
export const store = (uid, save) => wait(S.setDoc(ref(uid), { json: JSON.stringify(save), updated: save.updated }));

export function explain(e) {
  const c = e?.code || '';
  if (/invalid-credential|wrong-password|user-not-found/.test(c)) return 'El correo o la contraseña no coinciden.';
  if (/email-already/.test(c)) return 'Ese correo ya tiene cuenta. Prueba a entrar.';
  if (/weak-password/.test(c)) return 'La contraseña necesita 6 caracteres o más.';
  if (/invalid-email|missing-email/.test(c)) return 'Escribe un correo válido.';
  if (/popup-closed|cancelled/.test(c)) return 'Has cerrado la ventana de Google.';
  if (/permission-denied/.test(c)) return 'No tienes permiso para hacer eso.';
  if (/requires-recent-login/.test(c)) return 'Por seguridad, cierra sesión, vuelve a entrar y bórrala entonces.';
  if (/popup-blocked/.test(c)) return 'El navegador ha bloqueado la ventana de Google. Permítela y prueba otra vez.';
  if (/network|unavailable/.test(c)) return 'No hay conexión. Inténtalo otra vez.';
  return 'No se ha podido completar. Inténtalo otra vez.';
}
