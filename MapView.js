import React, { useEffect, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import { collection, getDocs } from "firebase/firestore";
import { db } from "./firebase";
import "leaflet/dist/leaflet.css";

function MapView() {
  const [photos, setPhotos] = useState([]);
  const [mapType, setMapType] = useState("standard");
  const [showOptions, setShowOptions] = useState(false);

  useEffect(() => {
    const fetchPhotos = async () => {
      const querySnapshot = await getDocs(collection(db, "photos"));
      setPhotos(querySnapshot.docs.map((doc) => doc.data()));
    };
    fetchPhotos();
  }, []);

  // タイル設定
  const tileLayers = {
    // 通常マップ
    standard: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",

    // 航空写真＋日本語地名（道路なし）
    satelliteLabels: [
      // 高解像度航空写真（Esri）
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      // 日本語ラベル（地名のみ、透明背景）
      "https://cyberjapandata.gsi.go.jp/xyz/label/{z}/{x}/{y}.png",
    ],
  };

  return (
    <div style={{ position: "relative" }}>
      <MapContainer
        center={[34.6937, 135.5023]} // 大阪
        zoom={11}
        style={{ height: "100vh", width: "100%" }}
      >
        {/* ベース航空写真 */}
        <TileLayer
          url={
            Array.isArray(tileLayers[mapType])
              ? tileLayers[mapType][0]
              : tileLayers[mapType]
          }
        />

        {/* 日本語地名ラベル（透明背景） */}
        {Array.isArray(tileLayers[mapType]) && (
          <TileLayer
            url={tileLayers[mapType][1]}
            opacity={1.0} // ← フィルター感をなくす
          />
        )}

        {/* Firestoreからの写真マーカー */}
        {photos.map((photo, idx) => (
          <Marker key={idx} position={[photo.lat, photo.lng]}>
            <Popup>
              <p>{photo.address}</p>
              <img
                src={photo.imageUrl}
                alt="uploaded"
                style={{ width: "150px", borderRadius: "8px" }}
              />
            </Popup>
          </Marker>
        ))}
      </MapContainer>

      {/* 地図切り替えボタン */}
      <div
        style={{
          position: "absolute",
          bottom: "20px",
          right: "20px",
          zIndex: 1000,
        }}
      >
        <button
          onClick={() => setShowOptions(!showOptions)}
          style={{
            backgroundColor: "white",
            borderRadius: "50%",
            width: "50px",
            height: "50px",
            border: "1px solid #ccc",
            boxShadow: "0 2px 6px rgba(0,0,0,0.3)",
            cursor: "pointer",
          }}
        >
          🗺️
        </button>
      </div>

      {/* 地図モードパネル */}
      {showOptions && (
        <div
          style={{
            position: "absolute",
            bottom: "80px",
            right: "20px",
            zIndex: 1001,
            background: "rgba(255,255,255,0.95)",
            borderRadius: "16px",
            padding: "15px",
            boxShadow: "0 4px 12px rgba(0,0,0,0.3)",
            width: "250px",
          }}
        >
          <h4 style={{ margin: "0 0 10px" }}>地図モード</h4>
          <div style={{ display: "flex", gap: "10px" }}>
            {/* 標準 */}
            <div
              onClick={() => {
                setMapType("standard");
                setShowOptions(false);
              }}
              style={{ flex: 1, cursor: "pointer", textAlign: "center" }}
            >
              <img
                src="https://upload.wikimedia.org/wikipedia/commons/thumb/8/88/Openstreetmap_tile_example.png/200px-Openstreetmap_tile_example.png"
                alt="標準"
                style={{
                  width: "100%",
                  borderRadius: "10px",
                  border:
                    mapType === "standard"
                      ? "3px solid #007bff"
                      : "1px solid #ccc",
                }}
              />
              <p style={{ margin: "5px 0 0", fontSize: "14px" }}>標準</p>
            </div>

            {/* 航空写真（地名付き） */}
            <div
              onClick={() => {
                setMapType("satelliteLabels");
                setShowOptions(false);
              }}
              style={{ flex: 1, cursor: "pointer", textAlign: "center" }}
            >
              <img
                src="https://upload.wikimedia.org/wikipedia/commons/thumb/e/e1/WorldImagery_Aerial.png/200px-WorldImagery_Aerial.png"
                alt="航空写真"
                style={{
                  width: "100%",
                  borderRadius: "10px",
                  border:
                    mapType === "satelliteLabels"
                      ? "3px solid #007bff"
                      : "1px solid #ccc",
                }}
              />
              <p style={{ margin: "5px 0 0", fontSize: "14px" }}>航空写真</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default MapView;

