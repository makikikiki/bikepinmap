import React, { useState, useRef } from "react";
import jsQR from "jsqr";

function QRCodeScanner({ onClose, onScanSuccess }) {
  const [activeTab, setActiveTab] = useState("camera");
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState("");
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const scanIntervalRef = useRef(null);

  // カメラを起動（外カメラ優先）
  const startCamera = async () => {
    try {
      setError("");
      setScanning(true);

      // カメラの制約設定（外カメラを優先）
      const constraints = {
        video: {
          facingMode: { ideal: "environment" }, // 外カメラ（リアカメラ）を優先
          width: { ideal: 1280 },
          height: { ideal: 1280 },
        },
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();

        // スキャン開始
        scanIntervalRef.current = setInterval(scanQRCode, 300);
      }
    } catch (err) {
      console.error("カメラ起動エラー:", err);
      setError("カメラにアクセスできませんでした");
      setScanning(false);
    }
  };

  // カメラを停止
  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (scanIntervalRef.current) {
      clearInterval(scanIntervalRef.current);
      scanIntervalRef.current = null;
    }
    setScanning(false);
  };

  // QRコードをスキャン
  const scanQRCode = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;

    if (!video || !canvas || video.readyState !== video.HAVE_ENOUGH_DATA) {
      return;
    }

    const ctx = canvas.getContext("2d");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const code = jsQR(imageData.data, imageData.width, imageData.height);

    if (code) {
      stopCamera();
      onScanSuccess(code.data);
    }
  };

  // 画像からQRコードを読み取り
  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = canvasRef.current;
        const ctx = canvas.getContext("2d");

        canvas.width = img.width;
        canvas.height = img.height;
        ctx.drawImage(img, 0, 0);

        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height);

        if (code) {
          onScanSuccess(code.data);
        } else {
          setError("QRコードが見つかりませんでした");
        }
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  };

  // タブ切り替え
  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setError("");
    if (tab === "image") {
      stopCamera();
    }
  };

  // コンポーネントのクリーンアップ
  React.useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        width: "100vw",
        height: "100vh",
        backgroundColor: "rgba(0, 0, 0, 0.9)",
        zIndex: 3000,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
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
          overflow: "hidden",
          boxShadow: "0 10px 40px rgba(0,0,0,0.5)",
        }}
      >
        {/* ヘッダー */}
        <div
          style={{
            padding: "20px",
            borderBottom: "1px solid #eee",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <h3 style={{ margin: 0, fontSize: "18px", fontWeight: "700" }}>
            📱 QRコードスキャン
          </h3>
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

        {/* タブ */}
        <div
          style={{
            display: "flex",
            borderBottom: "1px solid #eee",
          }}
        >
          <button
            onClick={() => handleTabChange("camera")}
            style={{
              flex: 1,
              padding: "12px",
              backgroundColor: activeTab === "camera" ? "#667eea" : "transparent",
              color: activeTab === "camera" ? "white" : "#666",
              border: "none",
              cursor: "pointer",
              fontSize: "14px",
              fontWeight: "600",
              transition: "all 0.2s",
            }}
          >
            📷 カメラ
          </button>
          <button
            onClick={() => handleTabChange("image")}
            style={{
              flex: 1,
              padding: "12px",
              backgroundColor: activeTab === "image" ? "#667eea" : "transparent",
              color: activeTab === "image" ? "white" : "#666",
              border: "none",
              cursor: "pointer",
              fontSize: "14px",
              fontWeight: "600",
              transition: "all 0.2s",
            }}
          >
            🖼️ 画像
          </button>
        </div>

        {/* コンテンツ */}
        <div style={{ padding: "20px" }}>
          {activeTab === "camera" ? (
            <div>
              {/* カメラビュー（正方形） */}
              <div
                style={{
                  width: "100%",
                  aspectRatio: "1 / 1", // 正方形
                  backgroundColor: "#000",
                  borderRadius: "12px",
                  overflow: "hidden",
                  marginBottom: "20px",
                  position: "relative",
                }}
              >
                <video
                  ref={videoRef}
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                  }}
                  playsInline
                  muted
                />
                <canvas ref={canvasRef} style={{ display: "none" }} />

                {/* スキャンガイド */}
                {scanning && (
                  <div
                    style={{
                      position: "absolute",
                      top: "50%",
                      left: "50%",
                      transform: "translate(-50%, -50%)",
                      width: "70%",
                      height: "70%",
                      border: "3px solid #667eea",
                      borderRadius: "12px",
                      boxShadow: "0 0 0 9999px rgba(0, 0, 0, 0.5)",
                    }}
                  />
                )}
              </div>

              {/* エラー表示 */}
              {error && (
                <p
                  style={{
                    color: "#dc3545",
                    fontSize: "14px",
                    textAlign: "center",
                    marginBottom: "15px",
                  }}
                >
                  {error}
                </p>
              )}

              {/* カメラ操作ボタン */}
              {!scanning ? (
                <button
                  onClick={startCamera}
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
                  }}
                >
                  📷 カメラを起動
                </button>
              ) : (
                <button
                  onClick={stopCamera}
                  style={{
                    width: "100%",
                    padding: "14px",
                    backgroundColor: "#dc3545",
                    color: "white",
                    border: "none",
                    borderRadius: "12px",
                    fontSize: "15px",
                    fontWeight: "600",
                    cursor: "pointer",
                  }}
                >
                  ⏹️ カメラを停止
                </button>
              )}

              <p
                style={{
                  fontSize: "12px",
                  color: "#999",
                  textAlign: "center",
                  marginTop: "15px",
                }}
              >
                QRコードをカメラに映してください
              </p>
            </div>
          ) : (
            <div>
              {/* 画像アップロード */}
              <div
                style={{
                  width: "100%",
                  aspectRatio: "1 / 1", // 正方形
                  backgroundColor: "#f5f5f5",
                  borderRadius: "12px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  marginBottom: "20px",
                  border: "2px dashed #ddd",
                }}
              >
                <div style={{ textAlign: "center" }}>
                  <span style={{ fontSize: "48px" }}>📸</span>
                  <p style={{ margin: "10px 0 0 0", color: "#999", fontSize: "14px" }}>
                    画像を選択
                  </p>
                </div>
              </div>

              {/* エラー表示 */}
              {error && (
                <p
                  style={{
                    color: "#dc3545",
                    fontSize: "14px",
                    textAlign: "center",
                    marginBottom: "15px",
                  }}
                >
                  {error}
                </p>
              )}

              {/* 画像選択ボタン */}
              <label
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
                  display: "block",
                  textAlign: "center",
                }}
              >
                🖼️ 画像を選択
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  style={{ display: "none" }}
                />
              </label>

              <p
                style={{
                  fontSize: "12px",
                  color: "#999",
                  textAlign: "center",
                  marginTop: "15px",
                }}
              >
                QRコードが写っている画像を選択してください
              </p>
              <canvas ref={canvasRef} style={{ display: "none" }} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default QRCodeScanner;