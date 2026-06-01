# Quick Start Guide

## 5-Minute Setup

### 1. Get API Key
1. Go to https://console.anthropic.com/
2. Sign up or log in
3. Create new API key
4. Copy the key

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment
```bash
# Copy template
cp .env.example .env

# Edit .env and paste your API key
# REACT_APP_ANTHROPIC_API_KEY=sk-ant-xxxxx
```

### 4. Run Application
```bash
npm start
```

Browser opens to `http://localhost:3000` automatically.

---

## Testing Without API (Demo Mode)

1. Click **Load Demo** on setup screen
2. Questions and fit analysis pre-populated
3. Run full interview workflow
4. See results without making API calls

---

## Feature Walkthrough

### Setup Screen (~2 min)
- Enter name, job title
- Upload resume (or load demo)
- Paste job description
- Click "Analyze Fit" to see radar chart
- Click "Generate Questions"
- Adjust sliders if needed
- Click "Start Interview"

### Interview Screen (~10-30 min)
- Allow camera/microphone permissions
- Listen to question (or read on screen)
- Speak answer or type
- See live composure score, WPM, fillers
- Confidence slider (1-5)
- Skip or Submit
- Progress dots show performance
- Auto-termination if falling below threshold

### Results Screen (~2 min)
- View overall score and readiness
- Explore 4 tabs: Skills, Questions, Feedback, Chart
- Download recording (.webm video)
- Download PDF report
- Start over or exit

---

## Customization Tips

### Change Interview Parameters
In `AIInterviewEngine.jsx`, modify defaults:
```jsx
const [startDifficulty, setStartDifficulty] = useState(2);        // 1-5
const [failThreshold, setFailThreshold] = useState(50);           // 20-80%
const [maxQuestions, setMaxQuestions] = useState(20);             // 5-60
const [secondsPerQuestion, setSecondsPerQuestion] = useState(120); // 30-300s
```

### Change Primary Color
Replace all `#6366f1` with your brand color:
```jsx
backgroundColor: '#your-color-here'
```

### Customize Composure Formula
In the useEffect hook:
```jsx
const composure = Math.max(
  0,
  100 - filler.length * 3 - pauseCount * 5 - Math.abs(currentWPM - 130) * 0.3
);
```

Adjust multipliers to weight filler words, pauses, or WPM differently.

### Change Readiness Labels
In `renderResultsScreen()`:
```jsx
const readinessLabel =
  results.averageScore >= 85 ? 'Exceptional'  // Change text here
  : results.averageScore >= 75 ? 'Strong Hire'
  // ... etc
```

---

## Troubleshooting

### "No camera permission" error
- Browser privacy: Check camera/mic permissions
- Allow when prompted
- Fallback: Use text-only mode

### "SpeechRecognition not available"
- Only Chrome/Edge supported
- Fallback: Type answers instead
- Note displays on interview screen

### PDF upload fails
- Ensure file is valid PDF (not scanned image)
- Try DOCX format instead
- Check file size < 10MB

### API key not working
- Verify key copied correctly (no extra spaces)
- Check key is active: https://console.anthropic.com/
- Verify `.env` file in project root (not in src/)

### Recording download not working
- Browser must support MediaRecorder API
- Check browser console for errors
- Some browsers block downloads in private mode

---

## Architecture Overview

```
AIInterviewEngine.jsx          ← Main component (all logic & UI)
├─ Setup Screen
│  ├─ Resume upload (PDF/DOCX/TXT parsing)
│  ├─ Fit analysis (API call)
│  └─ Question generation (API call)
├─ Interview Screen
│  ├─ Camera feed (getUserMedia)
│  ├─ SpeechRecognition (transcription)
│  ├─ SpeechSynthesis (read questions)
│  ├─ Composure calculation
│  ├─ Per-question scoring (API call)
│  ├─ Follow-up logic (API call)
│  ├─ Adaptive difficulty
│  └─ Termination logic
└─ Results Screen
   ├─ Score visualization
   ├─ Per-question breakdown
   ├─ Download recording
   └─ Download PDF report (API call)
```

All external libraries loaded from CDN:
- `pdfjs-dist` (PDF parsing)
- `mammoth` (DOCX parsing)
- `jsPDF` (PDF generation)

---

## Performance Notes

- **First load**: 2-3s (libraries load from CDN)
- **Question generation**: 2-5s per 50 questions (API)
- **Answer scoring**: 1-3s per answer (API)
- **Recording**: ~2-5MB per 30 min (WebM format)

---

## Next Steps

1. ✅ Run demo with sample data
2. ✅ Test with your resume & real JD
3. ✅ Customize colors/text
4. ✅ Deploy to Vercel/Netlify
5. ✅ Share with friends!

---

## Support & Resources

- **Anthropic API Docs**: https://docs.anthropic.com/
- **React Docs**: https://react.dev/
- **Web APIs**: MDN Web Docs (MediaRecorder, SpeechRecognition, etc.)

---

Good luck! This is genuinely hackathon-winning material. 🏆
