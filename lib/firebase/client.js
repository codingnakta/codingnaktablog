import { getApps, initializeApp, getApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, connectAuthEmulator, signInWithPopup, setPersistence, inMemoryPersistence, signOut } from 'firebase/auth';

const emulators = process.env.NEXT_PUBLIC_FIREBASE_EMULATORS === '1';
const config = emulators ? {
  apiKey:'demo-api-key', authDomain:'demo-codingnakta.firebaseapp.com',
  projectId:'demo-codingnakta', appId:'demo-codingnakta',
} : {
  apiKey: 'AIzaSyAaWA1X94MW64KZOFfOOj_0xm0qB4KcBbQ',
  authDomain: 'codingnaktablog.firebaseapp.com',
  projectId: 'codingnaktablog',
  storageBucket: 'codingnaktablog.firebasestorage.app',
  messagingSenderId: '602746631567',
  appId: '1:602746631567:web:9dafa3c35ed77ce1efc7fa',
  measurementId: 'G-D5NDRYPFYY',
};

function app() { return getApps().length ? getApp() : initializeApp(config); }

export async function signInOwner() {
  const auth = getAuth(app());
  if (emulators && !auth.emulatorConfig) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', {disableWarnings:true});
  }
  await setPersistence(auth, inMemoryPersistence);
  const credential = await signInWithPopup(auth, new GoogleAuthProvider());
  try {
    const token = await credential.user.getIdToken();
    const result = await fetch('/api/login', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({token}) });
    if (!result.ok) throw new Error((await result.json()).error);
  } finally {
    await signOut(auth);
  }
}

export async function enableAnalytics() {
  if (emulators) return;
  const { getAnalytics, isSupported } = await import('firebase/analytics');
  if (await isSupported()) getAnalytics(app());
}
