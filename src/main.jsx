import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'

// Firebase 초기화
import { initializeApp } from 'firebase/app'
import { getFirestore, doc, getDoc, setDoc, deleteDoc, collection, getDocs } from 'firebase/firestore'

const firebaseConfig = {
  apiKey: "AIzaSyAmqER5913WWFzhVcoABBEibhouvFk2WUg",
  authDomain: "paran-math.firebaseapp.com",
  projectId: "paran-math",
  storageBucket: "paran-math.firebasestorage.app",
  messagingSenderId: "876432468378",
  appId: "1:876432468378:web:0d921baad20f3522293223"
};

// Firebase 앱 초기화
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// 키를 Firestore 문서 ID로 변환 (슬래시, 콜론을 언더스코어로)
const keyToDocId = (key) => key.replace(/\//g, '_').replace(/:/g, '__');

// Firestore 기반 스토리지 구현 (window.storage 대체)
window.storage = {
  async get(key) {
    try {
      const docId = keyToDocId(key);
      const docRef = doc(db, 'storage', docId);
      const docSnap = await getDoc(docRef);
      
      if (docSnap.exists()) {
        return { key, value: docSnap.data().value };
      }
      return null;
    } catch (e) {
      console.error('Firestore get error:', e);
      // 오프라인 fallback: localStorage
      try {
        const value = localStorage.getItem(key);
        return value ? { key, value } : null;
      } catch (le) {
        return null;
      }
    }
  },
  
  async set(key, value) {
    try {
      const docId = keyToDocId(key);
      const docRef = doc(db, 'storage', docId);
      await setDoc(docRef, { 
        key, 
        value, 
        updatedAt: new Date().toISOString() 
      });
      
      // localStorage에도 백업
      try {
        localStorage.setItem(key, value);
      } catch (le) {
        // localStorage 용량 초과 무시
      }
      
      return { key, value };
    } catch (e) {
      console.error('Firestore set error:', e);
      // 오프라인 fallback: localStorage
      try {
        localStorage.setItem(key, value);
        return { key, value };
      } catch (le) {
        return null;
      }
    }
  },
  
  async delete(key) {
    try {
      const docId = keyToDocId(key);
      const docRef = doc(db, 'storage', docId);
      await deleteDoc(docRef);
      
      // localStorage에서도 삭제
      try {
        localStorage.removeItem(key);
      } catch (le) {
        // 무시
      }
      
      return { key, deleted: true };
    } catch (e) {
      console.error('Firestore delete error:', e);
      try {
        localStorage.removeItem(key);
        return { key, deleted: true };
      } catch (le) {
        return null;
      }
    }
  },
  
  async list(prefix = '') {
    try {
      const keys = [];
      const storageRef = collection(db, 'storage');
      const querySnapshot = await getDocs(storageRef);
      
      querySnapshot.forEach((docSnap) => {
        const data = docSnap.data();
        if (data.key && data.key.startsWith(prefix)) {
          keys.push(data.key);
        }
      });
      
      return { keys, prefix };
    } catch (e) {
      console.error('Firestore list error:', e);
      // 오프라인 fallback: localStorage
      try {
        const keys = [];
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key && key.startsWith(prefix)) {
            keys.push(key);
          }
        }
        return { keys, prefix };
      } catch (le) {
        return { keys: [], prefix };
      }
    }
  }
};

// 연결 상태 표시
console.log('🔥 Firebase 연결됨 - paran-math');

// 전역 에러 핸들러 (흰 화면 디버깅용)
window.addEventListener('unhandledrejection', (event) => {
  console.error('Unhandled Promise Rejection:', event.reason);
  const root = document.getElementById('root');
  if (root && (!root.innerHTML || root.innerHTML.trim() === '')) {
    root.innerHTML = '<div style="padding:40px;background:#1a0030;min-height:100vh;color:#fff;font-family:monospace"><h2 style="color:#f87171">🚨 앱 로딩 오류 (Promise)</h2><pre style="background:#2d0050;padding:20px;border-radius:8px;overflow:auto;color:#fbbf24">' + (event.reason?.stack || String(event.reason)) + '</pre><button onclick="location.reload()" style="margin-top:20px;padding:10px 24px;background:#7c3aed;color:#fff;border:none;border-radius:8px;cursor:pointer">새로고침</button></div>';
  }
});

window.onerror = function(message, source, lineno, colno, error) {
  console.error('Global error:', message, 'at', source, lineno);
  const root = document.getElementById('root');
  if (root && (!root.innerHTML || root.innerHTML.trim() === '')) {
    root.innerHTML = '<div style="padding:40px;background:#1a0030;min-height:100vh;color:#fff;font-family:monospace"><h2 style="color:#f87171">🚨 앱 로딩 오류</h2><pre style="background:#2d0050;padding:20px;border-radius:8px;overflow:auto;color:#fbbf24">' + message + '\n\nFile: ' + source + '\nLine: ' + lineno + '\n\n' + (error?.stack || '') + '</pre><button onclick="location.reload()" style="margin-top:20px;padding:10px 24px;background:#7c3aed;color:#fff;border:none;border-radius:8px;cursor:pointer">새로고침</button></div>';
  }
  return false;
};

ReactDOM.createRoot(document.getElementById('root')).render(
  <App />,
)
