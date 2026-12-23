# CodeProof
Real-time coding interview platform (React, Node.js, Socket.IO).

1. Terminal 1: `cd server`, `npm install`, `npm start`
2. Terminal 2: `cd client`, `npm install`, `npm run dev`
3. Open http://localhost:5173. Interviewers sign up and create interviews; candidates join with the invite link.

AI features (hints, follow-ups, scorecard): copy `server/.env.example` to `server/.env` and add a free Gemini key.

Limits: Python/C++/Java run directly on this computer (local practice only). Data is stored in `server/data.json`.
