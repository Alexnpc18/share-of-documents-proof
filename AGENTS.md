# AGENTS.md

## Stack

Vanilla JS app for sharing files over WiFi via WebRTC. No build step, no dependencies, no package manager, no tests.

## Project structure

```
view/index.html          — single-page HTML entrypoint (open this)
models/style.css         — all styles
mecanismo/logica.js      — WebRTC logic (SDP offer/answer, file transfer)
```

## How to run

Serve with any local HTTP server (WebRTC + file input require HTTP, not `file://`):

```sh
python3 -m http.server 8080
# then open http://localhost:8080/view/index.html
```

Both devices must be on the same WiFi. The app uses Google public STUN servers (`stun:stun.l.google.com:19302`).

## Connection flow (manual SDP exchange)

1. **Initiator** clicks "Quiero ENVIAR archivos" → copy the generated offer
2. **Receiver** clicks "Quiero RECIBIR archivos" → paste the offer → copy the answer
3. **Initiator** pastes the answer → connection established → send file

## Codebase notes

- All UI text is in Spanish
- No framework, no bundler, no type checking
- Adding WebSocket signaling server would be the natural next step to automate the SDP exchange
