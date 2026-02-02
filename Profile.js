import React, { useState, useEffect } from "react";
import { auth, db, storage } from "./firebase";
import { signOut } from "firebase/auth";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import QRCodeDisplay from "./QRCodeDisplay";

function Profile({ onClose, photoPinsCount, onSettingsChange, currentUser }) {
  const [profile, setProfile] = useState({
    email: "",
    displayName: "",
    photoURL: "",
    nickname: "",
    bio: "",
    profileImage: null,
    instagram: "",
    twitter: "",
    friendCount: 0,
    isPublic: false,
  });

  const [settings, setSettings] = useState({
    mapType: "roadmap",
    darkMode: false,
    notifications: true,
  });

  const [isEditingNickname, setIsEditingNickname] = useState(false);
  const [isEditingBio, setIsEditingBio] = useState(false);
  const [isEditingInstagram, setIsEditingInstagram] = useState(false);
  const [isEditingTwitter, setIsEditingTwitter] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  
  const [showQRCode, setShowQRCode] = useState(false);

  useEffect(() => {
    const loadProfile = async () => {
      if (currentUser) {
        try {
          const userDoc = await getDoc(doc(db, "users", currentUser.uid));
          if (userDoc.exists()) {
            const userData = userDoc.data();
            setProfile({
              email: currentUser.email || "",
              displayName: userData.displayName || "",
              photoURL: userData.photoURL || "",
              nickname: userData.nickname || "",
              bio: userData.bio || "",
              profileImage: userData.profileImageUrl || userData.photoURL || null,
              instagram: userData.instagram || "",
              twitter: userData.twitter || "",
              friendCount: userData.friendCount || 0,
              isPublic: userData.isPublic || false,
            });
          }
        } catch (error) {
          console.error("プロフィール読み込みエラー:", error);
        }
      }
    };

    const savedSettings = localStorage.getItem("bikepin_settings");
    if (savedSettings) {
      setSettings(JSON.parse(savedSettings));
    }

    loadProfile();
  }, [currentUser]);

  const saveProfile = async () => {
    if (currentUser) {
      try {
        await updateDoc(doc(db, "users", currentUser.uid), {
          nickname: profile.nickname,
          bio: profile.bio,
          instagram: profile.instagram,
          twitter: profile.twitter,
          updatedAt: new Date()
        });
      } catch (error) {
        console.error("プロフィール保存エラー:", error);
      }
    }
  };

  const togglePublic = async () => {
    if (!currentUser) return;

    const newIsPublic = !profile.isPublic;
    setProfile({ ...profile, isPublic: newIsPublic });

    try {
      await updateDoc(doc(db, "users", currentUser.uid), {
        isPublic: newIsPublic,
        updatedAt: new Date(),
      });
      console.log(`公開設定を${newIsPublic ? "ON" : "OFF"}にしました`);
    } catch (error) {
      console.error("公開設定エラー:", error);
      setProfile({ ...profile, isPublic: !newIsPublic });
    }
  };

  const saveSettings = (newSettings) => {
    localStorage.setItem("bikepin_settings", JSON.stringify(newSettings));
    if (onSettingsChange) {
      onSettingsChange(newSettings);
    }
  };

  const toggleMapType = () => {
    const newMapType = settings.mapType === "roadmap" ? "hybrid" : "roadmap";
    const newSettings = { ...settings, mapType: newMapType };
    setSettings(newSettings);
    saveSettings(newSettings);
  };

  const toggleDarkMode = () => {
    const newSettings = { ...settings, darkMode: !settings.darkMode };
    setSettings(newSettings);
    saveSettings(newSettings);
    
    if (newSettings.darkMode) {
      document.body.classList.add('dark-mode');
    } else {
      document.body.classList.remove('dark-mode');
    }
  };

  const toggleNotifications = () => {
    const newSettings = { ...settings, notifications: !settings.notifications };
    setSettings(newSettings);
    saveSettings(newSettings);
  };

  const handleImageSelect = async (e) => {
    const file = e.target.files[0];
    if (!file || !currentUser) return;

    if (file.size > 5 * 1024 * 1024) {
      alert("ファイルサイズは5MB以下にしてください");
      return;
    }

    setIsUploadingImage(true);

    try {
      const storageRef = ref(storage, `profileImages/${currentUser.uid}_${Date.now()}`);
      await uploadBytes(storageRef, file);
      const downloadURL = await getDownloadURL(storageRef);

      await updateDoc(doc(db, "users", currentUser.uid), {
        profileImageUrl: downloadURL,
        updatedAt: new Date()
      });

      setProfile({ ...profile, profileImage: downloadURL });
      console.log("プロフィール画像をアップロードしました");
    } catch (error) {
      console.error("画像アップロードエラー:", error);
      alert("画像のアップロードに失敗しました");
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleLogout = async () => {
    if (window.confirm("ログアウトしますか？")) {
      try {
        await signOut(auth);
        console.log("ログアウトしました");
      } catch (error) {
        console.error("ログアウトエラー:", error);
        alert("ログアウトに失敗しました");
      }
    }
  };

  const isDark = settings.darkMode;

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
              プロフィール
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

          {/* プロフィール情報 */}
          <div style={{ padding: "20px", textAlign: "center" }}>
            {/* プロフィール画像 */}
            <label htmlFor="profile-image" style={{ cursor: "pointer", position: "relative", display: "inline-block" }}>
              <div
                style={{
                  width: "100px",
                  height: "100px",
                  borderRadius: "50%",
                  margin: "0 auto 15px",
                  backgroundColor: isDark ? "#2c2c2e" : "#f0f0f0",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  overflow: "hidden",
                  border: `3px solid ${isDark ? "#666" : "#ccc"}`,
                  boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
                  position: "relative"
                }}
              >
                {isUploadingImage ? (
                  <div style={{
                    width: "30px",
                    height: "30px",
                    border: "3px solid #f3f3f3",
                    borderTop: "3px solid #667eea",
                    borderRadius: "50%",
                    animation: "spin 1s linear infinite"
                  }}></div>
                ) : profile.profileImage ? (
                  <img
                    src={profile.profileImage}
                    alt="profile"
                    style={{ width: "100%", height: "100%", objectFit: "cover" }}
                  />
                ) : (
                  <span style={{ fontSize: "40px" }}>👤</span>
                )}
              </div>
            </label>
            <input
              id="profile-image"
              type="file"
              accept="image/*"
              onChange={handleImageSelect}
              style={{ display: "none" }}
              disabled={isUploadingImage}
            />

            {/* ニックネーム */}
            {isEditingNickname ? (
              <input
                type="text"
                value={profile.nickname}
                onChange={(e) => setProfile({ ...profile, nickname: e.target.value })}
                onBlur={() => {
                  setIsEditingNickname(false);
                  saveProfile();
                }}
                autoFocus
                style={{
                  fontSize: "20px",
                  fontWeight: "bold",
                  textAlign: "center",
                  border: `2px solid ${isDark ? "#48484a" : "#ddd"}`,
                  borderRadius: "8px",
                  padding: "8px",
                  width: "80%",
                  marginBottom: "8px",
                  backgroundColor: isDark ? "#2c2c2e" : "white",
                  color: isDark ? "white" : "#333",
                }}
              />
            ) : (
              <h3
                onClick={() => setIsEditingNickname(true)}
                style={{
                  fontSize: "20px",
                  fontWeight: "bold",
                  margin: "0 0 8px 0",
                  cursor: "pointer",
                  color: isDark ? "white" : "#333",
                }}
              >
                {profile.nickname || "ニックネーム"}
              </h3>
            )}

            {/* 自己紹介 */}
            {isEditingBio ? (
              <textarea
                value={profile.bio}
                onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
                onBlur={() => {
                  setIsEditingBio(false);
                  saveProfile();
                }}
                autoFocus
                style={{
                  fontSize: "14px",
                  textAlign: "center",
                  border: `2px solid ${isDark ? "#48484a" : "#ddd"}`,
                  borderRadius: "8px",
                  padding: "8px",
                  width: "90%",
                  height: "60px",
                  resize: "none",
                  marginBottom: "15px",
                  backgroundColor: isDark ? "#2c2c2e" : "white",
                  color: isDark ? "#8e8e93" : "#666",
                }}
              />
            ) : (
              <p
                onClick={() => setIsEditingBio(true)}
                style={{
                  fontSize: "14px",
                  color: isDark ? "#8e8e93" : "#666",
                  margin: "0 0 15px 0",
                  cursor: "pointer",
                  minHeight: "20px",
                }}
              >
                {profile.bio || "自己紹介を追加"}
              </p>
            )}

            {/* Googleアカウント情報 */}
            <div style={{
              padding: "12px",
              backgroundColor: isDark ? "#2c2c2e" : "#f5f5f5",
              borderRadius: "10px",
              marginBottom: "15px",
              textAlign: "left"
            }}>
              <div style={{ fontSize: "12px", color: isDark ? "#8e8e93" : "#999", marginBottom: "4px" }}>
                Googleアカウント
              </div>
              <div style={{ fontSize: "14px", color: isDark ? "white" : "#333", fontWeight: "500" }}>
                {profile.displayName}
              </div>
              <div style={{ fontSize: "13px", color: isDark ? "#8e8e93" : "#666", marginTop: "4px" }}>
                {profile.email}
              </div>
            </div>

            {/* 登録ピン数 */}
            <div style={{
              display: "inline-block",
              padding: "8px 20px",
              backgroundColor: isDark ? "#2c2c2e" : "#f5f5f5",
              borderRadius: "20px",
              marginBottom: "12px"
            }}>
              <span style={{ fontSize: "14px", color: isDark ? "#8e8e93" : "#666" }}>登録ピン数</span>
              <span style={{
                fontSize: "24px",
                fontWeight: "bold",
                color: "#FF8C42",
                marginLeft: "10px"
              }}>
                {photoPinsCount || 0}
              </span>
            </div>

            {/* フレンド数 */}
            <div style={{
              display: "inline-block",
              padding: "8px 20px",
              backgroundColor: isDark ? "#2c2c2e" : "#f5f5f5",
              borderRadius: "20px",
              marginBottom: "12px",
              marginLeft: "8px"
            }}>
              <span style={{ fontSize: "14px", color: isDark ? "#8e8e93" : "#666" }}>フレンド数</span>
              <span style={{
                fontSize: "24px",
                fontWeight: "bold",
                color: "#667eea",
                marginLeft: "10px"
              }}>
                {profile.friendCount || 0}
              </span>
            </div>

            {/* QRコード表示ボタン */}
            <button
              onClick={() => setShowQRCode(true)}
              style={{
                width: "100%",
                padding: "12px",
                backgroundColor: isDark ? "#2c2c2e" : "#f9f9f9",
                border: "none",
                borderRadius: "10px",
                fontSize: "15px",
                color: isDark ? "white" : "#333",
                cursor: "pointer",
                marginBottom: "20px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <span>📱 自分のQRコード</span>
              <span style={{ color: isDark ? "#8e8e93" : "#999" }}>›</span>
            </button>

            {/* 写真の公開設定 */}
            <div
              style={{
                padding: "16px",
                backgroundColor: isDark ? "#2c2c2e" : "#f0f0ff",
                borderRadius: "12px",
                border: `1px solid ${isDark ? "#48484a" : "#d0d0f0"}`,
                marginBottom: "20px",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                <span style={{ fontSize: "15px", fontWeight: "600", color: isDark ? "white" : "#333" }}>
                  🌍 写真の公開設定
                </span>
                <div
                  onClick={togglePublic}
                  style={{
                    width: "50px",
                    height: "28px",
                    backgroundColor: profile.isPublic ? "#667eea" : (isDark ? "#48484a" : "#ccc"),
                    borderRadius: "14px",
                    position: "relative",
                    cursor: "pointer",
                    transition: "background-color 0.3s",
                  }}
                >
                  <div
                    style={{
                      width: "24px",
                      height: "24px",
                      backgroundColor: "white",
                      borderRadius: "50%",
                      position: "absolute",
                      top: "2px",
                      left: profile.isPublic ? "24px" : "2px",
                      transition: "left 0.3s",
                    }}
                  />
                </div>
              </div>
              <p style={{ margin: 0, fontSize: "12px", color: isDark ? "#8e8e93" : "#666", lineHeight: "1.5" }}>
                {profile.isPublic
                  ? "ONにすると、フレンドがあなたの写真を見ることができます"
                  : "OFFの場合、フレンドでもあなたの写真は見えません"}
              </p>
            </div>
          </div>

          {/* 設定セクション */}
          <div style={{ padding: "0 20px 20px" }}>
            <h3 style={{
              fontSize: "16px",
              fontWeight: "bold",
              margin: "0 0 12px 0",
              color: isDark ? "white" : "#333",
            }}>
              ⚙️ 設定
            </h3>

            <div onClick={toggleMapType} style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              padding: "12px",
              backgroundColor: isDark ? "#2c2c2e" : "#f9f9f9",
              borderRadius: "10px",
              marginBottom: "10px",
              cursor: "pointer",
            }}>
              <span style={{ fontSize: "14px", color: isDark ? "white" : "#333" }}>🗺️ 地図表示</span>
              <span style={{
                padding: "4px 12px",
                backgroundColor: "#667eea",
                color: "white",
                borderRadius: "15px",
                fontSize: "12px",
                fontWeight: "bold"
              }}>
                {settings.mapType === "roadmap" ? "標準" : "衛星"}
              </span>
            </div>

            <div onClick={toggleDarkMode} style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              padding: "12px",
              backgroundColor: isDark ? "#2c2c2e" : "#f9f9f9",
              borderRadius: "10px",
              marginBottom: "10px",
              cursor: "pointer",
            }}>
              <span style={{ fontSize: "14px", color: isDark ? "white" : "#333" }}>🌙 ダークモード</span>
              <div style={{
                width: "48px",
                height: "28px",
                backgroundColor: settings.darkMode ? "#667eea" : "#ccc",
                borderRadius: "14px",
                position: "relative",
                transition: "background-color 0.3s"
              }}>
                <div style={{
                  width: "24px",
                  height: "24px",
                  backgroundColor: "white",
                  borderRadius: "50%",
                  position: "absolute",
                  top: "2px",
                  left: settings.darkMode ? "22px" : "2px",
                  transition: "left 0.3s",
                  boxShadow: "0 2px 4px rgba(0,0,0,0.2)"
                }}></div>
              </div>
            </div>

            <div onClick={toggleNotifications} style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              padding: "12px",
              backgroundColor: isDark ? "#2c2c2e" : "#f9f9f9",
              borderRadius: "10px",
              marginBottom: "20px",
              cursor: "pointer",
            }}>
              <span style={{ fontSize: "14px", color: isDark ? "white" : "#333" }}>🔔 通知</span>
              <div style={{
                width: "48px",
                height: "28px",
                backgroundColor: settings.notifications ? "#667eea" : "#ccc",
                borderRadius: "14px",
                position: "relative",
                transition: "background-color 0.3s"
              }}>
                <div style={{
                  width: "24px",
                  height: "24px",
                  backgroundColor: "white",
                  borderRadius: "50%",
                  position: "absolute",
                  top: "2px",
                  left: settings.notifications ? "22px" : "2px",
                  transition: "left 0.3s",
                  boxShadow: "0 2px 4px rgba(0,0,0,0.2)"
                }}></div>
              </div>
            </div>
          </div>

          {/* SNSセクション */}
          <div style={{ padding: "0 20px 20px" }}>
            <h3 style={{
              fontSize: "16px",
              fontWeight: "bold",
              margin: "0 0 12px 0",
              color: isDark ? "white" : "#333",
            }}>
              🔗 SNS
            </h3>

            {/* Instagram */}
            <div style={{ marginBottom: "10px" }}>
              {isEditingInstagram ? (
                <div style={{ display: "flex", gap: "8px" }}>
                  <input
                    type="text"
                    value={profile.instagram}
                    onChange={(e) => setProfile({ ...profile, instagram: e.target.value })}
                    placeholder="@username"
                    style={{
                      flex: 1,
                      padding: "10px",
                      border: `2px solid ${isDark ? "#48484a" : "#ddd"}`,
                      borderRadius: "8px",
                      fontSize: "14px",
                      backgroundColor: isDark ? "#2c2c2e" : "white",
                      color: isDark ? "white" : "#333",
                    }}
                  />
                  <button
                    onClick={() => {
                      setIsEditingInstagram(false);
                      saveProfile();
                    }}
                    style={{
                      padding: "10px 15px",
                      backgroundColor: "#667eea",
                      color: "white",
                      border: "none",
                      borderRadius: "8px",
                      cursor: "pointer",
                      fontWeight: "bold"
                    }}
                  >
                    保存
                  </button>
                </div>
              ) : profile.instagram ? (
                <a
                  href={`https://instagram.com/${profile.instagram.replace('@', '')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    padding: "10px",
                    backgroundColor: isDark ? "#2c2c2e" : "#f9f9f9",
                    borderRadius: "8px",
                    textDecoration: "none",
                    color: isDark ? "white" : "#333",
                  }}
                >
                  <span>📷 Instagram</span>
                  <span
                    onClick={(e) => {
                      e.preventDefault();
                      setIsEditingInstagram(true);
                    }}
                    style={{ fontSize: "12px", color: isDark ? "#8e8e93" : "#999", cursor: "pointer" }}
                  >
                    編集
                  </span>
                </a>
              ) : (
                <button
                  onClick={() => setIsEditingInstagram(true)}
                  style={{
                    width: "100%",
                    padding: "10px",
                    backgroundColor: isDark ? "#2c2c2e" : "#f9f9f9",
                    border: `1px dashed ${isDark ? "#48484a" : "#ddd"}`,
                    borderRadius: "8px",
                    cursor: "pointer",
                    fontSize: "14px",
                    color: isDark ? "#8e8e93" : "#999",
                  }}
                >
                  📷 Instagram を追加
                </button>
              )}
            </div>

            {/* Twitter */}
            <div>
              {isEditingTwitter ? (
                <div style={{ display: "flex", gap: "8px" }}>
                  <input
                    type="text"
                    value={profile.twitter}
                    onChange={(e) => setProfile({ ...profile, twitter: e.target.value })}
                    placeholder="@username"
                    style={{
                      flex: 1,
                      padding: "10px",
                      border: `2px solid ${isDark ? "#48484a" : "#ddd"}`,
                      borderRadius: "8px",
                      fontSize: "14px",
                      backgroundColor: isDark ? "#2c2c2e" : "white",
                      color: isDark ? "white" : "#333",
                    }}
                  />
                  <button
                    onClick={() => {
                      setIsEditingTwitter(false);
                      saveProfile();
                    }}
                    style={{
                      padding: "10px 15px",
                      backgroundColor: "#667eea",
                      color: "white",
                      border: "none",
                      borderRadius: "8px",
                      cursor: "pointer",
                      fontWeight: "bold"
                    }}
                  >
                    保存
                  </button>
                </div>
              ) : profile.twitter ? (
                <a
                  href={`https://twitter.com/${profile.twitter.replace('@', '')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    padding: "10px",
                    backgroundColor: isDark ? "#2c2c2e" : "#f9f9f9",
                    borderRadius: "8px",
                    textDecoration: "none",
                    color: isDark ? "white" : "#333",
                  }}
                >
                  <span>🦉 Twitter/X</span>
                  <span
                    onClick={(e) => {
                      e.preventDefault();
                      setIsEditingTwitter(true);
                    }}
                    style={{ fontSize: "12px", color: isDark ? "#8e8e93" : "#999", cursor: "pointer" }}
                  >
                    編集
                  </span>
                </a>
              ) : (
                <button
                  onClick={() => setIsEditingTwitter(true)}
                  style={{
                    width: "100%",
                    padding: "10px",
                    backgroundColor: isDark ? "#2c2c2e" : "#f9f9f9",
                    border: `1px dashed ${isDark ? "#48484a" : "#ddd"}`,
                    borderRadius: "8px",
                    cursor: "pointer",
                    fontSize: "14px",
                    color: isDark ? "#8e8e93" : "#999",
                  }}
                >
                  🦉 Twitter/X を追加
                </button>
              )}
            </div>
          </div>

          {/* ログアウトボタン */}
          <div style={{ padding: "0 20px 20px" }}>
            <button
              onClick={handleLogout}
              style={{
                width: "100%",
                padding: "14px",
                backgroundColor: "#dc3545",
                color: "white",
                border: "none",
                borderRadius: "10px",
                fontSize: "15px",
                fontWeight: "bold",
                cursor: "pointer",
                boxShadow: "0 4px 12px rgba(220, 53, 69, 0.3)"
              }}
            >
              🚪 ログアウト
            </button>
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

      {/* QRコードモーダル */}
      {showQRCode && currentUser && (
        <QRCodeDisplay
          onClose={() => setShowQRCode(false)}
          currentUser={currentUser}
          isDark={isDark}
        />
      )}
    </>
  );
}

export default Profile;