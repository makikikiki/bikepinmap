import React, { useState, useEffect } from "react";
import { db } from "./firebase";
import { collection, query, where, getDocs, doc, getDoc } from "firebase/firestore";
import QRCodeDisplay from "./QRCodeDisplay";
import QRCodeScanner from "./QRCodeScanner";
import FriendRequestSend from "./FriendRequestSend";
import FriendSearch from "./FriendSearch";
import FriendProfile from "./FriendProfile";

function FriendList({ onClose, currentUser, isDark = false }) {
  const [friends, setFriends] = useState([]);
  const [filteredFriends, setFilteredFriends] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showQRCode, setShowQRCode] = useState(false);
  const [showQRScanner, setShowQRScanner] = useState(false);
  const [showFriendSearch, setShowFriendSearch] = useState(false);
  const [scannedUserId, setScannedUserId] = useState(null);
  const [selectedFriend, setSelectedFriend] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    loadFriends();
  }, [currentUser]);

  useEffect(() => {
    // 検索フィルター
    if (searchQuery.trim() === "") {
      setFilteredFriends(friends);
    } else {
      const filtered = friends.filter((friend) =>
        friend.friendName?.toLowerCase().includes(searchQuery.toLowerCase())
      );
      setFilteredFriends(filtered);
    }
  }, [searchQuery, friends]);

  const loadFriends = async () => {
    if (!currentUser) return;

    try {
      const q = query(
        collection(db, "friends"),
        where("userId", "==", currentUser.uid)
      );
      const querySnapshot = await getDocs(q);
      
      // フレンドの詳細情報を取得
      const friendListPromises = querySnapshot.docs.map(async (docSnapshot) => {
        const friendData = docSnapshot.data();
        
        // フレンドのユーザー情報を取得
        const friendUserDoc = await getDoc(doc(db, "users", friendData.friendId));
        const friendUserData = friendUserDoc.exists() ? friendUserDoc.data() : {};
        
        // フレンドのピン数を取得
        const pinsQuery = query(
          collection(db, "photoPins"),
          where("userId", "==", friendData.friendId)
        );
        const pinsSnapshot = await getDocs(pinsQuery);
        const pinCount = pinsSnapshot.size;

        return {
          id: docSnapshot.id,
          ...friendData,
          lastLoginAt: friendUserData.lastLoginAt,
          isOnline: friendUserData.isOnline || false,
          pinCount: pinCount,
        };
      });

      const friendList = await Promise.all(friendListPromises);
      setFriends(friendList);
      setFilteredFriends(friendList);
    } catch (error) {
      console.error("フレンド読み込みエラー:", error);
    } finally {
      setLoading(false);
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
              👥 フレンド ({friends.length})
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

          {/* 検索バー */}
          {friends.length > 0 && (
            <div style={{ padding: "16px 20px 0 20px" }}>
              <div
                style={{
                  position: "relative",
                  marginBottom: "16px",
                }}
              >
                <input
                  type="text"
                  placeholder="🔍 名前で検索..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "12px 16px",
                    fontSize: "14px",
                    border: `1px solid ${isDark ? "#38383a" : "#ddd"}`,
                    borderRadius: "12px",
                    backgroundColor: isDark ? "#2c2c2e" : "#f9f9f9",
                    color: isDark ? "white" : "#333",
                    outline: "none",
                    boxSizing: "border-box",
                  }}
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery("")}
                    style={{
                      position: "absolute",
                      right: "12px",
                      top: "50%",
                      transform: "translateY(-50%)",
                      background: "none",
                      border: "none",
                      cursor: "pointer",
                      fontSize: "18px",
                      color: isDark ? "#8e8e93" : "#999",
                    }}
                  >
                    ✖
                  </button>
                )}
              </div>
            </div>
          )}

          {/* フレンド追加ボタン */}
          <div style={{ padding: "0 20px 20px 20px", borderBottom: `1px solid ${isDark ? "#38383a" : "#eee"}` }}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "10px" }}>
              <button
                onClick={() => setShowFriendSearch(true)}
                style={{
                  padding: "12px 8px",
                  backgroundColor: isDark ? "#2c2c2e" : "#f9f9f9",
                  border: "none",
                  borderRadius: "10px",
                  cursor: "pointer",
                  fontSize: "12px",
                  fontWeight: "600",
                  color: isDark ? "white" : "#333",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                <span style={{ fontSize: "24px" }}>📧</span>
                <span>メールで探す</span>
              </button>

              <button
                onClick={() => setShowQRScanner(true)}
                style={{
                  padding: "12px 8px",
                  backgroundColor: isDark ? "#2c2c2e" : "#f9f9f9",
                  border: "none",
                  borderRadius: "10px",
                  cursor: "pointer",
                  fontSize: "12px",
                  fontWeight: "600",
                  color: isDark ? "white" : "#333",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                <span style={{ fontSize: "24px" }}>📱</span>
                <span>QRスキャン</span>
              </button>

              <button
                onClick={() => setShowQRCode(true)}
                style={{
                  padding: "12px 8px",
                  backgroundColor: isDark ? "#2c2c2e" : "#f9f9f9",
                  border: "none",
                  borderRadius: "10px",
                  cursor: "pointer",
                  fontSize: "12px",
                  fontWeight: "600",
                  color: isDark ? "white" : "#333",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                <span style={{ fontSize: "24px" }}>🆔</span>
                <span>自分のQR</span>
              </button>
            </div>
          </div>

          {/* フレンドリスト */}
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
            ) : filteredFriends.length === 0 ? (
              <div style={{ textAlign: "center", padding: "60px 20px" }}>
                <div style={{ fontSize: "64px", marginBottom: "20px" }}>
                  {searchQuery ? "🔍" : "👥"}
                </div>
                <p style={{ fontSize: "16px", color: isDark ? "#8e8e93" : "#666", margin: 0 }}>
                  {searchQuery ? "フレンドが見つかりませんでした" : "まだフレンドがいません"}
                </p>
                {!searchQuery && (
                  <p style={{ fontSize: "13px", color: isDark ? "#8e8e93" : "#999", marginTop: "10px" }}>
                    「メールで探す」または「QRスキャン」から<br/>フレンドを追加しましょう
                  </p>
                )}
              </div>
            ) : (
              <div>
                {filteredFriends.map((friend) => (
                  <div
                    key={friend.id}
                    onClick={() => setSelectedFriend(friend)}
                    style={{
                      padding: "12px",
                      backgroundColor: isDark ? "#2c2c2e" : "#f9f9f9",
                      borderRadius: "12px",
                      marginBottom: "10px",
                      display: "flex",
                      alignItems: "center",
                      gap: "12px",
                      cursor: "pointer",
                      transition: "background-color 0.2s",
                      minHeight: "70px",
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.backgroundColor = isDark ? "#38383a" : "#f0f0f0";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.backgroundColor = isDark ? "#2c2c2e" : "#f9f9f9";
                    }}
                  >
                    <div
                      style={{
                        position: "relative",
                        width: "56px",
                        height: "56px",
                        borderRadius: "50%",
                        backgroundColor: isDark ? "#48484a" : "#e0e0e0",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        overflow: "hidden",
                        flexShrink: 0,
                      }}
                    >
                      {friend.friendPhoto ? (
                        <img
                          src={friend.friendPhoto}
                          alt="friend"
                          style={{ width: "100%", height: "100%", objectFit: "cover" }}
                        />
                      ) : (
                        <span style={{ fontSize: "28px" }}>👤</span>
                      )}
                      {/* オンライン状態 */}
                      {friend.isOnline && (
                        <div
                          style={{
                            position: "absolute",
                            bottom: "2px",
                            right: "2px",
                            width: "14px",
                            height: "14px",
                            backgroundColor: "#4caf50",
                            border: `2px solid ${isDark ? "#1c1c1e" : "white"}`,
                            borderRadius: "50%",
                          }}
                        />
                      )}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: "15px",
                          fontWeight: "600",
                          color: isDark ? "white" : "#333",
                          marginBottom: "4px",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {friend.friendName || "名前なし"}
                      </div>
                      <div style={{ fontSize: "12px", color: isDark ? "#8e8e93" : "#999", marginBottom: "4px" }}>
                        {friend.isOnline ? (
                          <span style={{ color: "#4caf50", fontWeight: "600" }}>🟢 オンライン</span>
                        ) : (
                          getLastSeenText(friend.lastLoginAt)
                        )}
                      </div>
                      <div style={{ fontSize: "11px", color: isDark ? "#8e8e93" : "#999" }}>
                        📍 {friend.pinCount || 0}件のピン
                      </div>
                    </div>
                    <div
                      style={{
                        fontSize: "20px",
                        color: isDark ? "#8e8e93" : "#ccc",
                      }}
                    >
                      ›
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

      {/* 自分のQRコード */}
      {showQRCode && currentUser && (
        <QRCodeDisplay
          onClose={() => setShowQRCode(false)}
          currentUser={currentUser}
          isDark={isDark}
        />
      )}

      {/* QRコードスキャナー */}
      {showQRScanner && (
        <QRCodeScanner
          onClose={() => setShowQRScanner(false)}
          onScanSuccess={(uid) => {
            console.log("Scanned UID:", uid);
            setShowQRScanner(false);
            setScannedUserId(uid);
          }}
        />
      )}

      {/* フレンド申請送信画面 */}
      {scannedUserId && (
        <FriendRequestSend
          scannedUserId={scannedUserId}
          onClose={() => setScannedUserId(null)}
          currentUser={currentUser}
          isDark={isDark}
        />
      )}

      {/* メール検索 */}
      {showFriendSearch && (
        <FriendSearch
          onClose={() => setShowFriendSearch(false)}
          currentUser={currentUser}
          isDark={isDark}
        />
      )}

      {/* フレンドプロフィール */}
      {selectedFriend && (
        <FriendProfile
          friend={selectedFriend}
          currentUser={currentUser}
          onClose={() => setSelectedFriend(null)}
          onFriendDeleted={() => {
            setSelectedFriend(null);
            loadFriends(); // リロード
          }}
          isDark={isDark}
        />
      )}
    </>
  );
}

export default FriendList;