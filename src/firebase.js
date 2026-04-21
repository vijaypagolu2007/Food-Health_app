import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyCo022wvLecD7Xn8Q2o2YIc66RsOyGnv5c",
  authDomain: "contextcrave-2026.firebaseapp.com",
  projectId: "contextcrave-2026",
  storageBucket: "contextcrave-2026.firebasestorage.app",
  messagingSenderId: "495056710682",
  appId: "1:495056710682:web:0cdd78cdab55fed1d835a3"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
export const db = getFirestore(app);
