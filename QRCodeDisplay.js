import React, { useRef } from "react";
import { QRCodeSVG } from "qrcode.react";

function QRCodeDisplay({ onClose, currentUser, isDark = false }) {
  const qrRef = useRef(null);

  // QRコードを画像として保存
  const handleDownload = () => {
    const svg = qrRef.current.querySelector("svg");
    if (!svg) return;

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    const svgData = new XMLSerializer().serializeToString(svg);
    const img = new Image();

    img.onload = () => {
      // 余白を含めたサイズ設定
      const padding = 40;
      canvas.width = img.width + padding * 2;
      canvas.height = img.height + padding * 2;

      // 白背景
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // QRコードを中央に描画
      ctx.drawImage(img, padding, padding);

      // PNG画像として保存
      canvas.toBlob((blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `BikePinMap_QR_${Date.now()}.png`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      });
    };

    img.src = "data:image/svg+xml;base64," + btoa(unescape(encodeURIComponent(svgData)));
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
        animation: "fadeIn 0.3s ease",
      }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundColor: isDark ? "#1c1c1e" : "white",
          borderRadius: "20px",
          padding: "30px",
          textAlign: "center",
          maxWidth: "350px",
          width: "90%",
          boxShadow: "0 10px 40px rgba(0,0,0,0.3)",
          animation: "slideUp 0.3s ease",
        }}
      >
        {/* ヘッダー */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "20px",
          }}
        >
          <h3
            style={{
              margin: 0,
              fontSize: "18px",
              fontWeight: "700",
              color: isDark ? "white" : "#333",
            }}
          >
            📱 自分のQRコード
          </h3>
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

        {/* QRコード */}
        <div
          ref={qrRef}
          style={{
            padding: "20px",
            backgroundColor: "white",
            borderRadius: "12px",
            display: "inline-block",
            marginBottom: "20px",
          }}
        >
          <QRCodeSVG value={currentUser.uid} size={220} level="H" />
        </div>

        {/* 説明テキスト */}
        <p
          style={{
            fontSize: "13px",
            color: isDark ? "#8e8e93" : "#666",
            marginBottom: "20px",
            lineHeight: "1.5",
          }}
        >
          友達にこのQRコードをスキャンしてもらうと、
          <br />
          フレンド追加できます
        </p>

        {/* ボタン */}
        <div style={{ display: "flex", gap: "10px" }}>
          <button
            onClick={handleDownload}
            style={{
              flex: 1,
              padding: "14px",
              backgroundColor: "#667eea",
              color: "white",
              border: "none",
              borderRadius: "12px",
              cursor: "pointer",
              fontWeight: "600",
              fontSize: "15px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "6px",
              transition: "background-color 0.2s",
            }}
            onMouseEnter={(e) => (e.target.style.backgroundColor = "#5568d3")}
            onMouseLeave={(e) => (e.target.style.backgroundColor = "#667eea")}
          >
            💾 保存
          </button>
          <button
            onClick={onClose}
            style={{
              flex: 1,
              padding: "14px",
              backgroundColor: isDark ? "#48484a" : "#e0e0e0",
              color: isDark ? "white" : "#333",
              border: "none",
              borderRadius: "12px",
              cursor: "pointer",
              fontWeight: "600",
              fontSize: "15px",
              transition: "background-color 0.2s",
            }}
            onMouseEnter={(e) => {
              e.target.style.backgroundColor = isDark ? "#5a5a5c" : "#d0d0d0";
            }}
            onMouseLeave={(e) => {
              e.target.style.backgroundColor = isDark ? "#48484a" : "#e0e0e0";
            }}
          >
            閉じる
          </button>
        </div>

        {/* 補足 */}
        <p
          style={{
            fontSize: "12px",
            color: isDark ? "#8e8e93" : "#999",
            marginTop: "15px",
            lineHeight: "1.4",
          }}
        >
          保存した画像をLINEなどで送信して、
          <br />
          遠くの友達もフレンド追加できます
        </p>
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
      `}</style>
    </div>
  );
}

export default QRCodeDisplay;