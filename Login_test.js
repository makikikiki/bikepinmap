import React, { useState } from "react";
import { auth, db } from "./firebase";
import { 
  signInWithPopup, 
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword
} from "firebase/auth";
import { doc, setDoc, getDoc, serverTimestamp } from "firebase/firestore";

function Login_test() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSignUp, setIsSignUp] = useState(false);

  const saveUserToFirestore = async (user) => {
    try {
      const userRef = doc(db, "users", user.uid);
      const userDoc = await getDoc(userRef);

      if (!userDoc.exists()) {
        // 新規ユーザーの場合
        await setDoc(userRef, {
          uid: user.uid,
          email: user.email,
          displayName: user.displayName || email.split('@')[0] || "",
          photoURL: user.photoURL || "",
          nickname: "",
          bio: "",
          instagram: "",
          twitter: "",
          friendCount: 0,
          isPublic: false,
          lastLoginAt: serverTimestamp(),
          isOnline: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        console.log("✅ 新規ユーザーをFirestoreに保存しました");
      } else {
        // 既存ユーザーの場合
        await setDoc(userRef, {
          lastLoginAt: serverTimestamp(),
          isOnline: true,
          updatedAt: serverTimestamp(),
        }, { merge: true });
        console.log("✅ ログイン時刻を更新しました");
      }
    } catch (error) {
      console.error("❌ Firestore保存エラー:", error);
    }
  };

  const handleGoogleLogin = async () => {
    setIsLoading(true);
    setError("");
    const provider = new GoogleAuthProvider();

    try {
      const result = await signInWithPopup(auth, provider);
      await saveUserToFirestore(result.user);
    } catch (error) {
      if (error.code === 'auth/popup-closed-by-user' || error.code === 'auth/cancelled-popup-request') {
        setError("ログインがキャンセルされました");
      } else {
        setError("ログインに失敗しました");
      }
      setIsLoading(false);
    }
  };

  const handleEmailLogin = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      setError("メールアドレスとパスワードを入力してください");
      return;
    }

    setIsLoading(true);
    setError("");

    try {
      const result = await signInWithEmailAndPassword(auth, email, password);
      await saveUserToFirestore(result.user);
    } catch (error) {
      if (error.code === 'auth/invalid-credential') {
        setError("メールアドレスまたはパスワードが正しくありません");
      } else {
        setError("ログインに失敗しました: " + error.message);
      }
      setIsLoading(false);
    }
  };

  const handleEmailSignUp = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      setError("メールアドレスとパスワードを入力してください");
      return;
    }

    if (password.length < 6) {
      setError("パスワードは6文字以上にしてください");
      return;
    }

    setIsLoading(true);
    setError("");

    try {
      const result = await createUserWithEmailAndPassword(auth, email, password);
      await saveUserToFirestore(result.user);
    } catch (error) {
      if (error.code === 'auth/email-already-in-use') {
        setError("このメールアドレスは既に登録されています");
      } else {
        setError("新規登録に失敗しました: " + error.message);
      }
      setIsLoading(false);
    }
  };

  return (
    <div
      style={{
        width: "100vw",
        height: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
        padding: "20px",
        boxSizing: "border-box",
      }}
    >
      <div
        style={{
          backgroundColor: "white",
          borderRadius: "20px",
          padding: "48px 40px",
          width: "100%",
          maxWidth: "420px",
          boxShadow: "0 20px 60px rgba(0,0,0,0.3)",
          textAlign: "center",
          position: "relative",
        }}
      >
        {/* 🆕 テスト版バッジ */}
        <div
          style={{
            position: "absolute",
            top: "16px",
            right: "16px",
            backgroundColor: "#FF6B6B",
            color: "white",
            padding: "6px 16px",
            borderRadius: "20px",
            fontSize: "13px",
            fontWeight: "700",
            boxShadow: "0 2px 8px rgba(255, 107, 107, 0.4)",
          }}
        >
          🧪 テスト版
        </div>

        {/* ロゴ */}
        <div style={{ marginBottom: "32px" }}>
          <div style={{ fontSize: "64px", marginBottom: "16px" }}>🏍️</div>
          <h1 style={{ 
            fontSize: "32px", 
            fontWeight: "700", 
            color: "#1a1a1a", 
            margin: "0 0 8px 0",
            letterSpacing: "-0.5px"
          }}>
            BikePinMap
          </h1>
          <p style={{ 
            fontSize: "14px", 
            color: "#666", 
            margin: 0,
            fontWeight: "400"
          }}>
            バイクツーリングの思い出を地図で共有
          </p>
        </div>

        {/* Googleログインボタン */}
        <button
          onClick={handleGoogleLogin}
          disabled={isLoading}
          style={{
            width: "100%",
            padding: "16px",
            backgroundColor: "white",
            color: "#333",
            border: "2px solid #ddd",
            borderRadius: "12px",
            fontSize: "16px",
            fontWeight: "600",
            cursor: isLoading ? "not-allowed" : "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "12px",
            transition: "all 0.2s",
            opacity: isLoading ? 0.7 : 1,
            boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
          }}
          onMouseEnter={(e) => {
            if (!isLoading) {
              e.currentTarget.style.transform = "translateY(-2px)";
              e.currentTarget.style.boxShadow = "0 4px 12px rgba(0,0,0,0.15)";
            }
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = "translateY(0)";
            e.currentTarget.style.boxShadow = "0 2px 8px rgba(0,0,0,0.1)";
          }}
        >
          <svg width="20" height="20" viewBox="0 0 24 24">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
          </svg>
          <span>{isLoading ? "ログイン中..." : "Google で続ける"}</span>
        </button>

        {/* 🆕 区切り線 */}
        <div style={{ 
          display: "flex", 
          alignItems: "center", 
          margin: "24px 0",
          color: "#999",
          fontSize: "13px"
        }}>
          <div style={{ flex: 1, height: "1px", backgroundColor: "#e5e5e5" }}></div>
          <span style={{ padding: "0 12px" }}>テスト用ログイン</span>
          <div style={{ flex: 1, height: "1px", backgroundColor: "#e5e5e5" }}></div>
        </div>

        {/* 🆕 メールログインフォーム */}
        <form onSubmit={isSignUp ? handleEmailSignUp : handleEmailLogin}>
          {/* メールアドレス */}
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="メールアドレス"
            disabled={isLoading}
            style={{
              width: "100%",
              padding: "12px",
              marginBottom: "12px",
              fontSize: "14px",
              border: "1px solid #ddd",
              borderRadius: "8px",
              outline: "none",
              boxSizing: "border-box",
              backgroundColor: isLoading ? "#f5f5f5" : "white",
            }}
          />

          {/* パスワード */}
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="パスワード（6文字以上）"
            disabled={isLoading}
            style={{
              width: "100%",
              padding: "12px",
              marginBottom: "16px",
              fontSize: "14px",
              border: "1px solid #ddd",
              borderRadius: "8px",
              outline: "none",
              boxSizing: "border-box",
              backgroundColor: isLoading ? "#f5f5f5" : "white",
            }}
          />

          {/* ログイン/新規登録ボタン */}
          <div style={{ display: "flex", gap: "8px" }}>
            <button
              type="submit"
              onClick={() => setIsSignUp(false)}
              disabled={isLoading}
              style={{
                flex: 1,
                padding: "12px",
                backgroundColor: isLoading ? "#ccc" : "#667eea",
                color: "white",
                border: "none",
                borderRadius: "8px",
                fontSize: "15px",
                fontWeight: "600",
                cursor: isLoading ? "not-allowed" : "pointer",
                transition: "all 0.2s",
              }}
            >
              ログイン
            </button>
            <button
              type="submit"
              onClick={() => setIsSignUp(true)}
              disabled={isLoading}
              style={{
                flex: 1,
                padding: "12px",
                backgroundColor: isLoading ? "#ccc" : "#4CAF50",
                color: "white",
                border: "none",
                borderRadius: "8px",
                fontSize: "15px",
                fontWeight: "600",
                cursor: isLoading ? "not-allowed" : "pointer",
                transition: "all 0.2s",
              }}
            >
              新規登録
            </button>
          </div>
        </form>

        {/* エラーメッセージ */}
        {error && (
          <div
            style={{
              marginTop: "20px",
              padding: "12px",
              backgroundColor: "#fee",
              border: "1px solid #fcc",
              borderRadius: "8px",
              color: "#c33",
              fontSize: "14px",
            }}
          >
            {error}
          </div>
        )}

        {/* 🆕 テスト用説明 */}
        <div
          style={{
            marginTop: "20px",
            padding: "12px",
            backgroundColor: "#FFF9E6",
            border: "1px solid #FFE082",
            borderRadius: "8px",
            fontSize: "12px",
            color: "#F57C00",
            lineHeight: "1.6",
          }}
        >
          <strong>テスト版について：</strong><br />
          このページではメールアドレスでもログイン可能です。<br />
          複数のテストアカウントを作成してフレンド機能をテストできます。
        </div>

        {/* 説明文 */}
        <p style={{ 
          fontSize: "12px", 
          color: "#999", 
          margin: "16px 0 0 0",
          lineHeight: "1.6"
        }}>
          続けることで、利用規約とプライバシーポリシーに同意したものとみなされます
        </p>
      </div>
    </div>
  );
}

export default Login_test;