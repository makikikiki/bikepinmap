import React, { useState } from "react";
import { db } from "./firebase";
import { collection, query, where, getDocs, addDoc, serverTimestamp } from "firebase/firestore";

function FriendSearch({ currentUser, onClose }) {
  const [email, setEmail] = useState("");
  const [searchedUser, setSearchedUser] = useState(null);
  const [isSearching, setIsSearching] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [status, setStatus] = useState("");
  const [message, setMessage] = useState("");

  const searchUser = async (e) => {
    e.preventDefault();
    if (!email || isSearching) return;

    setIsSearching(true);
    setSearchedUser(null);
    setStatus("");
    setMessage("");

    try {
      // ユーザーを検索
      const q = query(collection(db, "users"), where("email", "==", email.trim()));
      const querySnapshot = await getDocs(q);

      if (querySnapshot.empty) {
        setStatus("not-found");
        setMessage("ユーザーが見つかりませんでした");
        return;
      }

      const userData = querySnapshot.docs[0].data();
      setSearchedUser({ uid: querySnapshot.docs[0].id, ...userData });

      // チェック開始
      await checkStatus(querySnapshot.docs[0].id);
    } catch (error) {
      console.error("❌ ユーザー検索エラー:", error);
      setStatus("error");
      setMessage("検索に失敗しました");
    } finally {
      setIsSearching(false);
    }
  };

  const checkStatus = async (targetUserId) => {
    try {
      // 1. 自分自身かチェック
      if (currentUser.uid === targetUserId) {
        setStatus("self");
        setMessage("自分自身にはフレンド申請を送れません");
        return;
      }

      // 2. 既にフレンドかチェック
      const friendQuery = query(
        collection(db, "friends"),
        where("userId", "==", currentUser.uid),
        where("friendId", "==", targetUserId)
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
        where("toUserId", "==", targetUserId),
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
        where("fromUserId", "==", targetUserId),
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
  };

  const sendFriendRequest = async () => {
    if (status !== "can-send" || !searchedUser) return;
    if (isSending) return;

    setIsSending(true);

    try {
      // 念のため再チェック
      const friendQuery = query(
        collection(db, "friends"),
        where("userId", "==", currentUser.uid),
        where("friendId", "==", searchedUser.uid)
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
        where("toUserId", "==", searchedUser.uid),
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
        toUserId: searchedUser.uid,
        status: "pending",
        createdAt: serverTimestamp(),
      });

      console.log("✅ フレンド申請を送信しました");
      alert("フレンド申請を送信しました");
      onClose();
    } catch (error) {
      console.error("❌ フレンド申請の送信エラー:", error);
      alert("フレンド申請の送信に失敗しました");
      setIsSending(false);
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
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
          <h2 style={{ margin: 0, fontSize: "20px", fontWeight: "700" }}>メールで検索</h2>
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

        <form onSubmit={searchUser} style={{ marginBottom: "20px" }}>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="example@gmail.com"
            required
            style={{
              width: "100%",
              padding: "12px",
              fontSize: "14px",
              border: "1px solid #ddd",
              borderRadius: "8px",
              marginBottom: "12px",
              boxSizing: "border-box",
            }}
          />
          <button
            type="submit"
            disabled={isSearching}
            style={{
              width: "100%",
              padding: "12px",
              backgroundColor: isSearching ? "#ccc" : "#667eea",
              color: "white",
              border: "none",
              borderRadius: "8px",
              fontSize: "15px",
              fontWeight: "600",
              cursor: isSearching ? "not-allowed" : "pointer",
            }}
          >
            {isSearching ? "検索中..." : "検索"}
          </button>
        </form>

        {status === "not-found" && (
          <p style={{ textAlign: "center", color: "#f44336" }}>{message}</p>
        )}

        {status === "error" && (
          <p style={{ textAlign: "center", color: "#f44336" }}>{message}</p>
        )}

        {searchedUser && (
          <div style={{ textAlign: "center" }}>
            <img
              src={searchedUser.photoURL || "https://via.placeholder.com/80"}
              alt={searchedUser.displayName}
              style={{
                width: "80px",
                height: "80px",
                borderRadius: "50%",
                marginBottom: "12px",
                objectFit: "cover",
              }}
            />
            <h3 style={{ margin: "0 0 4px 0", fontSize: "18px", fontWeight: "600" }}>
              {searchedUser.displayName || searchedUser.email}
            </h3>
            <p style={{ margin: "0 0 16px 0", fontSize: "13px", color: "#999" }}>{searchedUser.email}</p>

            {status === "self" && <p style={{ color: "#f44336", marginBottom: "16px" }}>{message}</p>}
            {status === "already-friend" && <p style={{ color: "#4caf50", marginBottom: "16px" }}>{message}</p>}
            {status === "already-requested" && <p style={{ color: "#ff9800", marginBottom: "16px" }}>{message}</p>}
            {status === "can-send" && message && <p style={{ color: "#2196f3", marginBottom: "16px" }}>{message}</p>}

            {status === "can-send" && (
              <button
                onClick={sendFriendRequest}
                disabled={isSending}
                style={{
                  width: "100%",
                  padding: "12px",
                  backgroundColor: isSending ? "#ccc" : "#667eea",
                  color: "white",
                  border: "none",
                  borderRadius: "8px",
                  fontSize: "15px",
                  fontWeight: "600",
                  cursor: isSending ? "not-allowed" : "pointer",
                }}
              >
                {isSending ? "送信中..." : "フレンド申請を送る"}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default FriendSearch;