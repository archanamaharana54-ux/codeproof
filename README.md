# CodeProof

Write code, then prove you understand it.

**Live demo:** https://codeproof-e8wl.onrender.com

## Features
- Live coding interviews with a shared editor and chat
- Multiple questions with a time limit for each
- JavaScript, Python, C++ and Java
- AI hints, adaptive follow-ups and what-if challenges
- Bug-fix round and understanding score
- Voice explanation and Big-O check
- Hidden tests, replay, analytics and PDF report

## Tech stack
React, Vite, Node.js, Express, Socket.IO, Gemini API, Wandbox

## Run locally
```bash
cd server && npm install && npm start
cd client && npm install && npm run dev
```
For AI features, copy `server/.env.example` to `server/.env` and add `GEMINI_API_KEY`.

## Limitations
- Data is stored in a JSON file and is lost when the free server restarts
- AI scores are estimates, not proof
- Python, C++ and Java depend on the external Wandbox service