import React, { useState, useEffect } from "react";
import { auth } from "./firebase";
import { onAuthStateChanged } from "firebase/auth";
import MapView_Google from "./MapView_Google";
import UploadPhoto from "./UploadPhoto";
import Login from "./Login";
import Login_test from "./Login_test";
import "./App.css";

function App() {
  const [showModal, setShowModal] = useState(false);
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);
  
  // 🆕 URLパラメータでテストモードを判定
  const isTestMode = new URLSearchParams(window.location.search).get('test') === '1';

  // ログイン状態を監視
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      setLoading(false);
      console.log("ログイン状態:", user ? "ログイン中" : "未ログイン");
    });

    return () => unsubscribe();
  }, []);

  const handleUploadComplete = () => {
    setShowModal(false);
    setRefreshTrigger(prev => prev + 1);
  };

  // ローディング中
  if (loading) {
    return (
      <div style={{
        width: "100vw",
        height: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "linear-gradient(135deg, rgb(102, 126, 234) 0%, rgb(118, 75, 162) 100%)"
      }}>
        <div style={{
          width: "60px",
          height: "60px",
          border: "6px solid rgba(255,255,255,0.3)",
          borderTop: "6px solid white",
          borderRadius: "50%",
          animation: "spin 1s linear infinite"
        }} />
        <style>{`
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    );
  }

  // 未ログインの場合はログイン画面を表示
  if (!currentUser) {
    return isTestMode ? <Login_test /> : <Login />;
  }

  // ログイン済みの場合はマップを表示
  return (
    <div className="App">
      <MapView_Google 
        key={refreshTrigger}
        onAddPhotoClick={() => setShowModal(true)}
        currentUser={currentUser}
      />

      {/* モーダルウィンドウ */}
      {showModal && (
        <div
          onClick={() => setShowModal(false)}
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            width: "100vw",
            height: "100vh",
            backgroundColor: "rgba(0, 0, 0, 0.6)",
            zIndex: 1999,
            animation: "fadeIn 0.3s ease",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {/* モーダル本体 */}
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: "white",
              borderRadius: "20px",
              boxShadow: "0 10px 40px rgba(0,0,0,0.3)",
              width: "90%",
              height: "60%",
              maxWidth: "500px",
              maxHeight: "650px",
              overflowY: "auto",
              animation: "scaleIn 0.3s ease",
              position: "relative",
            }}
          >
            <button
              onClick={() => setShowModal(false)}
              onTouchStart={(e) => (e.currentTarget.style.transform = "scale(0.9)")}
              onTouchEnd={(e) => (e.currentTarget.style.transform = "scale(1)")}
              style={{
                position: "absolute",
                top: "15px",
                right: "15px",
                background: "rgba(0,0,0,0.05)",
                border: "none",
                borderRadius: "50%",
                width: "32px",
                height: "32px",
                fontSize: "20px",
                cursor: "pointer",
                color: "#666",
                transition: "all 0.2s ease",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                zIndex: 2001,
              }}
            >
              ✖
            </button>
            <UploadPhoto 
              onUploaded={handleUploadComplete}
              onClose={() => setShowModal(false)}
              currentUser={currentUser}
            />
          </div>
        </div>
      )}

      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }

        @keyframes scaleIn {
          from {
            opacity: 0;
            transform: scale(0.9);
          }
          to {
            opacity: 1;
            transform: scale(1);
          }
        }
      `}</style>
    </div>
  );
}

export default App;