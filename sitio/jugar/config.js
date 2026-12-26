// Paste here the web config from Firebase (Project settings > Your apps). These values are public by design.
export const FIREBASE = {
  apiKey: 'AIzaSyDwe7tFHWM8VedGlxZUkPrr-goDVkr2sew', authDomain: 'pokehuevo.firebaseapp.com', projectId: 'pokehuevo',
  storageBucket: 'pokehuevo.firebasestorage.app', messagingSenderId: '759137199533', appId: '1:759137199533:web:67ff5ee62134d187ebed24',
};
// Address of this folder on the web, ending in /. The Android app opens entrar.html there to sign in with Google.
export const SITE_URL = 'https://descargar.pokehuevo-app.workers.dev/jugar/';
// Friends, visits, trades and battles. Ready but switched off: to open it, publish reglas-online.txt in Firestore,
// set this to true, raise the version and rebuild the app and the page.
export const ONLINE = false;
// Only for test builds: the New Year event is always open and never counts as used.
export const TEST_YEAR = false;
// Where friends download the Android app.
export const APK_URL = '../pokehuevo.apk';
