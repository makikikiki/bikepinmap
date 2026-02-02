import React, { useState } from "react";
import { auth, db } from "./firebase";
import { signInWithPopup, GoogleAuthProvider } from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";

function Auth() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  // Googleログイン処理
  const handleGoogleLogin = async () => {
    setError("");
    setIsLoading(true);

    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });

      const result = await signInWithPopup(auth, provider);
      const user = result.user;
      console.log("Googleログイン成功:", user.email);

      // Firestoreにユーザー情報を保存
      const userDocRef = doc(db, "users", user.uid);
      const userDoc = await getDoc(userDocRef);

      if (!userDoc.exists()) {
        console.log("新規ユーザーを作成します");
        await setDoc(userDocRef, {
          uid: user.uid,
          email: user.email,
          displayName: user.displayName || "名無し",
          photoURL: user.photoURL || null,
          nickname: user.displayName || "名無し",
          bio: "",
          profileImageUrl: null,
          instagram: "",
          twitter: "",
          isPublic: false,        // 🆕 写真の公開設定（デフォルト: OFF）
          friendCount: 0,         // 🆕 フレンド数
          qrCode: user.uid,       // 🆕 QRコード用ID
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        console.log("新規ユーザー作成完了");
      } else {
        console.log("既存ユーザーでログイン");
      }

      console.log("ログイン完了");
    } catch (error) {
      console.error("Googleログインエラー:", error);
      
      if (error.code === "auth/popup-closed-by-user") {
        setError("ログインがキャンセルされました");
      } else if (error.code === "auth/popup-blocked") {
        setError("ポップアップがブロックされました");
      } else {
        setError("ログインに失敗しました");
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div style={{
      width: "100vw",
      height: "100vh",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
      padding: "20px",
      overflow: "hidden",
      boxSizing: "border-box"
    }}>
      <div style={{
        background: "white",
        borderRadius: "20px",
        boxShadow: "0 20px 60px rgba(0,0,0,0.3)",
        width: "calc(100% - 40px)",
        maxWidth: "420px",
        padding: "50px 30px",
        position: "relative",
        overflow: "hidden",
        margin: "0 auto",
        textAlign: "center"
      }}>
        {/* ロゴ・タイトル */}
        <div style={{ marginBottom: "40px" }}>
          <h1 style={{
            fontSize: "32px",
            fontWeight: "bold",
            color: "#333",
            margin: "0 0 12px 0"
          }}>
            🏍️ BikePinMap
          </h1>
          <p style={{ 
            color: "#666", 
            fontSize: "15px", 
            margin: 0,
            lineHeight: "1.5"
          }}>
            バイクツーリングの思い出を記録しよう
          </p>
        </div>

        {/* エラーメッセージ */}
        {error && (
          <div style={{
            padding: "12px",
            background: "#fee",
            border: "1px solid #fcc",
            borderRadius: "8px",
            color: "#c33",
            fontSize: "14px",
            marginBottom: "24px",
            textAlign: "left"
          }}>
            {error}
          </div>
        )}

        {/* Googleログインボタン */}
        <button
          onClick={handleGoogleLogin}
          disabled={isLoading}
          style={{
            width: "100%",
            padding: "16px 24px",
            background: isLoading ? "#ccc" : "white",
            color: isLoading ? "#999" : "#444",
            border: "2px solid #e0e0e0",
            borderRadius: "12px",
            fontSize: "17px",
            fontWeight: "600",
            cursor: isLoading ? "not-allowed" : "pointer",
            transition: "all 0.2s ease",
            boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "12px",
            marginBottom: "24px"
          }}
          onMouseEnter={(e) => {
            if (!isLoading) {
              e.target.style.boxShadow = "0 4px 12px rgba(0,0,0,0.15)";
              e.target.style.transform = "translateY(-2px)";
            }
          }}
          onMouseLeave={(e) => {
            if (!isLoading) {
              e.target.style.boxShadow = "0 2px 8px rgba(0,0,0,0.1)";
              e.target.style.transform = "translateY(0)";
            }
          }}
        >
          {isLoading ? (
            <>
              <div style={{
                width: "20px",
                height: "20px",
                border: "3px solid #f3f3f3",
                borderTop: "3px solid #667eea",
                borderRadius: "50%",
                animation: "spin 1s linear infinite"
              }}></div>
              ログイン中...
            </>
          ) : (
            <>
              <svg width="20" height="20" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
              </svg>
              Googleで続ける
            </>
          )}
        </button>

        {/* 説明文 */}
        <p style={{
          fontSize: "13px",
          color: "#999",
          lineHeight: "1.6",
          margin: 0
        }}>
          初回ログイン時にアカウントが作成されます<br/>
          次回以降は自動でログインします
        </p>

        <style>{`
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    </div>
  );
}

export default Auth;