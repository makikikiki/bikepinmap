import React, { useState, useEffect, useCallback } from "react";
import { db } from "./firebase";
import {
  collection,
  query,
  where,
  getDocs,
  doc,
  updateDoc,
  deleteDoc,
  setDoc,
  serverTimestamp,
  getDoc,
  increment,
} from "firebase/firestore";

function FriendRequests({ currentUser, onClose }) {
  const [requests, setRequests] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadFriendRequests = useCallback(async () => {
    if (!currentUser) return;

    try {
      const q = query(
        collection(db, "friendRequests"),
        where("toUserId", "==", currentUser.uid),
        where("status", "==", "pending")
      );
      const querySnapshot = await getDocs(q);
      const requestsData = querySnapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
      setRequests(requestsData);
    } catch (error) {
      console.error("フレンド申請の取得エラー:", error);
    } finally {
      setIsLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    loadFriendRequests();
  }, [loadFriendRequests]);

  const acceptRequest = async (request) => {
    try {
      console.log("🔄 フレンド申請を承認中...", request.id);

      // 1. 既にフレンドでないかチェック（重要！）
      const existingFriendQuery = query(
        collection(db, "friends"),
        where("userId", "==", currentUser.uid),
        where("friendId", "==", request.fromUserId)
      );
      const existingFriendSnapshot = await getDocs(existingFriendQuery);

      if (!existingFriendSnapshot.empty) {
        console.log("⚠️ 既にフレンドです");
        alert("既にフレンドです");
        // 申請を削除
        await deleteDoc(doc(db, "friendRequests", request.id));
        setRequests((prev) => prev.filter((r) => r.id !== request.id));
        return;
      }

      // 2. 申請ステータスを更新
      const requestRef = doc(db, "friendRequests", request.id);
      await updateDoc(requestRef, {
        status: "accepted",
        updatedAt: serverTimestamp(),
      });

      // 3. 双方のfriendsコレクションに追加
      // 自分 → 相手
      await setDoc(doc(db, "friends", `${currentUser.uid}_${request.fromUserId}`), {
        userId: currentUser.uid,
        friendId: request.fromUserId,
        friendName: request.fromUserName,
        friendPhoto: request.fromUserPhoto || "",
        createdAt: serverTimestamp(),
      });

      // 相手 → 自分
      const currentUserDoc = await getDoc(doc(db, "users", currentUser.uid));
      const currentUserData = currentUserDoc.data();

      await setDoc(doc(db, "friends", `${request.fromUserId}_${currentUser.uid}`), {
        userId: request.fromUserId,
        friendId: currentUser.uid,
        friendName: currentUserData?.displayName || currentUserData?.nickname || "名前なし",
        friendPhoto: currentUserData?.photoURL || "",
        createdAt: serverTimestamp(),
      });

      // 4. 双方のfriendCountを+1
      const currentUserRef = doc(db, "users", currentUser.uid);
      await updateDoc(currentUserRef, {
        friendCount: increment(1),
      });

      const fromUserRef = doc(db, "users", request.fromUserId);
      await updateDoc(fromUserRef, {
        friendCount: increment(1),
      });

      console.log("✅ フレンド申請を承認しました");
      alert("フレンド申請を承認しました");

      // UIから削除
      setRequests((prev) => prev.filter((r) => r.id !== request.id));
    } catch (error) {
      console.error("❌ フレンド申請の承認エラー:", error);
      alert("フレンド申請の承認に失敗しました");
    }
  };

  const rejectRequest = async (requestId) => {
    try {
      console.log("🔄 フレンド申請を拒否中...", requestId);

      // 申請を削除
      await deleteDoc(doc(db, "friendRequests", requestId));

      console.log("✅ フレンド申請を拒否しました");

      // UIから削除
      setRequests((prev) => prev.filter((r) => r.id !== requestId));
    } catch (error) {
      console.error("❌ フレンド申請の拒否エラー:", error);
      alert("フレンド申請の拒否に失敗しました");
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
          maxWidth: "500px",
          width: "100%",
          maxHeight: "80vh",
          overflowY: "auto",
          boxShadow: "0 10px 40px rgba(0,0,0,0.2)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
          <h2 style={{ margin: 0, fontSize: "20px", fontWeight: "700" }}>フレンド申請</h2>
          <button
            onClick={onClose}
            style={{
              background: "none",
              border: "none",
              fontSize: "24px",
              cursor: "pointer",
              padding: "4px",
              color: "#999",
            }}
          >
            ×
          </button>
        </div>

        {isLoading ? (
          <div style={{ textAlign: "center", padding: "40px 0", color: "#999" }}>
            読み込み中...
          </div>
        ) : requests.length === 0 ? (
          <div style={{ textAlign: "center", padding: "40px 0", color: "#999" }}>
            新しいフレンド申請はありません
          </div>
        ) : (
          <div>
            {requests.map((request) => (
              <div
                key={request.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  padding: "16px",
                  backgroundColor: "#f9f9f9",
                  borderRadius: "12px",
                  marginBottom: "12px",
                }}
              >
                <img
                  src={request.fromUserPhoto || "https://via.placeholder.com/50"}
                  alt={request.fromUserName}
                  style={{
                    width: "50px",
                    height: "50px",
                    borderRadius: "50%",
                    marginRight: "16px",
                    objectFit: "cover",
                  }}
                />
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: "600", fontSize: "16px", marginBottom: "4px" }}>
                    {request.fromUserName || "名前なし"}
                  </div>
                  <div style={{ fontSize: "12px", color: "#999" }}>
                    {request.createdAt && new Date(request.createdAt.toDate()).toLocaleDateString("ja-JP")}
                  </div>
                </div>
                <div style={{ display: "flex", gap: "8px" }}>
                  <button
                    onClick={() => acceptRequest(request)}
                    style={{
                      padding: "8px 16px",
                      backgroundColor: "#667eea",
                      color: "white",
                      border: "none",
                      borderRadius: "8px",
                      fontSize: "14px",
                      fontWeight: "600",
                      cursor: "pointer",
                    }}
                  >
                    承認
                  </button>
                  <button
                    onClick={() => rejectRequest(request.id)}
                    style={{
                      padding: "8px 16px",
                      backgroundColor: "#f0f0f0",
                      color: "#666",
                      border: "none",
                      borderRadius: "8px",
                      fontSize: "14px",
                      fontWeight: "600",
                      cursor: "pointer",
                    }}
                  >
                    拒否
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default FriendRequests;