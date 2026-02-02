// src/firebase.js
import { initializeApp, getApps, getApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage"; 
import { getAuth } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyAKey0Hrv_BZzD3kFjMpYEjt3Xhehs5BeE",
  authDomain: "bikepinmap.firebaseapp.com",
  projectId: "bikepinmap",
  storageBucket: "bikepinmap.firebasestorage.app",
  messagingSenderId: "91858681",
  appId: "1:91858681:web:fc10e719313b3275e06428",
  measurementId: "G-GGFLH84S15"
};

// ✅ すでに初期化されている場合は再利用
const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

// Firestore、Storage、Auth を初期化
const db = getFirestore(app);
const storage = getStorage(app); 
const auth = getAuth(app);

// ✅ すべてをエクスポート
export { db, storage, auth };