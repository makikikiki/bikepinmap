import React, { useState, useRef, useEffect } from "react";
import exifr from "exifr";
import { storage, db } from "./firebase";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { collection, addDoc, serverTimestamp } from "firebase/firestore";

function UploadPhoto({ onUploaded, onClose, currentUser }) {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [location, setLocation] = useState(null);
  const [address, setAddress] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [category, setCategory] = useState("スポット");
  
  // 🆕 編集モードの状態管理
  const [isEditMode, setIsEditMode] = useState(false);
  
  // 写真の位置・ズーム調整用
  const [imageTransform, setImageTransform] = useState({
    scale: 1,
    translateX: 0,
    translateY: 0,
  });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const imageContainerRef = useRef(null);

  // 🆕 ピンチズーム用
  const [initialPinchDistance, setInitialPinchDistance] = useState(null);
  const [initialScale, setInitialScale] = useState(1);

  const categories = [
    { name: "スポット", icon: "📍", color: "#E53935" },
    { name: "食事", icon: "🍜", color: "#FF9800" },
    { name: "ガソスタ", icon: "⛽", color: "#FFC107" },
    { name: "その他", icon: "⭐", color: "#5C6BC0" }
  ];

  const handleFileSelect = async (e) => {
    const selectedFile = e.target.files[0];
    if (!selectedFile) return;

    setFile(selectedFile);
    setPreview(URL.createObjectURL(selectedFile));
    setIsLoading(true);

    // 画像選択時にトランスフォームと編集モードをリセット
    setImageTransform({ scale: 1, translateX: 0, translateY: 0 });
    setIsEditMode(false);

    try {
      const gps = await exifr.gps(selectedFile);

      if (!gps?.latitude || !gps?.longitude) {
        setLocation(null);
        setAddress(null);
        alert("この写真には位置情報がありません");
        setIsLoading(false);
        return;
      }

      const lat = gps.latitude;
      const lng = gps.longitude;
      setLocation({ lat, lng });

      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`
      );
      const data = await res.json();
      
      const fullAddress = data.display_name || "";
      const cityMatch = fullAddress.match(/([^都道府県,]+?[市区町村])/);
      const simplifiedAddress = cityMatch ? cityMatch[1] : fullAddress.substring(0, 15);
      
      setAddress(simplifiedAddress);
    } catch (error) {
      console.error("位置情報取得エラー:", error);
    } finally {
      setIsLoading(false);
    }
  };

  // 🆕 2点間の距離を計算
  const getDistance = (touch1, touch2) => {
    const dx = touch1.clientX - touch2.clientX;
    const dy = touch1.clientY - touch2.clientY;
    return Math.sqrt(dx * dx + dy * dy);
  };

  // 🆕 タッチスタート（ドラッグ or ピンチズーム）
  const handleTouchStart = (e) => {
    if (!isEditMode) return; // 編集モードでない時は何もしない

    if (e.touches.length === 1) {
      // 1本指 = ドラッグ
      setIsDragging(true);
      const touch = e.touches[0];
      setDragStart({
        x: touch.clientX - imageTransform.translateX,
        y: touch.clientY - imageTransform.translateY,
      });
    } else if (e.touches.length === 2) {
      // 2本指 = ピンチズーム
      setIsDragging(false);
      const distance = getDistance(e.touches[0], e.touches[1]);
      setInitialPinchDistance(distance);
      setInitialScale(imageTransform.scale);
    }
  };

  // 🆕 タッチムーブ（ドラッグ or ピンチズーム）
  const handleTouchMove = (e) => {
    if (!isEditMode) return; // 編集モードでない時は何もしない

    if (e.touches.length === 1 && isDragging) {
      // ドラッグ
      e.preventDefault();
      const touch = e.touches[0];
      setImageTransform(prev => ({
        ...prev,
        translateX: touch.clientX - dragStart.x,
        translateY: touch.clientY - dragStart.y,
      }));
    } else if (e.touches.length === 2 && initialPinchDistance) {
      // ピンチズーム
      e.preventDefault();
      const currentDistance = getDistance(e.touches[0], e.touches[1]);
      const scale = (currentDistance / initialPinchDistance) * initialScale;
      const clampedScale = Math.max(0.5, Math.min(3, scale)); // 0.5〜3倍に制限
      
      setImageTransform(prev => ({
        ...prev,
        scale: clampedScale,
      }));
    }
  };

  // 🆕 タッチエンド
  const handleTouchEnd = () => {
    setIsDragging(false);
    setInitialPinchDistance(null);
  };

  // 🆕 マウスドラッグ（PC用）
  const handleMouseDown = (e) => {
    if (!isEditMode) return;
    e.preventDefault();
    setIsDragging(true);
    setDragStart({
      x: e.clientX - imageTransform.translateX,
      y: e.clientY - imageTransform.translateY,
    });
  };

  const handleMouseMove = (e) => {
    if (!isDragging || !isEditMode) return;
    e.preventDefault();
    setImageTransform(prev => ({
      ...prev,
      translateX: e.clientX - dragStart.x,
      translateY: e.clientY - dragStart.y,
    }));
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const handleConfirm = async () => {
    if (!file || !location) {
      alert("位置情報付き写真を選んでください");
      return;
    }

    if (!currentUser) {
      alert("ログインしてください");
      return;
    }

    setIsLoading(true);

    try {
      const fileRef = ref(storage, `photos/${Date.now()}_${file.name}`);
      await uploadBytes(fileRef, file);
      const url = await getDownloadURL(fileRef);

      await addDoc(collection(db, "photoPins"), {
        id: Date.now(),
        userId: currentUser.uid,
        lat: location.lat,
        lng: location.lng,
        image: url,
        address: address,
        category: category,
        imageTransform: imageTransform,
        createdAt: serverTimestamp(),
      });

      if (onUploaded) onUploaded();
      if (onClose) onClose();
    } catch (error) {
      console.error("保存エラー:", error);
      alert("保存に失敗しました");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      style={{
        padding: "20px 16px",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
      }}
    >
      {/* タイトル */}
      <h2
        style={{
          fontSize: "20px",
          fontWeight: "700",
          color: "#333",
          marginBottom: "20px",
          marginTop: "0",
          textAlign: "center",
        }}
      >
        写真を追加
      </h2>

      {/* ファイル選択ボタン */}
      {!preview ? (
        <label
          htmlFor="file-upload"
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            width: "100%",
            maxWidth: "350px",
            height: "260px",
            border: "5px dashed #E53935",
            borderRadius: "20px",
            backgroundColor: "#fff5f5",
            cursor: "pointer",
            transition: "all 0.3s ease",
            marginBottom: "20px",
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.borderColor = "#C62828";
            e.currentTarget.style.backgroundColor = "#ffebee";
            e.currentTarget.style.transform = "scale(1.02)";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.borderColor = "#E53935";
            e.currentTarget.style.backgroundColor = "#fff5f5";
            e.currentTarget.style.transform = "scale(1)";
          }}
        >
          <input
            id="file-upload"
            type="file"
            accept="image/*"
            onChange={handleFileSelect}
            style={{ display: "none" }}
          />
          <svg
            width="80"
            height="80"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#E53935"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ marginBottom: "20px" }}
          >
            <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
            <circle cx="8.5" cy="8.5" r="1.5" />
            <polyline points="21 15 16 10 5 21" />
          </svg>
          <p
            style={{
              fontSize: "18px",
              color: "#E53935",
              fontWeight: "700",
              margin: 0,
            }}
          >
            タップして写真をアップロード
          </p>
          <p
            style={{
              fontSize: "14px",
              color: "#999",
              fontWeight: "500",
              margin: "12px 0 0 0",
            }}
          >
            位置情報付きの写真を選択
          </p>
        </label>
      ) : (
        <>
          {/* 写真プレビュー＆編集エリア */}
          <div
            style={{
              position: "relative",
              width: "100%",
              maxWidth: "350px",
              marginBottom: "16px",
            }}
          >
            {/* 写真表示エリア */}
            <div
              ref={imageContainerRef}
              style={{
                position: "relative",
                width: "100%",
                height: "280px",
                borderRadius: "20px",
                overflow: "hidden",
                border: `5px solid ${isEditMode ? "#4CAF50" : "#E53935"}`,
                backgroundColor: "#f5f5f5",
                cursor: isEditMode ? (isDragging ? "grabbing" : "grab") : "default",
                touchAction: isEditMode ? "none" : "auto", // 🆕 編集モードでない時はスクロール可能
              }}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={handleMouseUp}
              onTouchStart={handleTouchStart}
              onTouchMove={handleTouchMove}
              onTouchEnd={handleTouchEnd}
            >
              <img
                src={preview}
                alt="preview"
                draggable={false}
                style={{
                  width: "100%",
                  height: "100%",
                  objectFit: "contain",
                  transform: `scale(${imageTransform.scale}) translate(${imageTransform.translateX / imageTransform.scale}px, ${imageTransform.translateY / imageTransform.scale}px)`,
                  transition: isDragging ? "none" : "transform 0.1s ease",
                  userSelect: "none",
                }}
              />

              {/* 🆕 編集モード表示 */}
              {isEditMode && (
                <div
                  style={{
                    position: "absolute",
                    top: "10px",
                    left: "50%",
                    transform: "translateX(-50%)",
                    backgroundColor: "rgba(76, 175, 80, 0.9)",
                    color: "white",
                    padding: "6px 16px",
                    borderRadius: "20px",
                    fontSize: "13px",
                    fontWeight: "700",
                    display: "flex",
                    alignItems: "center",
                    gap: "6px",
                    boxShadow: "0 2px 8px rgba(0,0,0,0.3)",
                  }}
                >
                  ✋ ドラッグ＆ピンチで調整
                </div>
              )}
            </div>

            {/* 🆕 編集ツールバー */}
            <div
              style={{
                display: "flex",
                justifyContent: "center",
                gap: "12px",
                marginTop: "12px",
              }}
            >
              {/* 🆕 位置調整 / 確定ボタン */}
              <button
                onClick={() => setIsEditMode(!isEditMode)}
                style={{
                  flex: 1,
                  padding: "12px 20px",
                  backgroundColor: isEditMode ? "#4CAF50" : "white",
                  border: `2px solid ${isEditMode ? "#4CAF50" : "#E53935"}`,
                  borderRadius: "12px",
                  color: isEditMode ? "white" : "#E53935",
                  fontWeight: "700",
                  fontSize: "15px",
                  cursor: "pointer",
                  boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
                  transition: "all 0.2s ease",
                }}
              >
                {isEditMode ? "✓ 確定" : "📐 位置調整"}
              </button>

              {/* 変更ボタン */}
              <label
                htmlFor="file-upload-change"
                style={{
                  flex: 1,
                  padding: "12px 20px",
                  backgroundColor: "#666",
                  border: "none",
                  borderRadius: "12px",
                  color: "white",
                  fontWeight: "700",
                  fontSize: "15px",
                  cursor: "pointer",
                  boxShadow: "0 2px 8px rgba(0,0,0,0.2)",
                  textAlign: "center",
                  transition: "all 0.2s ease",
                }}
              >
                🔄 変更
              </label>
              <input
                id="file-upload-change"
                type="file"
                accept="image/*"
                onChange={handleFileSelect}
                style={{ display: "none" }}
              />
            </div>

            {/* 🆕 説明文 */}
            <p
              style={{
                textAlign: "center",
                fontSize: "12px",
                color: isEditMode ? "#4CAF50" : "#999",
                marginTop: "8px",
                fontWeight: isEditMode ? "700" : "400",
              }}
            >
              {isEditMode
                ? "1本指でドラッグ、2本指でピンチズーム"
                : "位置調整ボタンで編集開始"}
            </p>
          </div>
        </>
      )}

      {/* カテゴリー選択 */}
      {file && (
        <div style={{ width: "100%", maxWidth: "350px", marginBottom: "16px" }}>
          <p
            style={{
              fontSize: "13px",
              fontWeight: "700",
              color: "#666",
              marginBottom: "10px",
              marginTop: "0",
            }}
          >
            カテゴリー
          </p>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(4, 1fr)",
              gap: "8px",
            }}
          >
            {categories.map((cat) => (
              <button
                key={cat.name}
                onClick={() => setCategory(cat.name)}
                style={{
                  padding: "10px 8px",
                  borderRadius: "12px",
                  border: category === cat.name ? `3px solid ${cat.color}` : "2px solid #e0e0e0",
                  backgroundColor: category === cat.name ? `${cat.color}20` : "white",
                  cursor: "pointer",
                  transition: "all 0.2s ease",
                  fontSize: "12px",
                  fontWeight: "700",
                  color: category === cat.name ? cat.color : "#666",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: "4px",
                }}
              >
                <span style={{ fontSize: "22px" }}>{cat.icon}</span>
                <span>{cat.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 位置情報表示 */}
      {isLoading && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            color: "#666",
            fontSize: "14px",
            marginBottom: "12px",
          }}
        >
          <div
            style={{
              width: "18px",
              height: "18px",
              border: "3px solid #f3f3f3",
              borderTop: "3px solid #E53935",
              borderRadius: "50%",
              animation: "spin 1s linear infinite",
            }}
          />
          位置情報を取得中...
        </div>
      )}

      {location && !isLoading && (
        <div
          style={{
            backgroundColor: "#f5f5f5",
            borderRadius: "14px",
            padding: "12px",
            width: "100%",
            maxWidth: "350px",
            marginBottom: "16px",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              marginBottom: "6px",
            }}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#E53935"
              strokeWidth="2.5"
            >
              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
              <circle cx="12" cy="10" r="3" />
            </svg>
            <span
              style={{
                fontSize: "14px",
                fontWeight: "700",
                color: "#333",
              }}
            >
              {address || "場所を取得中..."}
            </span>
          </div>
          <p
            style={{
              fontSize: "12px",
              color: "#888",
              margin: 0,
              lineHeight: "1.4",
            }}
          >
            緯度: {location.lat.toFixed(6)}
            <br />
            経度: {location.lng.toFixed(6)}
          </p>
        </div>
      )}

      {/* 保存ボタン */}
      {file && location && !isLoading && (
        <button
          onClick={handleConfirm}
          onTouchStart={(e) => {
            e.currentTarget.style.transform = "scale(0.97)";
          }}
          onTouchEnd={(e) => {
            e.currentTarget.style.transform = "scale(1)";
          }}
          style={{
            width: "100%",
            maxWidth: "350px",
            padding: "16px",
            backgroundColor: "#E53935",
            color: "white",
            border: "none",
            borderRadius: "14px",
            fontSize: "16px",
            fontWeight: "700",
            cursor: "pointer",
            boxShadow: "0 6px 16px rgba(229, 57, 53, 0.5)",
            transition: "all 0.2s ease",
          }}
        >
          マップに追加
        </button>
      )}

      <style>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}

export default UploadPhoto;