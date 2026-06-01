# 🎙️ AI Interview Simulation Engine
### Hack2Hire Hackathon Submission

An AI-powered mock interview platform that simulates real-world interviews with adaptive questioning, live video/audio, and intelligent performance evaluation.

---

## 🚀 Live Demo
> [Add your hosted link here if you deploy]

---

## 📹 Demo Video
> [Paste your screen recording link here — Google Drive / YouTube]

---

## ✨ Features
- 📄 Resume & JD upload (PDF/DOCX) with AI-powered fit analysis
- 🎯 55+ personalized questions generated from your resume
- 🎥 Live camera + microphone feed during interview
- 🧠 Real-time speech-to-text transcription
- 📊 Composure score (filler words, WPM, pause detection)
- ⚡ Adaptive difficulty (adjusts every 3 answers)
- 🤖 AI follow-up questions based on your answers
- ⚠️ Smart interview termination with recovery plan
- 📈 Results: readiness score, skill breakdown, percentile ranking
- 📄 Downloadable PDF report + session recording (.webm)

---

## 🛠️ Tech Stack
- React.js
- Anthropic Claude API (claude-sonnet-4-20250514)
- Web Speech API (live transcription)
- MediaRecorder API (session recording)
- PDF.js + JSZip (resume parsing)
- jsPDF (report generation)

---

## ⚙️ Setup & Run

1. Clone the repo
\`\`\`bash
git clone https://github.com/YOURUSERNAME/ai-interview-engine.git
cd ai-interview-engine
\`\`\`

2. Install dependencies
\`\`\`bash
npm install
\`\`\`

3. Add your API key — create a `.env` file:
\`\`\`
REACT_APP_ANTHROPIC_API_KEY=your_key_here
\`\`\`

4. Start the app
\`\`\`bash
npm start
\`\`\`

---

## 🧠 How It Works

1. Upload resume (PDF/DOCX) + paste job description
2. AI analyzes resume-JD fit with radar score
3. Claude generates 50-60 personalized questions
4. Live interview begins with camera + mic
5. Speech transcribed in real-time into answer box
6. Each answer scored on accuracy, clarity, depth, relevance, time
7. Difficulty adapts every 3 questions automatically
8. AI asks follow-up questions based on your answers
9. Final readiness score + PDF report generated

---

## 📊 Evaluation Criteria Met

| Criteria | Implementation |
|---|---|
| AI-powered simulation | Claude API for questions + scoring |
| Resume & JD analysis | PDF/DOCX parsing + fit score |
| Adaptive difficulty | Auto-adjusts every 3 answers |
| Time-aware evaluation | Per-question timer + overtime penalty |
| Termination logic | Early exit if rolling avg < threshold |
| Explainable scoring | 5-dimension weighted score breakdown |
| Readiness framework | Score + label + percentile + PDF report |

---

## 👤 Built By
**[Your Name]** — Hack2Hire 2026