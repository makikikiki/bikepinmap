import React, { useState, useEffect, useCallback } from "react";
import { GoogleMap, OverlayView, InfoWindow, useLoadScript } from "@react-google-maps/api";
import { db } from "./firebase";
import { collection, getDocs, doc, updateDoc, query, where, orderBy } from "firebase/firestore";
import Profile from "./Profile";
import FriendList from "./FriendList";
import PhotoEditor from "./PhotoEditor";
import NotificationsList from "./NotificationsList";

const containerStyle = { 
  width: "100vw", 
  height: "100vh",
  position: "fixed",
  top: 0,
  left: 0,
  zIndex: 1
};
const defaultCenter = { lat: 34.6937, lng: 135.5023 }; // 大阪市（梅田）

function MapView_Google({ onAddPhotoClick, currentUser }) {
  const { isLoaded } = useLoadScript({
    googleMapsApiKey: "AIzaSyArYbH2ovk9Tt0eH8OfKX9yO_PGgFE66I4",
  });

  const [center, setCenter] = useState(defaultCenter);
  const [userLocation, setUserLocation] = useState(null);
  const [map, setMap] = useState(null);
  const [mapType, setMapType] = useState("roadmap");
  const [photoPins, setPhotoPins] = useState([]);
  const [selectedPin, setSelectedPin] = useState(null);
  const [hoveredPin, setHoveredPin] = useState(null);
  const [isEditingName, setIsEditingName] = useState(false);
  const [editedName, setEditedName] = useState("");
  const [isEditingCategory, setIsEditingCategory] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [showFriendList, setShowFriendList] = useState(false);
  const [showPhotoEditor, setShowPhotoEditor] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false); // 🆕 追加
  const [unreadCount, setUnreadCount] = useState(0); // 🆕 追加

  // プロフィール設定の読み込みと初期化
  useEffect(() => {
    const savedSettings = localStorage.getItem("bikepin_settings");
    if (savedSettings) {
      const settings = JSON.parse(savedSettings);
      setMapType(settings.mapType || "roadmap");
      
      // ダークモード適用
      if (settings.darkMode) {
        document.body.classList.add('dark-mode');
      } else {
        document.body.classList.remove('dark-mode');
      }
      
      if (map) {
        map.setMapTypeId(settings.mapType || "roadmap");
      }
    }
  }, [map]);

  // 設定変更時のコールバック
  const handleSettingsChange = (newSettings) => {
    setMapType(newSettings.mapType);
    if (map) {
      map.setMapTypeId(newSettings.mapType);
    }
    
    // ダークモード適用
    if (newSettings.darkMode) {
      document.body.classList.add('dark-mode');
    } else {
      document.body.classList.remove('dark-mode');
    }
  };

  const categories = [
    { name: "スポット", icon: "📍", color: "#E53935" },
    { name: "食事", icon: "🍜", color: "#FF9800" },
    { name: "ガソスタ", icon: "⛽", color: "#FFC107" },
    { name: "その他", icon: "⭐", color: "#5C6BC0" }
  ];

  // カテゴリーに応じた色を取得
  const getPinColor = (category) => {
    const cat = categories.find(c => c.name === category);
    return cat ? cat.color : "#FF8C42";
  };

  const simplifyAddress = (fullAddress) => {
    if (!fullAddress) return "場所";
    const cityMatch = fullAddress.match(/([^都道府県,]+?[市区町村])/);
    if (cityMatch) return cityMatch[1];
    const prefMatch = fullAddress.match(/(.+?[都道府県])/);
    if (prefMatch) return prefMatch[1];
    return fullAddress.substring(0, 15);
  };

  const openNavigation = (lat, lng) => {
    window.open(`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`, '_blank');
  };

  const saveName = async () => {
    if (!selectedPin || !editedName.trim()) {
      setIsEditingName(false);
      return;
    }

    try {
      const querySnapshot = await getDocs(collection(db, "photoPins"));
      const targetDoc = querySnapshot.docs.find(d => d.data().id === selectedPin.id);
      
      if (targetDoc) {
        await updateDoc(doc(db, "photoPins", targetDoc.id), {
          customName: editedName.trim()
        });

        setPhotoPins(prev => 
          prev.map(pin => 
            pin.id === selectedPin.id 
              ? { ...pin, customName: editedName.trim() }
              : pin
          )
        );

        setSelectedPin({ ...selectedPin, customName: editedName.trim() });
        setIsEditingName(false);
      }
    } catch (error) {
      console.error("名前更新エラー:", error);
      alert("名前の保存に失敗しました");
    }
  };

  const saveCategory = async (newCategory) => {
    if (!selectedPin || !newCategory) {
      setIsEditingCategory(false);
      return;
    }

    try {
      const querySnapshot = await getDocs(collection(db, "photoPins"));
      const targetDoc = querySnapshot.docs.find(d => d.data().id === selectedPin.id);
      
      if (targetDoc) {
        await updateDoc(doc(db, "photoPins", targetDoc.id), {
          category: newCategory
        });

        setPhotoPins(prev => 
          prev.map(pin => 
            pin.id === selectedPin.id 
              ? { ...pin, category: newCategory }
              : pin
          )
        );

        setSelectedPin({ ...selectedPin, category: newCategory });
        setIsEditingCategory(false);
      }
    } catch (error) {
      console.error("カテゴリー更新エラー:", error);
      alert("カテゴリーの保存に失敗しました");
    }
  };

  const locateUser = useCallback(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          setUserLocation(p);
          setCenter(p);
          if (map) {
            map.panTo(p);
            map.setZoom(15);
          }
        },
        () => alert("現在地を取得できませんでした")
      );
    }
  }, [map]);

  const loadPinsFromFirestore = useCallback(async () => {
    if (!currentUser) {
      console.log("ユーザーがログインしていません");
      return;
    }

    try {
      const q = query(
        collection(db, "photoPins"), 
        where("userId", "==", currentUser.uid)
      );
      const querySnapshot = await getDocs(q);
      const loadedPins = querySnapshot.docs.map((d) => d.data());
      setPhotoPins(loadedPins);
      console.log(`${loadedPins.length}件の写真を読み込みました`);
    } catch (error) {
      console.error("Firestore読み込みエラー:", error);
    }
  }, [currentUser]);

  // 🆕 未読通知数を読み込み
  const loadUnreadNotifications = useCallback(async () => {
    if (!currentUser) return;

    try {
      // フレンド申請の未読数
      const requestsQuery = query(
        collection(db, "friendRequests"),
        where("toUserId", "==", currentUser.uid),
        where("status", "==", "pending")
      );
      const requestsSnapshot = await getDocs(requestsQuery);
      const requestCount = requestsSnapshot.size;

      // 承認通知の未読数
      const notificationsQuery = query(
        collection(db, "notifications"),
        where("userId", "==", currentUser.uid),
        where("isRead", "==", false)
      );
      const notificationsSnapshot = await getDocs(notificationsQuery);
      const notificationCount = notificationsSnapshot.size;

      setUnreadCount(requestCount + notificationCount);
    } catch (error) {
      console.error("未読通知取得エラー:", error);
    }
  }, [currentUser]);

  // 初回ロード時のみ実行
  useEffect(() => {
    loadPinsFromFirestore();
    loadUnreadNotifications(); // 🆕 追加
  }, [loadPinsFromFirestore, loadUnreadNotifications]);

  // ダークモード判定
  const savedSettings = localStorage.getItem("bikepin_settings");
  const isDark = savedSettings ? JSON.parse(savedSettings).darkMode : false;

  if (!isLoaded) return <div>Loading...</div>;

  return (
    <>
      <GoogleMap
        mapContainerStyle={containerStyle}
        center={center}
        zoom={13}
        onLoad={(m) => {
          setMap(m);
          m.setMapTypeId(mapType);
          // 地図ロード時に現在地を取得
          if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
              (pos) => {
                const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
                setUserLocation(p);
                setCenter(p);
                m.panTo(p);
                m.setZoom(15);
              },
              (error) => {
                console.log("現在地取得エラー:", error);
                // エラーの場合はデフォルト位置のまま
              }
            );
          }
        }}
        options={{
          disableDefaultUI: true,
          zoomControl: false,
          gestureHandling: "greedy",
          mapTypeControl: false,
          fullscreenControl: false,
        }}
      >
        {userLocation && (
          <OverlayView
            position={userLocation}
            mapPaneName={OverlayView.OVERLAY_MOUSE_TARGET}
          >
            <div
              style={{
                position: "absolute",
                transform: "translate(-50%, -50%)",
                width: "20px",
                height: "20px",
                backgroundColor: "#4285F4",
                border: "4px solid white",
                borderRadius: "50%",
                boxShadow: "0 3px 8px rgba(0,0,0,0.4)",
              }}
            />
          </OverlayView>
        )}

        {photoPins.map((pin) => (
          <OverlayView
            key={pin.id}
            position={{ lat: pin.lat, lng: pin.lng }}
            mapPaneName={OverlayView.OVERLAY_MOUSE_TARGET}
          >
            <div
              onClick={() => {
                setSelectedPin(pin);
                setIsEditingName(false);
                setIsEditingCategory(false);
                setEditedName(pin.customName || simplifyAddress(pin.address));
              }}
              onTouchStart={() => setHoveredPin(pin.id)}
              onTouchEnd={() => setHoveredPin(null)}
              style={{
                position: "absolute",
                transform: "translate(-50%, -100%)",
                cursor: "pointer",
                transition: "all 0.3s ease",
                animation: "bounce-in 0.5s ease",
              }}
            >
              <div
                style={{
                  position: "absolute",
                  bottom: "-15px",
                  left: "50%",
                  transform: "translateX(-50%)",
                  width: "4px",
                  height: "20px",
                  backgroundColor: hoveredPin === pin.id ? "#FF6B6B" : getPinColor(pin.category),
                  borderRadius: "0 0 2px 2px",
                  transition: "all 0.3s ease",
                  boxShadow: "0 2px 4px rgba(0,0,0,0.2)",
                }}
              />

              <div
                style={{
                  width: hoveredPin === pin.id ? "70px" : "60px",
                  height: hoveredPin === pin.id ? "70px" : "60px",
                  borderRadius: "50%",
                  overflow: "hidden",
                  border: `4px solid ${hoveredPin === pin.id ? "#FF6B6B" : getPinColor(pin.category)}`,
                  boxShadow: hoveredPin === pin.id
                    ? "0 8px 20px rgba(255, 107, 107, 0.6)"
                    : `0 5px 15px ${getPinColor(pin.category)}66`,
                  backgroundColor: "white",
                  transition: "all 0.3s ease",
                }}
              >
                <img
                  src={pin.image}
                  alt="pin"
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                    transform: pin.imageTransform 
                      ? `scale(${pin.imageTransform.scale}) translate(${pin.imageTransform.translateX / pin.imageTransform.scale}px, ${pin.imageTransform.translateY / pin.imageTransform.scale}px)`
                      : "none",
                    transformOrigin: "center center",
                  }}
                />
              </div>

              <div
                style={{
                  position: "absolute",
                  bottom: "-18px",
                  left: "50%",
                  transform: "translateX(-50%)",
                  width: hoveredPin === pin.id ? "30px" : "20px",
                  height: "8px",
                  backgroundColor: "rgba(0,0,0,0.2)",
                  borderRadius: "50%",
                  filter: "blur(4px)",
                  transition: "all 0.3s ease",
                }}
              />
            </div>
          </OverlayView>
        ))}

        {selectedPin && (
          <InfoWindow
            position={{ lat: selectedPin.lat, lng: selectedPin.lng }}
            onCloseClick={() => {
              setSelectedPin(null);
              setIsEditingName(false);
              setIsEditingCategory(false);
            }}
          >
            <div
              style={{
                textAlign: "center",
                maxWidth: "220px",
                padding: "8px",
              }}
            >
              {/* 画像コンテナを追加してoverflowを制御 */}
              <div
                style={{
                  width: "180px",
                  height: "180px",
                  borderRadius: "12px",
                  overflow: "hidden",
                  marginBottom: "10px",
                  boxShadow: "0 4px 12px rgba(0,0,0,0.2)",
                  margin: "0 auto 10px",
                }}
              >
                <img
                  src={selectedPin.image}
                  alt="location"
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                    transform: selectedPin.imageTransform 
                      ? `scale(${selectedPin.imageTransform.scale}) translate(${selectedPin.imageTransform.translateX / selectedPin.imageTransform.scale}px, ${selectedPin.imageTransform.translateY / selectedPin.imageTransform.scale}px)`
                      : "none",
                    transformOrigin: "center center",
                  }}
                />
              </div>
              
              {isEditingName ? (
                <div style={{ marginBottom: "10px" }}>
                  <input
                    type="text"
                    value={editedName}
                    onChange={(e) => setEditedName(e.target.value)}
                    onBlur={saveName}
                    onKeyPress={(e) => {
                      if (e.key === "Enter") saveName();
                    }}
                    autoFocus
                    style={{
                      width: "100%",
                      padding: "6px",
                      fontSize: "13px",
                      border: "2px solid #4285F4",
                      borderRadius: "6px",
                      outline: "none",
                    }}
                  />
                </div>
              ) : (
                <div
                  onClick={() => setIsEditingName(true)}
                  style={{
                    fontSize: "15px",
                    color: "#333",
                    margin: "0 0 10px 0",
                    fontWeight: "600",
                    cursor: "pointer",
                    padding: "6px",
                    borderRadius: "6px",
                    transition: "background 0.2s",
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.background = "#f0f0f0"}
                  onMouseLeave={(e) => e.currentTarget.style.background = "transparent"}
                >
                  {selectedPin.customName || simplifyAddress(selectedPin.address)}
                </div>
              )}

              {isEditingCategory ? (
                <div style={{ marginBottom: "10px" }}>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(4, 1fr)",
                      gap: "6px",
                    }}
                  >
                    {categories.map((cat) => (
                      <button
                        key={cat.name}
                        onClick={() => saveCategory(cat.name)}
                        style={{
                          padding: "6px 4px",
                          borderRadius: "8px",
                          border: `2px solid ${cat.color}`,
                          backgroundColor: "white",
                          cursor: "pointer",
                          transition: "all 0.2s ease",
                          fontSize: "10px",
                          fontWeight: "600",
                          color: cat.color,
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "center",
                          gap: "2px",
                        }}
                      >
                        <span style={{ fontSize: "16px" }}>{cat.icon}</span>
                        <span>{cat.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div
                  onClick={() => setIsEditingCategory(true)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "4px",
                    padding: "6px 12px",
                    borderRadius: "8px",
                    backgroundColor: (categories.find(c => c.name === (selectedPin.category || "スポット"))?.color || "#FF8C42") + "20",
                    border: `2px solid ${categories.find(c => c.name === (selectedPin.category || "スポット"))?.color || "#FF8C42"}`,
                    fontSize: "13px",
                    fontWeight: "600",
                    color: categories.find(c => c.name === (selectedPin.category || "スポット"))?.color || "#FF8C42",
                    cursor: "pointer",
                    marginBottom: "10px",
                    transition: "all 0.2s",
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.transform = "scale(1.05)"}
                  onMouseLeave={(e) => e.currentTarget.style.transform = "scale(1)"}
                >
                  <span style={{ fontSize: "16px" }}>
                    {categories.find(c => c.name === (selectedPin.category || "スポット"))?.icon || "📍"}
                  </span>
                  <span>{selectedPin.category || "スポット"}</span>
                </div>
              )}
              
              <button
                onClick={() => openNavigation(selectedPin.lat, selectedPin.lng)}
                onTouchStart={(e) => {
                  e.currentTarget.style.transform = "scale(0.95)";
                }}
                onTouchEnd={(e) => {
                  e.currentTarget.style.transform = "scale(1)";
                }}
                style={{
                  backgroundColor: "#4285F4",
                  color: "white",
                  border: "none",
                  borderRadius: "8px",
                  padding: "10px",
                  fontSize: "14px",
                  fontWeight: "bold",
                  cursor: "pointer",
                  width: "100%",
                  boxShadow: "0 3px 8px rgba(66, 133, 244, 0.3)",
                  transition: "all 0.2s ease",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "6px",
                  marginBottom: "8px",
                }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path d="M5 12h14M12 5l7 7-7 7"/>
                </svg>
                ナビを開始
              </button>

              {/* 写真を編集ボタン */}
              <button
                onClick={() => setShowPhotoEditor(true)}
                onTouchStart={(e) => {
                  e.currentTarget.style.transform = "scale(0.95)";
                }}
                onTouchEnd={(e) => {
                  e.currentTarget.style.transform = "scale(1)";
                }}
                style={{
                  backgroundColor: "#E53935",
                  color: "white",
                  border: "none",
                  borderRadius: "8px",
                  padding: "10px",
                  fontSize: "14px",
                  fontWeight: "bold",
                  cursor: "pointer",
                  width: "100%",
                  boxShadow: "0 3px 8px rgba(229, 57, 53, 0.3)",
                  transition: "all 0.2s ease",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "6px",
                }}
              >
                ✏️ 写真を編集
              </button>
            </div>
          </InfoWindow>
        )}
      </GoogleMap>

      <div
        style={{
          position: "absolute",
          bottom: "30px",
          left: "0",
          right: "0",
          zIndex: 10,
          display: "flex",
          justifyContent: "space-around",
          alignItems: "center",
          padding: "0 20px",
        }}
      >
        {/* フレンドリストボタン（三本線） */}
        <button
          onClick={() => setShowFriendList(true)}
          onTouchStart={(e) => (e.currentTarget.style.transform = "scale(0.95)")}
          onTouchEnd={(e) => (e.currentTarget.style.transform = "scale(1)")}
          style={{
            backgroundColor: "white",
            border: "none",
            borderRadius: "14px",
            boxShadow: "0 4px 12px rgba(0,0,0,0.25)",
            width: "68px",
            height: "68px",
            cursor: "pointer",
            transition: "all 0.2s ease",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#333" strokeWidth="2.5" strokeLinecap="round">
            <line x1="3" y1="12" x2="21" y2="12"/>
            <line x1="3" y1="6" x2="21" y2="6"/>
            <line x1="3" y1="18" x2="21" y2="18"/>
          </svg>
        </button>

        <button
          onClick={onAddPhotoClick}
          onTouchStart={(e) => {
            e.currentTarget.style.transform = "scale(0.95)";
            e.currentTarget.style.boxShadow = "0 5px 18px rgba(229, 57, 53, 0.5)";
          }}
          onTouchEnd={(e) => {
            e.currentTarget.style.transform = "scale(1)";
            e.currentTarget.style.boxShadow = "0 7px 24px rgba(229, 57, 53, 0.6)";
          }}
          style={{
            backgroundColor: "#E53935",
            color: "white",
            border: "none",
            borderRadius: "16px",
            boxShadow: "0 7px 24px rgba(229, 57, 53, 0.6)",
            width: "85px",
            height: "85px",
            cursor: "pointer",
            fontSize: "42px",
            fontWeight: "300",
            transition: "all 0.2s ease",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          +
        </button>

        <button
          onClick={locateUser}
          onTouchStart={(e) => (e.currentTarget.style.transform = "scale(0.95)")}
          onTouchEnd={(e) => (e.currentTarget.style.transform = "scale(1)")}
          style={{
            backgroundColor: "white",
            border: "none",
            borderRadius: "14px",
            boxShadow: "0 4px 12px rgba(0,0,0,0.25)",
            width: "68px",
            height: "68px",
            cursor: "pointer",
            transition: "all 0.2s ease",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#4285F4" strokeWidth="2.5">
            <circle cx="12" cy="12" r="3"/>
            <circle cx="12" cy="12" r="10"/>
            <line x1="12" y1="2" x2="12" y2="4"/>
            <line x1="12" y1="20" x2="12" y2="22"/>
            <line x1="2" y1="12" x2="4" y2="12"/>
            <line x1="20" y1="12" x2="22" y2="12"/>
          </svg>
        </button>
      </div>

      {/* 右上: プロフィールボタン */}
      <button
        onClick={() => setShowProfile(true)}
        onTouchStart={(e) => (e.currentTarget.style.transform = "scale(0.95)")}
        onTouchEnd={(e) => (e.currentTarget.style.transform = "scale(1)")}
        style={{
          position: "absolute",
          top: "20px",
          right: "15px",
          zIndex: 10,
          backgroundColor: "white",
          border: "none",
          borderRadius: "14px",
          boxShadow: "0 4px 12px rgba(0,0,0,0.25)",
          width: "68px",
          height: "68px",
          cursor: "pointer",
          transition: "all 0.2s ease",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#333" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
          <circle cx="12" cy="7" r="4"/>
        </svg>
      </button>

      {/* 🆕 通知ボタン（プロフィールボタンの下） */}
      <button
        onClick={() => setShowNotifications(true)}
        onTouchStart={(e) => (e.currentTarget.style.transform = "scale(0.95)")}
        onTouchEnd={(e) => (e.currentTarget.style.transform = "scale(1)")}
        style={{
          position: "absolute",
          top: "100px",
          right: "15px",
          zIndex: 10,
          backgroundColor: "white",
          border: "none",
          borderRadius: "14px",
          boxShadow: "0 4px 12px rgba(0,0,0,0.25)",
          width: "68px",
          height: "68px",
          cursor: "pointer",
          transition: "all 0.2s ease",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#333" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
          <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
        </svg>
        {/* 🆕 未読バッジ */}
        {unreadCount > 0 && (
          <div
            style={{
              position: "absolute",
              top: "5px",
              right: "5px",
              backgroundColor: "#E53935",
              color: "white",
              borderRadius: "50%",
              width: "24px",
              height: "24px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "12px",
              fontWeight: "bold",
              boxShadow: "0 2px 4px rgba(0,0,0,0.3)",
            }}
          >
            {unreadCount > 9 ? "9+" : unreadCount}
          </div>
        )}
      </button>

      {/* プロフィール画面 */}
      {showProfile && (
        <Profile
          onClose={() => setShowProfile(false)}
          photoPinsCount={photoPins.length}
          onSettingsChange={handleSettingsChange}
          currentUser={currentUser}
        />
      )}

      {/* フレンドリスト画面 */}
      {showFriendList && (
        <FriendList
          onClose={() => setShowFriendList(false)}
          currentUser={currentUser}
          isDark={isDark}
        />
      )}

      {/* 写真編集モーダル */}
      {showPhotoEditor && selectedPin && (
        <PhotoEditor
          pin={selectedPin}
          onClose={() => setShowPhotoEditor(false)}
          onSaved={() => {
            setShowPhotoEditor(false);
            setSelectedPin(null);
            loadPinsFromFirestore(); // 地図を再読み込み
          }}
        />
      )}

      {/* 🆕 通知一覧画面 */}
      {showNotifications && (
        <NotificationsList
          currentUser={currentUser}
          onClose={() => {
            setShowNotifications(false);
            loadUnreadNotifications(); // 閉じた時に未読数を更新
          }}
          isDark={isDark}
        />
      )}

      <style>{`
        @keyframes bounce-in {
          0% {
            transform: translate(-50%, -100%) scale(0);
            opacity: 0;
          }
          50% {
            transform: translate(-50%, -100%) scale(1.1);
          }
          100% {
            transform: translate(-50%, -100%) scale(1);
            opacity: 1;
          }
        }

        body.dark-mode {
          background-color: #000000;
          color: #ffffff;
        }
      `}</style>
    </>
  );
}

export default MapView_Google;