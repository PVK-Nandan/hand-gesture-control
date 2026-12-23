# 🤚 AirControl AI — Hand Gesture Laptop Control

**Control your laptop with your hands. No mouse. No touch.**

![Status](https://img.shields.io/badge/status-live-brightgreen)
![Tech](https://img.shields.io/badge/MediaPipe-Hands-blue)
![Tech](https://img.shields.io/badge/JavaScript-vanilla-yellow)
![License](https://img.shields.io/badge/use-educational-lightgrey)

### 🚀 Live Demo
👉 **https://pvk-nandan.github.io/hand-gesture-control/**

Open the link → **Start Camera** → allow permission → raise your hand.
No camera handy? Hit **Demo Mode** to preview with synthetic hands.

---

## ✨ Features

| Mode | What it does | Gesture |
|---|---|---|
| 🧵 **Elastic Strings** | Glowing threads stretch between your fingertips with slack, sag, tension colours and spark bursts on fingertip touch | Raise **both hands** |
| 🖱️ **Virtual Mouse** | Index fingertip becomes the cursor, pinch registers a click with a ripple, two fingers show scroll mode | ☝️ point · 🤏 pinch = click |
| 📊 **Presentation** | Built-in 5-slide deck controlled by hand swipes | ✋ swipe left = next, right = back |
| 🔊 **Volume** | Thumb–index distance maps to a live 0–100 volume bar | 🤏 close = quiet, spread = loud |
| ✍️ **Air Drawing** | Draw neon trails in the air, 4 colours | ☝️ draw · ✋ open palm erases |
| ✋ **Gesture HUD** | Live gesture label, hand count and FPS | Palm · Fist · Peace · Thumbs-up · Pointing · Pinch |

Everything runs **100% client-side** — no backend, no API keys, no data leaves your browser.

## 🛠️ Tech Stack

- **Google MediaPipe Hands** — 21 hand landmarks per hand, up to 2 hands, real time
- **Vanilla JavaScript + Canvas 2D** — glow rendering, elastic-string physics, particles
- **HTML5 + CSS3** — dark futuristic UI (electric violet / cyber blue)
- **GitHub Pages** — static hosting

## 🔄 How It Works

```
Webcam frame
    │
    ▼
MediaPipe Hands ──► 21 landmarks × 2 hands (x, y, z)
    │
    ▼
Gesture engine ──► finger extension + pinch distance
    │              (palm / fist / peace / thumbs-up / pointing / pinch)
    ▼
Mode controller ──► strings · mouse · slides · volume · drawing
    │
    ▼
Canvas overlay ──► glowing skeleton, threads, cursor, HUD @ ~30–60 FPS
```

## ▶️ Run Locally

Camera access needs `localhost` or HTTPS:

```bash
git clone https://github.com/PVK-Nandan/hand-gesture-control.git
cd hand-gesture-control
python3 -m http.server 8000
# open http://localhost:8000 → Start Camera
```

## 🖐️ Gestures Guide

| Gesture | How | Used for |
|---|---|---|
| ✋ Open Palm | All fingers up | Erase drawing · swipe slides |
| ✊ Fist | All fingers folded | HUD recognition |
| ✌️ Peace | Index + middle up | Scroll indicator (mouse mode) |
| 👍 Thumbs Up | Thumb up, fingers folded | HUD recognition |
| ☝️ Pointing | Index finger only | Move cursor · draw |
| 🤏 Pinch | Thumb + index touching | Click · volume control |

## 💡 Tips for Best Tracking

- Good front lighting, plain background
- Keep hands 40–80 cm from the webcam, fully in frame
- Elastic Strings mode needs **both** hands visible

## 🙏 Credits

- Elastic-strings concept inspired by the open-source
  [Harsha238/neural-cradle](https://github.com/Harsha238/neural-cradle)
  (MediaPipe Hands + p5.js string art, educational use) — reimplemented and
  extended here with mouse, presentation, volume and drawing controllers.
- Hand tracking by [Google MediaPipe](https://developers.google.com/mediapipe).

## 👨‍💻 Author

**Pakki V.K Nandan** — AI/ML Engineer @ Medoc Health
GenAI · RAG · Computer Vision · MLOps

- GitHub: [@PVK-Nandan](https://github.com/PVK-Nandan)
- LinkedIn: [pakki-v-k-nandan](https://www.linkedin.com/in/pakki-v-k-nandan-01639b253)

⭐ Star the repo if you liked controlling your laptop with thin air!
