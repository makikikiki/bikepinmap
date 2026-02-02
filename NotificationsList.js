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
  orderBy,
} from "firebase/firestore";

function NotificationsList({ currentUser, onClose, isDark = false }) {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadNotifications = useCallback(async () => {
    if (!currentUser) return;

    try {
      // フレンド申請を取得
      const requestsQuery = query(
        collection(db, "friendRequests"),
        where("toUserId", "==", currentUser.uid),
        where("status", "==", "pending"),
        orderBy("createdAt", "desc")
      );
      const requestsSnapshot = await getDocs(requestsQuery);

      const requests = requestsSnapshot.docs.map((doc) => ({
        id: doc.id,
        type: "friend_request",
        isRead: false,
        ...doc.data(),
      }));

      // 承認された通知を取得（notificationsコレクション）
      const notificationsQuery = query(
        collection(db, "notifications"),
        where("userId", "==", currentUser.uid),
        orderBy("createdAt", "desc")
      );
      const notificationsSnapshot = await getDocs(notificationsQuery);

      const acceptedNotifications = notificationsSnapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));

      // 統合して日付順にソート
      const allNotifications = [...requests, ...acceptedNotifications].sort((a, b) => {
        const aTime = a.createdAt?.toMillis() || 0;
        const bTime = b.createdAt?.toMillis() || 0;
        return bTime - aTime;
      });

      setNotifications(allNotifications);
    } catch (error) {
      console.error("通知読み込みエラー:", error);
    } finally {
      setLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const acceptRequest = async (notification) => {
    try {
      // 1. 既にフレンドでないかチェック
      const existingFriendQuery = query(
        collection(db, "friends"),
        where("userId", "==", currentUser.uid),
        where("friendId", "==", notification.fromUserId)
      );
      const existingFriendSnapshot = await getDocs(existingFriendQuery);

      if (!existingFriendSnapshot.empty) {
        alert("既にフレンドです");
        await deleteDoc(doc(db, "friendRequests", notification.id));
        loadNotifications();
        return;
      }

      // 2. 申請ステータスを更新
      const requestRef = doc(db, "friendRequests", notification.id);
      await updateDoc(requestRef, {
        status: "accepted",
        updatedAt: serverTimestamp(),
      });

      // 3. 双方のfriendsコレクションに追加
      await setDoc(doc(db, "friends", `${currentUser.uid}_${notification.fromUserId}`), {
        userId: currentUser.uid,
        friendId: notification.fromUserId,
        friendName: notification.fromUserName,
        friendPhoto: notification.fromUserPhoto || "",
        createdAt: serverTimestamp(),
      });

      const currentUserDoc = await getDoc(doc(db, "users", currentUser.uid));
      const currentUserData = currentUserDoc.data();

      await setDoc(doc(db, "friends", `${notification.fromUserId}_${currentUser.uid}`), {
        userId: notification.fromUserId,
        friendId: currentUser.uid,
        friendName: currentUserData?.displayName || currentUserData?.nickname || "名前なし",
        friendPhoto: currentUserData?.photoURL || "",
        createdAt: serverTimestamp(),
      });

      // 4. 双方のfriendCountを+1
      await updateDoc(doc(db, "users", currentUser.uid), {
        friendCount: increment(1),
      });

      await updateDoc(doc(db, "users", notification.fromUserId), {
        friendCount: increment(1),
      });

      // 5. 相手に承認通知を送信
      await setDoc(doc(collection(db, "notifications")), {
        userId: notification.fromUserId,
        type: "friend_accepted",
        fromUserId: currentUser.uid,
        fromUserName: currentUserData?.displayName || currentUserData?.nickname || "名前なし",
        fromUserPhoto: currentUserData?.photoURL || "",
        isRead: false,
        createdAt: serverTimestamp(),
      });

      alert("フレンド申請を承認しました");
      loadNotifications();
    } catch (error) {
      console.error("❌ 承認エラー:", error);
      alert("承認に失敗しました");
    }
  };

  const rejectRequest = async (notificationId) => {
    try {
      await deleteDoc(doc(db, "friendRequests", notificationId));
      loadNotifications();
    } catch (error) {
      console.error("❌ 拒否エラー:", error);
      alert("拒否に失敗しました");
    }
  };

  const markAsRead = async (notificationId) => {
    try {
      await updateDoc(doc(db, "notifications", notificationId), {
        isRead: true,
      });
      loadNotifications();
    } catch (error) {
      console.error("❌ 既読エラー:", error);
    }
  };

  const getTimeText = (createdAt) => {
    if (!createdAt) return "";

    const now = new Date();
    const notificationTime = createdAt.toDate();
    const diffMs = now - notificationTime;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return "たった今";
    if (diffMins < 60) return `${diffMins}分前`;
    if (diffHours < 24) return `${diffHours}時間前`;
    if (diffDays < 7) return `${diffDays}日前`;
    return notificationTime.toLocaleDateString("ja-JP");
  };

  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        width: "100vw",
        height: "100vh",
        backgroundColor: "rgba(0, 0, 0, 0.6)",
        zIndex: 2000,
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
            padding: "20px",
            borderBottom: `1px solid ${isDark ? "#38383a" : "#eee"}`,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <h2 style={{ margin: 0, fontSize: "18px", fontWeight: "700", color: isDark ? "white" : "#333" }}>
            🔔 通知
          </h2>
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

        {/* 通知一覧 */}
        <div style={{ padding: "20px" }}>
          {loading ? (
            <div style={{ textAlign: "center", padding: "40px 0" }}>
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
          ) : notifications.length === 0 ? (
            <div style={{ textAlign: "center", padding: "60px 20px" }}>
              <div style={{ fontSize: "64px", marginBottom: "20px" }}>🔔</div>
              <p style={{ fontSize: "16px", color: isDark ? "#8e8e93" : "#666", margin: 0 }}>
                通知はありません
              </p>
            </div>
          ) : (
            <div>
              {notifications.map((notification) => (
                <div
                  key={notification.id}
                  style={{
                    padding: "16px",
                    backgroundColor: isDark ? "#2c2c2e" : "#f9f9f9",
                    borderRadius: "12px",
                    marginBottom: "12px",
                    position: "relative",
                  }}
                >
                  {/* 未読バッジ */}
                  {!notification.isRead && notification.type !== "friend_request" && (
                    <div
                      style={{
                        position: "absolute",
                        top: "12px",
                        left: "12px",
                        width: "10px",
                        height: "10px",
                        backgroundColor: "#667eea",
                        borderRadius: "50%",
                      }}
                    />
                  )}

                  <div style={{ display: "flex", gap: "12px", marginLeft: notification.isRead ? "0" : "18px" }}>
                    <div
                      style={{
                        width: "48px",
                        height: "48px",
                        borderRadius: "50%",
                        backgroundColor: isDark ? "#48484a" : "#e0e0e0",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        overflow: "hidden",
                        flexShrink: 0,
                      }}
                    >
                      {notification.fromUserPhoto ? (
                        <img
                          src={notification.fromUserPhoto}
                          alt="user"
                          style={{ width: "100%", height: "100%", objectFit: "cover" }}
                        />
                      ) : (
                        <span style={{ fontSize: "24px" }}>👤</span>
                      )}
                    </div>

                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: "14px", color: isDark ? "white" : "#333", marginBottom: "4px" }}>
                        {notification.type === "friend_request" ? (
                          <>
                            <span style={{ fontWeight: "700" }}>{notification.fromUserName}</span>
                            <span> さんからフレンド申請が届きました</span>
                          </>
                        ) : (
                          <>
                            <span style={{ fontWeight: "700" }}>{notification.fromUserName}</span>
                            <span> さんがあなたのフレンド申請を承認しました</span>
                          </>
                        )}
                      </div>
                      <div style={{ fontSize: "12px", color: isDark ? "#8e8e93" : "#999", marginBottom: "8px" }}>
                        {getTimeText(notification.createdAt)}
                      </div>

                      {notification.type === "friend_request" ? (
                        <div style={{ display: "flex", gap: "8px" }}>
                          <button
                            onClick={() => acceptRequest(notification)}
                            style={{
                              flex: 1,
                              padding: "8px",
                              backgroundColor: "#667eea",
                              color: "white",
                              border: "none",
                              borderRadius: "8px",
                              fontSize: "13px",
                              fontWeight: "600",
                              cursor: "pointer",
                            }}
                          >
                            承認
                          </button>
                          <button
                            onClick={() => rejectRequest(notification.id)}
                            style={{
                              flex: 1,
                              padding: "8px",
                              backgroundColor: isDark ? "#38383a" : "#f0f0f0",
                              color: isDark ? "#8e8e93" : "#666",
                              border: "none",
                              borderRadius: "8px",
                              fontSize: "13px",
                              fontWeight: "600",
                              cursor: "pointer",
                            }}
                          >
                            拒否
                          </button>
                        </div>
                      ) : (
                        !notification.isRead && (
                          <button
                            onClick={() => markAsRead(notification.id)}
                            style={{
                              padding: "6px 12px",
                              backgroundColor: isDark ? "#38383a" : "#f0f0f0",
                              color: isDark ? "#8e8e93" : "#666",
                              border: "none",
                              borderRadius: "6px",
                              fontSize: "12px",
                              fontWeight: "600",
                              cursor: "pointer",
                            }}
                          >
                            既読にする
                          </button>
                        )
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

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
  );
}

export default NotificationsList;