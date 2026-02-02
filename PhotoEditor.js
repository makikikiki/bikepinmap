import React, { useState, useRef, useEffect } from "react";
import { db } from "./firebase";
import { collection, getDocs, doc, updateDoc } from "firebase/firestore";

function PhotoEditor({ pin, onClose, onSaved }) {
  const [category, setCategory] = useState(pin.category || "スポット");
  const [imageTransform, setImageTransform] = useState(
    pin.imageTransform || { scale: 1, translateX: 0, translateY: 0 }
  );
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [isSaving, setIsSaving] = useState(false);
  const imageContainerRef = useRef(null);

  useEffect(() => {
    const container = imageContainerRef.current;
    if (!container) return;

    const handleTouchMove = (e) => {
      if (!isDragging) return;
      e.preventDefault();
      const touch = e.touches[0];
      setImageTransform(prev => ({
        ...prev,
        translateX: touch.clientX - dragStart.x,
        translateY: touch.clientY - dragStart.y,
      }));
    };

    container.addEventListener('touchmove', handleTouchMove, { passive: false });

    return () => {
      container.removeEventListener('touchmove', handleTouchMove);
    };
  }, [isDragging, dragStart]);

  const categories = [
    { name: "スポット", icon: "📍", color: "#E53935" },
    { name: "食事", icon: "🍜", color: "#FF9800" },
    { name: "ガソスタ", icon: "⛽", color: "#FFC107" },
    { name: "その他", icon: "⭐", color: "#5C6BC0" }
  ];

  const handleZoomIn = () => {
    setImageTransform(prev => ({
      ...prev,
      scale: Math.min(prev.scale + 0.2, 3)
    }));
  };

  const handleZoomOut = () => {
    setImageTransform(prev => ({
      ...prev,
      scale: Math.max(prev.scale - 0.2, 0.5)
    }));
  };

  const handleReset = () => {
    setImageTransform({ scale: 1, translateX: 0, translateY: 0 });
  };

  const handleMouseDown = (e) => {
    e.preventDefault();
    setIsDragging(true);
    setDragStart({
      x: e.clientX - imageTransform.translateX,
      y: e.clientY - imageTransform.translateY,
    });
    document.body.style.overflow = 'hidden';
  };

  const handleTouchStart = (e) => {
    setIsDragging(true);
    const touch = e.touches[0];
    setDragStart({
      x: touch.clientX - imageTransform.translateX,
      y: touch.clientY - imageTransform.translateY,
    });
    document.body.style.overflow = 'hidden';
  };

  const handleMouseMove = (e) => {
    if (!isDragging) return;
    e.preventDefault();
    setImageTransform(prev => ({
      ...prev,
      translateX: e.clientX - dragStart.x,
      translateY: e.clientY - dragStart.y,
    }));
  };

  const handleMouseUp = () => {
    setIsDragging(false);
    document.body.style.overflow = '';
  };

  const handleSave = async () => {
    setIsSaving(true);

    try {
      const querySnapshot = await getDocs(collection(db, "photoPins"));
      const targetDoc = querySnapshot.docs.find(d => d.data().id === pin.id);

      if (targetDoc) {
        await updateDoc(doc(db, "photoPins", targetDoc.id), {
          category: category,
          imageTransform: imageTransform,
          updatedAt: new Date(),
        });

        console.log("写真を更新しました");
        if (onSaved) onSaved();
        onClose();
      } else {
        alert("ピンが見つかりませんでした");
      }
    } catch (error) {
      console.error("保存エラー:", error);
      alert("保存に失敗しました");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        width: "100vw",
        height: "100vh",
        backgroundColor: "rgba(0, 0, 0, 0.8)",
        zIndex: 3000,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "0",
        overflow: "hidden",
      }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundColor: "white",
          borderRadius: "20px",
          width: "90%",
          maxWidth: "400px",
          maxHeight: "90vh",
          overflowY: "auto",
          padding: "20px",
          margin: "0 auto",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "20px",
          }}
        >
          <h2 style={{ margin: 0, fontSize: "18px", fontWeight: "700", color: "#333" }}>
            ✏️ 写真を編集
          </h2>
          <button
            onClick={onClose}
            style={{
              background: "transparent",
              border: "none",
              fontSize: "24px",
              cursor: "pointer",
              color: "#666",
            }}
          >
            ✖
          </button>
        </div>

        <div
          style={{
            position: "relative",
            width: "100%",
            marginBottom: "16px",
          }}
        >
          <div
            ref={imageContainerRef}
            style={{
              position: "relative",
              width: "100%",
              height: "280px",
              borderRadius: "16px",
              overflow: "hidden",
              border: "4px solid #E53935",
              backgroundColor: "#f5f5f5",
              cursor: isDragging ? "grabbing" : "grab",
              touchAction: "none",
            }}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleMouseUp}
          >
            <img
              src={pin.image}
              alt="edit"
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
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "center",
              gap: "10px",
              marginTop: "12px",
            }}
          >
            <button
              onClick={handleZoomOut}
              style={{
                padding: "10px 16px",
                backgroundColor: "white",
                border: "2px solid #E53935",
                borderRadius: "10px",
                color: "#E53935",
                fontWeight: "700",
                fontSize: "18px",
                cursor: "pointer",
                boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
              }}
            >
              ➖
            </button>
            <button
              onClick={handleZoomIn}
              style={{
                padding: "10px 16px",
                backgroundColor: "white",
                border: "2px solid #E53935",
                borderRadius: "10px",
                color: "#E53935",
                fontWeight: "700",
                fontSize: "18px",
                cursor: "pointer",
                boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
              }}
            >
              ➕
            </button>
            <button
              onClick={handleReset}
              style={{
                padding: "10px 16px",
                backgroundColor: "white",
                border: "2px solid #999",
                borderRadius: "10px",
                color: "#666",
                fontWeight: "700",
                fontSize: "13px",
                cursor: "pointer",
                boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
              }}
            >
              リセット
            </button>
          </div>

          <p
            style={{
              textAlign: "center",
              fontSize: "12px",
              color: "#999",
              marginTop: "8px",
            }}
          >
            ドラッグで位置調整、ボタンでズーム
          </p>
        </div>

        <div style={{ marginBottom: "20px" }}>
          <p
            style={{
              fontSize: "13px",
              fontWeight: "700",
              color: "#666",
              marginBottom: "10px",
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

        <button
          onClick={handleSave}
          disabled={isSaving}
          style={{
            width: "100%",
            padding: "14px",
            backgroundColor: isSaving ? "#ccc" : "#E53935",
            color: "white",
            border: "none",
            borderRadius: "12px",
            fontSize: "16px",
            fontWeight: "700",
            cursor: isSaving ? "not-allowed" : "pointer",
            boxShadow: isSaving ? "none" : "0 4px 12px rgba(229, 57, 53, 0.4)",
          }}
        >
          {isSaving ? "保存中..." : "保存"}
        </button>
      </div>
    </div>
  );
}

export default PhotoEditor;