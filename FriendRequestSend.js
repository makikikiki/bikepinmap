import React, { useState, useEffect, useCallback } from "react";
import { db } from "./firebase";
import { collection, addDoc, serverTimestamp, query, where, getDocs } from "firebase/firestore";

function FriendRequestSend({ currentUser, scannedUser, onClose }) {
  const [isLoading, setIsLoading] = useState(false);
  const [status, setStatus] = useState("");
  const [message, setMessage] = useState("");

  const checkStatus = useCallback(async () => {
    if (!currentUser || !scannedUser) return;

    setStatus("checking");
    setMessage("確認中...");

    try {
      // 1. 自分自身かチェック
      if (currentUser.uid === scannedUser.uid) {
        setStatus("self");
        setMessage("自分自身にはフレンド申請を送れません");
        return;
      }

      // 2. 既にフレンドかチェック
      const friendQuery = query(
        collection(db, "friends"),
        where("userId", "==", currentUser.uid),
        where("friendId", "==", scannedUser.uid)
      );
      const friendSnapshot = await getDocs(friendQuery);

      if (!friendSnapshot.empty) {
        setStatus("already-friend");
        setMessage("既にフレンドです");
        return;
      }

      // 3. 既に申請済みかチェック（自分から相手へ）
      const requestQuery1 = query(
        collection(db, "friendRequests"),
        where("fromUserId", "==", currentUser.uid),
        where("toUserId", "==", scannedUser.uid),
        where("status", "==", "pending")
      );
      const requestSnapshot1 = await getDocs(requestQuery1);

      if (!requestSnapshot1.empty) {
        setStatus("already-requested");
        setMessage("既に申請済みです");
        return;
      }

      // 4. 相手から自分への申請があるかチェック
      const requestQuery2 = query(
        collection(db, "friendRequests"),
        where("fromUserId", "==", scannedUser.uid),
        where("toUserId", "==", currentUser.uid),
        where("status", "==", "pending")
      );
      const requestSnapshot2 = await getDocs(requestQuery2);

      if (!requestSnapshot2.empty) {
        setStatus("can-send");
        setMessage("相手からの申請があります。承認することをおすすめします。");
        return;
      }

      // 5. 問題なし
      setStatus("can-send");
      setMessage("");
    } catch (error) {
      console.error("❌ ステータスチェックエラー:", error);
      setStatus("error");
      setMessage("エラーが発生しました");
    }
  }, [currentUser, scannedUser]);

  useEffect(() => {
    checkStatus();
  }, [checkStatus]);

  const sendFriendRequest = async () => {
    if (status !== "can-send") return;
    if (isLoading) return;

    setIsLoading(true);

    try {
      // 念のため再チェック
      const friendQuery = query(
        collection(db, "friends"),
        where("userId", "==", currentUser.uid),
        where("friendId", "==", scannedUser.uid)
      );
      const friendSnapshot = await getDocs(friendQuery);

      if (!friendSnapshot.empty) {
        alert("既にフレンドです");
        onClose();
        return;
      }

      const requestQuery = query(
        collection(db, "friendRequests"),
        where("fromUserId", "==", currentUser.uid),
        where("toUserId", "==", scannedUser.uid),
        where("status", "==", "pending")
      );
      const requestSnapshot = await getDocs(requestQuery);

      if (!requestSnapshot.empty) {
        alert("既に申請済みです");
        onClose();
        return;
      }

      // 申請を送信
      await addDoc(collection(db, "friendRequests"), {
        fromUserId: currentUser.uid,
        fromUserName: currentUser.displayName || currentUser.email,
        fromUserPhoto: currentUser.photoURL || "",
        toUserId: scannedUser.uid,
        status: "pending",
        createdAt: serverTimestamp(),
      });

      console.log("✅ フレンド申請を送信しました");
      alert("フレンド申請を送信しました");
      onClose();
    } catch (error) {
      console.error("❌ フレンド申請の送信エラー:", error);
      alert("フレンド申請の送信に失敗しました");
      setIsLoading(false);
    }
  };

  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: "rgba(0,0,0,0.5)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 10000,
        padding: "20px",
      }}
      onClick={onClose}
    >
      <div
        style={{
          backgroundColor: "white",
          borderRadius: "16px",
          padding: "24px",
          maxWidth: "400px",
          width: "100%",
          boxShadow: "0 10px 40px rgba(0,0,0,0.2)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ textAlign: "center" }}>
          <img
            src={scannedUser?.photoURL || "https://via.placeholder.com/100"}
            alt={scannedUser?.displayName}
            style={{
              width: "80px",
              height: "80px",
              borderRadius: "50%",
              marginBottom: "16px",
              objectFit: "cover",
            }}
          />
          <h2 style={{ margin: "0 0 8px 0", fontSize: "20px", fontWeight: "700" }}>
            {scannedUser?.displayName || scannedUser?.email || "名前なし"}
          </h2>
          <p style={{ margin: "0 0 24px 0", fontSize: "14px", color: "#666" }}>
            {scannedUser?.email}
          </p>

          {status === "checking" && (
            <p style={{ color: "#999", marginBottom: "16px" }}>{message}</p>
          )}

          {status === "self" && (
            <p style={{ color: "#f44336", marginBottom: "16px" }}>{message}</p>
          )}

          {status === "already-friend" && (
            <p style={{ color: "#4caf50", marginBottom: "16px" }}>{message}</p>
          )}

          {status === "already-requested" && (
            <p style={{ color: "#ff9800", marginBottom: "16px" }}>{message}</p>
          )}

          {status === "can-send" && message && (
            <p style={{ color: "#2196f3", marginBottom: "16px" }}>{message}</p>
          )}

          {status === "error" && (
            <p style={{ color: "#f44336", marginBottom: "16px" }}>{message}</p>
          )}

          <div style={{ display: "flex", gap: "8px" }}>
            <button
              onClick={onClose}
              style={{
                flex: 1,
                padding: "12px",
                backgroundColor: "#f0f0f0",
                color: "#666",
                border: "none",
                borderRadius: "8px",
                fontSize: "15px",
                fontWeight: "600",
                cursor: "pointer",
              }}
            >
              閉じる
            </button>
            {status === "can-send" && (
              <button
                onClick={sendFriendRequest}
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
                }}
              >
                {isLoading ? "送信中..." : "フレンド申請を送る"}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default FriendRequestSend;