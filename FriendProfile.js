import React, { useState, useEffect } from "react";
import { db } from "./firebase";
import { collection, query, where, getDocs, deleteDoc, doc, updateDoc, increment, getDoc } from "firebase/firestore";
import FriendMapView from "./FriendMapView";

function FriendProfile({ friend, currentUser, onClose, onFriendDeleted, isDark = false }) {
  const [friendData, setFriendData] = useState(null);
  const [stats, setStats] = useState({ pins: 0, locations: 0, friends: 0 });
  const [loading, setLoading] = useState(true);
  const [showMap, setShowMap] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    loadFriendData();
  }, [friend]);

  const loadFriendData = async () => {
    try {
      // フレンドのユーザー情報を取得
      const userDoc = await getDoc(doc(db, "users", friend.friendId));
      const userData = userDoc.exists() ? userDoc.data() : {};

      setFriendData({
        ...friend,
        ...userData,
      });

      // ピン数を取得
      const pinsQuery = query(
        collection(db, "photoPins"),
        where("userId", "==", friend.friendId)
      );
      const pinsSnapshot = await getDocs(pinsQuery);
      const pinCount = pinsSnapshot.size;

      // ユニークな場所の数を取得
      const locations = new Set(pinsSnapshot.docs.map((doc) => doc.data().address)).size;

      // フレンド数を取得
      const friendsQuery = query(
        collection(db, "friends"),
        where("userId", "==", friend.friendId)
      );
      const friendsSnapshot = await getDocs(friendsQuery);
      const friendCount = friendsSnapshot.size;

      setStats({
        pins: pinCount,
        locations: locations,
        friends: friendCount,
      });
    } catch (error) {
      console.error("フレンドデータ取得エラー:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteFriend = async () => {
    if (!window.confirm(`${friend.friendName} をフレンドから削除しますか？`)) {
      return;
    }

    setDeleting(true);

    try {
      // 1. 自分→相手のフレンド関係を削除
      await deleteDoc(doc(db, "friends", friend.id));

      // 2. 相手→自分のフレンド関係を削除
      const reverseFriendQuery = query(
        collection(db, "friends"),
        where("userId", "==", friend.friendId),
        where("friendId", "==", currentUser.uid)
      );
      const reverseFriendSnapshot = await getDocs(reverseFriendQuery);
      reverseFriendSnapshot.docs.forEach(async (docSnapshot) => {
        await deleteDoc(doc(db, "friends", docSnapshot.id));
      });

      // 3. 双方のfriendCountを-1
      await updateDoc(doc(db, "users", currentUser.uid), {
        friendCount: increment(-1),
      });

      await updateDoc(doc(db, "users", friend.friendId), {
        friendCount: increment(-1),
      });

      console.log("✅ フレンドを削除しました");
      alert("フレンドを削除しました");
      
      if (onFriendDeleted) {
        onFriendDeleted();
      }
    } catch (error) {
      console.error("❌ フレンド削除エラー:", error);
      alert("フレンドの削除に失敗しました");
      setDeleting(false);
    }
  };

  const getLastSeenText = (lastLoginAt) => {
    if (!lastLoginAt) return "未設定";
    
    const now = new Date();
    const lastSeen = lastLoginAt.toDate();
    const diffMs = now - lastSeen;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return "たった今";
    if (diffMins < 60) return `${diffMins}分前`;
    if (diffHours < 24) return `${diffHours}時間前`;
    if (diffDays < 7) return `${diffDays}日前`;
    return lastSeen.toLocaleDateString("ja-JP");
  };

  return (
    <>
      <div
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          width: "100vw",
          height: "100vh",
          backgroundColor: "rgba(0, 0, 0, 0.7)",
          zIndex: 3000,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          animation: "fadeIn 0.3s ease",
        }}
        onClick={onClose}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          style={{
            backgroundColor: isDark ? "#1c1c1e" : "white",
            borderRadius: "20px",
            width: "90%",
            maxWidth: "400px",
            maxHeight: "85vh",
            overflowY: "auto",
            boxShadow: "0 10px 40px rgba(0,0,0,0.3)",
            animation: "slideUp 0.3s ease",
          }}
        >
          {/* ヘッダー */}
          <div
            style={{
              padding: "16px 20px",
              borderBottom: `1px solid ${isDark ? "#38383a" : "#eee"}`,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <button
              onClick={onClose}
              style={{
                background: "transparent",
                border: "none",
                fontSize: "20px",
                cursor: "pointer",
                color: isDark ? "#8e8e93" : "#666",
                padding: "4px",
              }}
            >
              ← 戻る
            </button>
            <button
              onClick={onClose}
              style={{
                background: "transparent",
                border: "none",
                fontSize: "24px",
                cursor: "pointer",
                color: isDark ? "#8e8e93" : "#666",
              }}
            >
              ✖
            </button>
          </div>

          {loading ? (
            <div style={{ textAlign: "center", padding: "60px 20px" }}>
              <div
                style={{
                  width: "40px",
                  height: "40px",
                  border: "4px solid #f3f3f3",
                  borderTop: "4px solid #667eea",
                  borderRadius: "50%",
                  animation: "spin 1s linear infinite",
                  margin: "0 auto",
                }}
              />
            </div>
          ) : (
            <>
              {/* プロフィールヘッダー */}
              <div style={{ padding: "30px 20px", textAlign: "center" }}>
                <div
                  style={{
                    position: "relative",
                    width: "100px",
                    height: "100px",
                    borderRadius: "50%",
                    backgroundColor: isDark ? "#48484a" : "#e0e0e0",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    overflow: "hidden",
                    margin: "0 auto 16px auto",
                  }}
                >
                  {friend.friendPhoto ? (
                    <img
                      src={friend.friendPhoto}
                      alt="profile"
                      style={{ width: "100%", height: "100%", objectFit: "cover" }}
                    />
                  ) : (
                    <span style={{ fontSize: "48px" }}>👤</span>
                  )}
                  {/* オンライン状態 */}
                  {friendData?.isOnline && (
                    <div
                      style={{
                        position: "absolute",
                        bottom: "4px",
                        right: "4px",
                        width: "20px",
                        height: "20px",
                        backgroundColor: "#4caf50",
                        border: `3px solid ${isDark ? "#1c1c1e" : "white"}`,
                        borderRadius: "50%",
                      }}
                    />
                  )}
                </div>

                <h2 style={{ margin: "0 0 8px 0", fontSize: "22px", fontWeight: "700", color: isDark ? "white" : "#333" }}>
                  {friend.friendName || "名前なし"}
                </h2>

                {friendData?.email && (
                  <p style={{ margin: "0 0 12px 0", fontSize: "13px", color: isDark ? "#8e8e93" : "#999" }}>
                    {friendData.email}
                  </p>
                )}

                <div
                  style={{
                    display: "inline-block",
                    padding: "6px 12px",
                    backgroundColor: friendData?.isOnline ? "rgba(76, 175, 80, 0.1)" : isDark ? "#2c2c2e" : "#f9f9f9",
                    borderRadius: "20px",
                    fontSize: "13px",
                    fontWeight: "600",
                    color: friendData?.isOnline ? "#4caf50" : isDark ? "#8e8e93" : "#999",
                  }}
                >
                  {friendData?.isOnline ? "🟢 オンライン" : getLastSeenText(friendData?.lastLoginAt)}
                </div>
              </div>

              {/* 統計情報 */}
              <div
                style={{
                  padding: "20px",
                  margin: "0 20px 20px 20px",
                  backgroundColor: isDark ? "#2c2c2e" : "#f9f9f9",
                  borderRadius: "12px",
                }}
              >
                <h3 style={{ margin: "0 0 16px 0", fontSize: "15px", fontWeight: "700", color: isDark ? "white" : "#333" }}>
                  📊 統計情報
                </h3>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "16px", textAlign: "center" }}>
                  <div>
                    <div style={{ fontSize: "24px", fontWeight: "700", color: isDark ? "white" : "#333", marginBottom: "4px" }}>
                      {stats.pins}
                    </div>
                    <div style={{ fontSize: "12px", color: isDark ? "#8e8e93" : "#999" }}>投稿</div>
                  </div>
                  <div>
                    <div style={{ fontSize: "24px", fontWeight: "700", color: isDark ? "white" : "#333", marginBottom: "4px" }}>
                      {stats.locations}
                    </div>
                    <div style={{ fontSize: "12px", color: isDark ? "#8e8e93" : "#999" }}>訪問地</div>
                  </div>
                  <div>
                    <div style={{ fontSize: "24px", fontWeight: "700", color: isDark ? "white" : "#333", marginBottom: "4px" }}>
                      {stats.friends}
                    </div>
                    <div style={{ fontSize: "12px", color: isDark ? "#8e8e93" : "#999" }}>フレンド</div>
                  </div>
                </div>
              </div>

              {/* アクションボタン */}
              <div style={{ padding: "0 20px 20px 20px" }}>
                <button
                  onClick={() => setShowMap(true)}
                  style={{
                    width: "100%",
                    padding: "14px",
                    backgroundColor: "#667eea",
                    color: "white",
                    border: "none",
                    borderRadius: "12px",
                    fontSize: "15px",
                    fontWeight: "600",
                    cursor: "pointer",
                    marginBottom: "12px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "8px",
                  }}
                >
                  <span>🗺️</span>
                  <span>{friend.friendName}のピンを見る</span>
                </button>

                <button
                  onClick={handleDeleteFriend}
                  disabled={deleting}
                  style={{
                    width: "100%",
                    padding: "14px",
                    backgroundColor: deleting ? "#ccc" : "#f44336",
                    color: "white",
                    border: "none",
                    borderRadius: "12px",
                    fontSize: "15px",
                    fontWeight: "600",
                    cursor: deleting ? "not-allowed" : "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "8px",
                  }}
                >
                  <span>🚫</span>
                  <span>{deleting ? "削除中..." : "フレンド削除"}</span>
                </button>
              </div>
            </>
          )}

          <style>{`
            @keyframes fadeIn {
              from { opacity: 0; }
              to { opacity: 1; }
            }

            @keyframes slideUp {
              from {
                opacity: 0;
                transform: translateY(30px);
              }
              to {
                opacity: 1;
                transform: translateY(0);
              }
            }

            @keyframes spin {
              0% { transform: rotate(0deg); }
              100% { transform: rotate(360deg); }
            }
          `}</style>
        </div>
      </div>

      {/* フレンドの地図ビュー */}
      {showMap && (
        <FriendMapView
          friend={friend}
          onClose={() => setShowMap(false)}
          isDark={isDark}
        />
      )}
    </>
  );
}

export default FriendProfile;