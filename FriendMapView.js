import React, { useState, useEffect } from "react";
import { db } from "./firebase";
import { collection, query, where, getDocs } from "firebase/firestore";
import { GoogleMap, LoadScript, Marker, InfoWindow } from "@react-google-maps/api";

const GOOGLE_MAPS_API_KEY = "AIzaSyArYbH2ovk9Tt0eH8OfKX9yO_PGgFE66I4"; 

function FriendMapView({ friend, onClose, isDark = false }) {
  const [pins, setPins] = useState([]);
  const [filteredPins, setFilteredPins] = useState([]);
  const [selectedPin, setSelectedPin] = useState(null);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [mapCenter, setMapCenter] = useState({ lat: 35.6762, lng: 139.6503 });

  const categories = [
    { id: "all", name: "全て", color: "#667eea", emoji: "📍" },
    { id: "スポット", name: "スポット", color: "#E53935", emoji: "📍" },
    { id: "食事", name: "食事", color: "#FF6F00", emoji: "🍴" },
    { id: "ガソスタ", name: "ガソスタ", color: "#FDD835", emoji: "⛽" },
    { id: "その他", name: "その他", color: "#1E88E5", emoji: "📌" },
  ];

  useEffect(() => {
    loadFriendPins();
  }, [friend]);

  useEffect(() => {
    if (categoryFilter === "all") {
      setFilteredPins(pins);
    } else {
      setFilteredPins(pins.filter((pin) => pin.category === categoryFilter));
    }
  }, [categoryFilter, pins]);

  const loadFriendPins = async () => {
    try {
      const q = query(
        collection(db, "photoPins"),
        where("userId", "==", friend.friendId)
      );
      const querySnapshot = await getDocs(q);
      const pinsData = querySnapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));

      setPins(pinsData);
      setFilteredPins(pinsData);

      // 地図の中心を最初のピンに設定
      if (pinsData.length > 0) {
        setMapCenter({
          lat: pinsData[0].lat,
          lng: pinsData[0].lng,
        });
      }
    } catch (error) {
      console.error("ピン取得エラー:", error);
    } finally {
      setLoading(false);
    }
  };

  const getCategoryData = (category) => {
    return categories.find((cat) => cat.id === category) || categories[0];
  };

  const getCategoryCount = (categoryId) => {
    if (categoryId === "all") return pins.length;
    return pins.filter((pin) => pin.category === categoryId).length;
  };

  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        width: "100vw",
        height: "100vh",
        backgroundColor: isDark ? "#000" : "white",
        zIndex: 4000,
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* ヘッダー */}
      <div
        style={{
          padding: "16px 20px",
          backgroundColor: isDark ? "#1c1c1e" : "white",
          borderBottom: `1px solid ${isDark ? "#38383a" : "#eee"}`,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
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
            ←
          </button>
          <div>
            <h2 style={{ margin: 0, fontSize: "16px", fontWeight: "700", color: isDark ? "white" : "#333" }}>
              {friend.friendName}のピン
            </h2>
            <p style={{ margin: "2px 0 0 0", fontSize: "12px", color: isDark ? "#8e8e93" : "#999" }}>
              {filteredPins.length}件のピン
            </p>
          </div>
        </div>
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

      {/* カテゴリーフィルター */}
      <div
        style={{
          padding: "12px 20px",
          backgroundColor: isDark ? "#1c1c1e" : "white",
          borderBottom: `1px solid ${isDark ? "#38383a" : "#eee"}`,
          overflowX: "auto",
          whiteSpace: "nowrap",
        }}
      >
        <div style={{ display: "flex", gap: "8px" }}>
          {categories.map((category) => {
            const count = getCategoryCount(category.id);
            const isActive = categoryFilter === category.id;

            return (
              <button
                key={category.id}
                onClick={() => setCategoryFilter(category.id)}
                style={{
                  padding: "8px 16px",
                  backgroundColor: isActive ? category.color : isDark ? "#2c2c2e" : "#f9f9f9",
                  color: isActive ? "white" : isDark ? "#8e8e93" : "#666",
                  border: "none",
                  borderRadius: "20px",
                  fontSize: "13px",
                  fontWeight: "600",
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  flexShrink: 0,
                }}
              >
                <span>{category.emoji}</span>
                <span>{category.name}</span>
                <span
                  style={{
                    padding: "2px 6px",
                    backgroundColor: isActive ? "rgba(255,255,255,0.2)" : isDark ? "#38383a" : "#e0e0e0",
                    borderRadius: "10px",
                    fontSize: "11px",
                  }}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 地図 */}
      <div style={{ flex: 1, position: "relative" }}>
        {loading ? (
          <div
            style={{
              width: "100%",
              height: "100%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <div
              style={{
                width: "40px",
                height: "40px",
                border: "4px solid #f3f3f3",
                borderTop: "4px solid #667eea",
                borderRadius: "50%",
                animation: "spin 1s linear infinite",
              }}
            />
          </div>
        ) : filteredPins.length === 0 ? (
          <div
            style={{
              width: "100%",
              height: "100%",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              color: isDark ? "#8e8e93" : "#999",
            }}
          >
            <div style={{ fontSize: "64px", marginBottom: "16px" }}>📍</div>
            <p style={{ margin: 0, fontSize: "16px" }}>
              {categoryFilter === "all" ? "まだピンがありません" : "このカテゴリーにピンがありません"}
            </p>
          </div>
        ) : (
          <LoadScript googleMapsApiKey={GOOGLE_MAPS_API_KEY}>
            <GoogleMap
              mapContainerStyle={{ width: "100%", height: "100%" }}
              center={mapCenter}
              zoom={12}
              options={{
                styles: isDark
                  ? [
                      { elementType: "geometry", stylers: [{ color: "#242f3e" }] },
                      { elementType: "labels.text.stroke", stylers: [{ color: "#242f3e" }] },
                      { elementType: "labels.text.fill", stylers: [{ color: "#746855" }] },
                    ]
                  : [],
              }}
            >
              {filteredPins.map((pin) => {
                const categoryData = getCategoryData(pin.category);
                return (
                  <Marker
                    key={pin.id}
                    position={{ lat: pin.lat, lng: pin.lng }}
                    onClick={() => setSelectedPin(pin)}
                    icon={{
                      path: "M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z",
                      fillColor: categoryData.color,
                      fillOpacity: 1,
                      strokeColor: "white",
                      strokeWeight: 2,
                      scale: 1.5,
                    }}
                  />
                );
              })}

              {selectedPin && (
                <InfoWindow
                  position={{ lat: selectedPin.lat, lng: selectedPin.lng }}
                  onCloseClick={() => setSelectedPin(null)}
                >
                  <div style={{ maxWidth: "200px" }}>
                    {selectedPin.image && (
                      <img
                        src={selectedPin.image}
                        alt="pin"
                        style={{
                          width: "100%",
                          height: "120px",
                          objectFit: "cover",
                          borderRadius: "8px",
                          marginBottom: "8px",
                        }}
                      />
                    )}
                    <div style={{ fontWeight: "600", marginBottom: "4px" }}>
                      {selectedPin.customName || selectedPin.category}
                    </div>
                    <div style={{ fontSize: "12px", color: "#666" }}>{selectedPin.address}</div>
                  </div>
                </InfoWindow>
              )}
            </GoogleMap>
          </LoadScript>
        )}
      </div>

      <style>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}

export default FriendMapView;