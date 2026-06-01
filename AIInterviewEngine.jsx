import React, { useState, useRef, useEffect } from 'react';

const AIInterviewEngine = ({ anthropicApiKey = '' }) => {
    console.log('KEY VALUE:', process.env.REACT_APP_ANTHROPIC_API_KEY);
alert('Key is: ' + process.env.REACT_APP_ANTHROPIC_API_KEY);

  // ============ ALL STATE AT TOP LEVEL (hooks rule fix) ============
  const [screen, setScreen] = useState('setup');
  const [name, setName] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [resume, setResume] = useState(null);
  const [resumeText, setResumeText] = useState('');
  const [jd, setJd] = useState('');
  const [fitData, setFitData] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [startDifficulty, setStartDifficulty] = useState(2);
  const [failThreshold, setFailThreshold] = useState(50);
  const [maxQuestions, setMaxQuestions] = useState(20);
  const [secondsPerQuestion, setSecondsPerQuestion] = useState(120);

  // Interview state
  const [currentQuestionIdx, setCurrentQuestionIdx] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [currentAnswer, setCurrentAnswer] = useState('');
  const [confidence, setConfidence] = useState(3);
  const [composureScore, setComposureScore] = useState(100);
  const [sessionTimer, setSessionTimer] = useState(0);
  const [questionTimer, setQuestionTimer] = useState(120);
  const [transcript, setTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [fillerWords, setFillerWords] = useState(0);
  const [wpm, setWpm] = useState(0);
  const [pauseCount, setPauseCount] = useState(0);
  const [micLevel, setMicLevel] = useState(0);
  const [cameraOn, setCameraOn] = useState(true);
  const [videoStream, setVideoStream] = useState(null);
  const [results, setResults] = useState(null);
  const [terminated, setTerminated] = useState(false);
  const [terminationData, setTerminationData] = useState(null);
  const [activeTab, setActiveTab] = useState('skills'); // FIXED: moved out of render function
  const [isLoading, setIsLoading] = useState(false);
  const [loadingMsg, setLoadingMsg] = useState('');
  const [apiError, setApiError] = useState('');

  // Refs
  const videoRef = useRef(null);
  const audioContextRef = useRef(null);
  const analyserRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const recordedChunksRef = useRef([]);
  const recognitionRef = useRef(null);
  const sessionTimerRef = useRef(null);
  const questionTimerRef = useRef(null);
  const lastSilenceTimeRef = useRef(Date.now());
  const wordCountRef = useRef(0);
  const answersRef = useRef([]);

  // Keep answersRef in sync with answers state
  useEffect(() => { answersRef.current = answers; }, [answers]);

  // ============ API CALL — FIXED WITH BROWSER ACCESS HEADER ============
  const callAnthropicAPI = async (prompt) => {
    try {
      const response = await fetch('/api/anthropic/v1/messages', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          model: 'claude-sonnet-4-20250514',
          max_tokens: 1000,
          messages: [{ role: 'user', content: prompt }],
        }),
      });
      const data = await response.json();
      if (data.error) {
        setApiError(`API Error: ${data.error.message}`);
        return null;
      }
      if (data.content && data.content[0]) {
        const text = data.content[0].text;
        const clean = text.replace(/```json|```/g, '').trim();
        try { return JSON.parse(clean); }
        catch { return text; }
      }
    } catch (err) {
      setApiError(`Error: ${err.message}`);
    }
    return null;
  };

  // ============ RESUME PARSING ============
  const extractTextFromDocx = async (file) => {
    if (!window.mammoth) {
      await new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = 'https://cdn.jsdelivr.net/npm/mammoth@1.4.20/mammoth.browser.min.js';
        s.onload = resolve;
        s.onerror = reject;
        document.head.appendChild(s);
      });
    }
    const arrayBuffer = await file.arrayBuffer();
    const result = await window.mammoth.extractRawText({ arrayBuffer });
    return result.value;
  };

  const handleResumeUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      let text = '';
      if (file.name.endsWith('.docx')) {
        text = await extractTextFromDocx(file);
      } else {
        text = await file.text();
      }
      setResumeText(text);
      setResume(file.name);
    } catch (err) {
      alert('Error reading resume. Try a .docx or .txt file.');
    }
  };

  // ============ SETUP ACTIONS ============
  const handleAnalyzeFit = async () => {
    if (!resumeText || !jd) { alert('Upload resume and enter JD first'); return; }
    setIsLoading(true);
    setLoadingMsg('Analyzing resume-JD fit...');
    const prompt = `Analyze resume-JD fit. Return ONLY valid JSON with no markdown:
{"fitScore":82,"dimensions":{"technicalSkills":90,"experienceLevel":80,"domainKnowledge":75,"softSkills":70,"keywordsMatch":85},"missingKeywords":["keyword1"],"matchedKeywords":["keyword2"],"fitSummary":"2-3 sentence summary"}

Resume: ${resumeText.slice(0, 1000)}
JD: ${jd.slice(0, 1000)}`;
    const data = await callAnthropicAPI(prompt);
    if (data?.fitScore !== undefined) setFitData(data);
    setIsLoading(false);
  };

  const handleGenerateQuestions = async () => {
    if (!resumeText || !jd) { alert('Upload resume and enter JD first'); return; }
    setIsLoading(true);
    setLoadingMsg('Generating personalized questions...');
    const prompt = `Generate ${maxQuestions} interview questions for this candidate. Return ONLY a valid JSON array with no markdown:
[{"text":"question text","type":"technical","difficulty":3}]

Types must be: technical, behavioral, conceptual, or scenario
Difficulty: 1-5 integer
Resume: ${resumeText.slice(0, 800)}
JD: ${jd.slice(0, 800)}`;
    const data = await callAnthropicAPI(prompt);
    if (Array.isArray(data) && data.length > 0) {
      setQuestions(data);
      setLoadingMsg(`✓ ${data.length} questions ready!`);
    } else {
      setLoadingMsg('Failed to generate. Try again.');
    }
    setIsLoading(false);
  };

  const handleLoadDemo = () => {
    setName('Devi Parvathy');
    setJobTitle('AI Developer');
    setResumeText('AI/ML engineer with Python, TensorFlow, PyTorch. Built NLP pipelines, deployed models on AWS. 3 years experience. React frontend skills.');
    setResume('demo-resume.txt');
    setJd('Looking for AI Analyst to develop and deploy ML models, work with data scientists, Python, cloud infrastructure.');
    setQuestions([
      { text: 'Explain the difference between supervised and unsupervised learning.', type: 'conceptual', difficulty: 2 },
      { text: 'How would you deploy a machine learning model to production at scale?', type: 'scenario', difficulty: 4 },
      { text: 'Describe a challenging ML project you worked on and how you solved it.', type: 'behavioral', difficulty: 3 },
      { text: 'What is gradient descent and how does it work?', type: 'technical', difficulty: 3 },
      { text: 'How do you handle class imbalance in a classification problem?', type: 'technical', difficulty: 4 },
    ]);
    setFitData({
      fitScore: 85,
      dimensions: { technicalSkills: 90, experienceLevel: 80, domainKnowledge: 85, softSkills: 75, keywordsMatch: 88 },
      matchedKeywords: ['Python', 'ML', 'AWS', 'NLP', 'TensorFlow'],
      missingKeywords: ['Kubernetes', 'Spark'],
      fitSummary: 'Strong technical fit for the AI Analyst role. Excellent ML and Python skills align well with JD requirements.',
    });
  };

  // ============ CAMERA & MIC SETUP ============
  useEffect(() => {
    if (screen !== 'interview') return;

    const init = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        setVideoStream(stream);
        if (videoRef.current) videoRef.current.srcObject = stream;

        const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        const analyser = audioCtx.createAnalyser();
        const source = audioCtx.createMediaStreamAudioSource(stream);
        source.connect(analyser);
        audioContextRef.current = audioCtx;
        analyserRef.current = analyser;

        const recorder = new MediaRecorder(stream);
        recordedChunksRef.current = [];
        recorder.ondataavailable = (e) => recordedChunksRef.current.push(e.data);
        mediaRecorderRef.current = recorder;
        recorder.start();

        const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (SR) {
          const rec = new SR();
          rec.continuous = true;
          rec.interimResults = true;
          rec.onresult = (event) => {
            let interim = '', final = '';
            for (let i = event.resultIndex; i < event.results.length; i++) {
              if (event.results[i].isFinal) final += event.results[i].transcript + ' ';
              else interim += event.results[i].transcript;
            }
            if (final) {
              setTranscript(p => p + final);
              wordCountRef.current += final.split(/\s+/).length;
            }
            setInterimTranscript(interim);
          };
          recognitionRef.current = rec;
          rec.start();
        }
      } catch (err) {
        console.error('Camera/mic error:', err);
        setCameraOn(false);
      }
    };

    init();
    return () => {
      if (videoStream) videoStream.getTracks().forEach(t => t.stop());
      mediaRecorderRef.current?.stop();
      recognitionRef.current?.stop();
    };
  }, [screen]);

  // Mic level animation
  useEffect(() => {
    if (!analyserRef.current) return;
    let rafId;
    const update = () => {
      const arr = new Uint8Array(analyserRef.current.frequencyBinCount);
      analyserRef.current.getByteFrequencyData(arr);
      setMicLevel((arr.reduce((a, b) => a + b, 0) / arr.length) / 255);
      rafId = requestAnimationFrame(update);
    };
    update();
    return () => cancelAnimationFrame(rafId);
  }, [screen]);

  // Session timer
  useEffect(() => {
    if (screen !== 'interview' || terminated) return;
    sessionTimerRef.current = setInterval(() => setSessionTimer(s => s + 1), 1000);
    return () => clearInterval(sessionTimerRef.current);
  }, [screen, terminated]);

  // Question timer
  useEffect(() => {
    if (screen !== 'interview' || terminated) return;
    setQuestionTimer(secondsPerQuestion);
    questionTimerRef.current = setInterval(() => {
      setQuestionTimer(t => {
        if (t <= 1) { handleSubmitAnswer(); return secondsPerQuestion; }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(questionTimerRef.current);
  }, [currentQuestionIdx, screen, terminated]);

  // Composure tracking
  useEffect(() => {
    if (screen !== 'interview') return;
    const fillers = (transcript + interimTranscript).match(/\b(um|uh|like|you know|basically|actually)\b/gi) || [];
    setFillerWords(fillers.length);
    const elapsed = Math.max(1, sessionTimer) / 60;
    const currWpm = Math.round((wordCountRef.current / elapsed));
    setWpm(currWpm);
    const composure = Math.max(0, 100 - fillers.length * 3 - pauseCount * 5 - Math.abs(currWpm - 130) * 0.3);
    setComposureScore(Math.round(composure));
  }, [transcript, interimTranscript, sessionTimer, screen]);

  // ============ SUBMIT ANSWER ============
  const handleSubmitAnswer = async () => {
    clearInterval(questionTimerRef.current);

    if (currentQuestionIdx >= questions.length) { finishInterview(); return; }

    const question = questions[currentQuestionIdx];
    const answerText = currentAnswer || transcript;

    const newAnswer = {
      questionIdx: currentQuestionIdx,
      text: question.text,
      type: question.type,
      difficulty: question.difficulty,
      answer: answerText,
      confidence,
      composure: composureScore,
      fillers: fillerWords,
      wpm,
      weightedScore: 0,
    };

    // Score via Claude
    setLoadingMsg('Evaluating answer...');
    const scorePrompt = `Score this interview answer. Return ONLY valid JSON with no markdown:
{"accuracy":75,"clarity":80,"depth":70,"relevance":85,"timeEfficiency":90,"passed":true,"keyStrengths":["strength1"],"improvements":["tip1"],"shortFeedback":"one sentence feedback"}

Question: ${question.text}
Answer: ${answerText.slice(0, 500) || '(no answer given)'}`;

    const scoreData = await callAnthropicAPI(scorePrompt);

    if (scoreData && typeof scoreData === 'object') {
      newAnswer.scoreData = scoreData;
      newAnswer.weightedScore =
        (scoreData.accuracy || 0) * 0.30 +
        (scoreData.clarity || 0) * 0.20 +
        (scoreData.depth || 0) * 0.25 +
        (scoreData.relevance || 0) * 0.15 +
        (scoreData.timeEfficiency || 0) * 0.10;
    }

    const updatedAnswers = [...answersRef.current, newAnswer];
    setAnswers(updatedAnswers);

    // Check termination
    if (updatedAnswers.length >= 3) {
      const last3 = updatedAnswers.slice(-3);
      const avg = last3.reduce((s, a) => s + (a.weightedScore || 0), 0) / 3;
      if (avg < failThreshold) {
        setTerminationData({
          terminationReason: `Rolling average score (${avg.toFixed(1)}) fell below threshold (${failThreshold})`,
          weakestArea: 'Consistent low scores across recent questions',
          patternObserved: 'Candidate struggling with depth and accuracy',
          recoveryPlan: ['Review core concepts', 'Practice structured answers', 'Use STAR method for behavioral questions'],
        });
        setTerminated(true);
        setLoadingMsg('');
        return;
      }
    }

    // Adaptive difficulty
    if ((updatedAnswers.length) % 3 === 0) {
      const last3 = updatedAnswers.slice(-3);
      const avg = last3.reduce((s, a) => s + (a.weightedScore || 0), 0) / 3;
      setQuestions(prev => prev.map((q, idx) =>
        idx > currentQuestionIdx ? {
          ...q,
          difficulty: avg >= 75 ? Math.min(5, q.difficulty + 1) : avg < 50 ? Math.max(1, q.difficulty - 1) : q.difficulty
        } : q
      ));
    }

    // Move to next question
    setCurrentQuestionIdx(idx => idx + 1);
    setCurrentAnswer('');
    setConfidence(3);
    setTranscript('');
    setInterimTranscript('');
    setFillerWords(0);
    setPauseCount(0);
    wordCountRef.current = 0;
    setLoadingMsg('');

    if (currentQuestionIdx + 1 >= questions.length) finishInterview();
  };

  const finishInterview = () => {
    clearInterval(sessionTimerRef.current);
    clearInterval(questionTimerRef.current);
    mediaRecorderRef.current?.stop();
    recognitionRef.current?.stop();

    const allAnswers = answersRef.current;
    const avg = allAnswers.length > 0
      ? Math.round(allAnswers.reduce((s, a) => s + (a.weightedScore || 0), 0) / allAnswers.length)
      : 0;

    setResults({
      name, jobTitle,
      timestamp: new Date().toISOString(),
      sessionDuration: sessionTimer,
      answers: allAnswers,
      averageScore: avg,
      percentileEstimate: Math.min(99, Math.max(1, avg - 10 + Math.random() * 20)),
      benchmarkLabel: avg >= 80 ? 'Strong Performer' : avg >= 60 ? 'Developing' : 'Needs Work',
    });
    setScreen('results');
  };

  // ============ DOWNLOAD ============
  const handleDownloadRecording = () => {
    if (!recordedChunksRef.current.length) { alert('No recording available'); return; }
    const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `interview-${Date.now()}.webm`;
    a.click();
  };

  const handleDownloadReport = () => {
    if (!results) return;
    const lines = [
      `INTERVIEW REPORT`,
      `Candidate: ${results.name}`,
      `Role: ${results.jobTitle}`,
      `Date: ${new Date(results.timestamp).toLocaleDateString()}`,
      `Overall Score: ${results.averageScore}/100`,
      `Benchmark: ${results.benchmarkLabel}`,
      `Duration: ${Math.floor(results.sessionDuration / 60)}m ${results.sessionDuration % 60}s`,
      ``,
      `PER-QUESTION BREAKDOWN`,
      ...results.answers.map((a, i) =>
        `Q${i + 1} [${a.type}] Diff:${a.difficulty} Score:${Math.round(a.weightedScore)} — ${a.scoreData?.shortFeedback || 'N/A'}`
      ),
      ``,
      `IMPROVEMENT TIPS`,
      ...results.answers.flatMap(a => a.scoreData?.improvements || []).map((t, i) => `${i + 1}. ${t}`),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `interview-report-${Date.now()}.txt`;
    a.click();
  };

  // ============ RENDER: SETUP ============
  const renderSetup = () => (
    <div style={{ maxWidth: 620, margin: '40px auto', fontFamily: 'system-ui', padding: '0 20px' }}>
      <h1 style={{ color: '#6366f1', marginBottom: 8 }}>AI Interview Simulation</h1>
      <p style={{ color: '#666', marginBottom: 24, fontSize: 14 }}>Powered by Claude AI · Resume-aware · Adaptive difficulty</p>

      {apiError && (
        <div style={{ padding: 12, backgroundColor: '#fee2e2', border: '1px solid #fca5a5', borderRadius: 6, marginBottom: 16, fontSize: 13, color: '#991b1b' }}>
          ⚠ {apiError}
        </div>
      )}

      {/* Name */}
      <div style={{ marginBottom: 16 }}>
        <label style={{ display: 'block', marginBottom: 4, fontWeight: 600, fontSize: 14 }}>Name</label>
        <input type="text" value={name} onChange={e => setName(e.target.value)}
          style={{ width: '100%', padding: '9px 12px', border: '1px solid #d1d5db', borderRadius: 6, boxSizing: 'border-box', fontSize: 14 }}
          placeholder="Your full name" />
      </div>

      {/* Job Title */}
      <div style={{ marginBottom: 16 }}>
        <label style={{ display: 'block', marginBottom: 4, fontWeight: 600, fontSize: 14 }}>Job Title</label>
        <input type="text" value={jobTitle} onChange={e => setJobTitle(e.target.value)}
          style={{ width: '100%', padding: '9px 12px', border: '1px solid #d1d5db', borderRadius: 6, boxSizing: 'border-box', fontSize: 14 }}
          placeholder="Target job title" />
      </div>

      {/* Resume */}
      <div style={{ marginBottom: 16 }}>
        <label style={{ display: 'block', marginBottom: 4, fontWeight: 600, fontSize: 14 }}>Resume (DOCX / TXT)</label>
        <input type="file" onChange={handleResumeUpload} accept=".docx,.txt"
          style={{ display: 'block', marginBottom: 4 }} />
        {resumeText && (
          <p style={{ fontSize: 13, color: '#16a34a', margin: 0 }}>
            ✓ Extracted {resumeText.length.toLocaleString()} characters · {resume} uploaded
          </p>
        )}
      </div>

      {/* JD */}
      <div style={{ marginBottom: 16 }}>
        <label style={{ display: 'block', marginBottom: 4, fontWeight: 600, fontSize: 14 }}>Job Description</label>
        <textarea value={jd} onChange={e => setJd(e.target.value)} rows={4}
          style={{ width: '100%', padding: '9px 12px', border: '1px solid #d1d5db', borderRadius: 6, boxSizing: 'border-box', fontSize: 13, fontFamily: 'monospace', resize: 'vertical' }}
          placeholder="Paste the full job description here..." />
      </div>

      {/* Analyze Fit */}
      <button onClick={handleAnalyzeFit} disabled={!resumeText || !jd || isLoading}
        style={{ width: '100%', padding: 12, marginBottom: 10, backgroundColor: resumeText && jd ? '#6366f1' : '#9ca3af', color: 'white', border: 'none', borderRadius: 6, cursor: resumeText && jd ? 'pointer' : 'default', fontWeight: 700, fontSize: 15 }}>
        {isLoading && loadingMsg.includes('fit') ? '⏳ Analyzing...' : 'Analyze Fit'}
      </button>

      {/* Fit Result */}
      {fitData && (
        <div style={{ marginBottom: 16, padding: 16, backgroundColor: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 10 }}>
            <span style={{ fontSize: 28, fontWeight: 700, color: '#16a34a' }}>{fitData.fitScore}%</span>
            <span style={{ fontSize: 14, color: '#166534', fontWeight: 600 }}>Resume-JD Match</span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
            {fitData.matchedKeywords?.map(kw => (
              <span key={kw} style={{ padding: '3px 8px', backgroundColor: '#dcfce7', color: '#166534', borderRadius: 12, fontSize: 12 }}>{kw} ✓</span>
            ))}
            {fitData.missingKeywords?.map(kw => (
              <span key={kw} style={{ padding: '3px 8px', backgroundColor: '#fee2e2', color: '#991b1b', borderRadius: 12, fontSize: 12 }}>{kw} ✗</span>
            ))}
          </div>
          <p style={{ fontSize: 13, color: '#374151', margin: 0 }}>{fitData.fitSummary}</p>
        </div>
      )}

      {/* Generate Questions */}
      <button onClick={handleGenerateQuestions} disabled={!resumeText || !jd || isLoading}
        style={{ width: '100%', padding: 12, marginBottom: 10, backgroundColor: resumeText && jd ? '#6366f1' : '#9ca3af', color: 'white', border: 'none', borderRadius: 6, cursor: resumeText && jd ? 'pointer' : 'default', fontWeight: 700, fontSize: 15 }}>
        {isLoading && loadingMsg.includes('question') ? '⏳ Generating...' : `Generate Questions (${questions.length} ready)`}
      </button>

      {loadingMsg && !isLoading && (
        <p style={{ fontSize: 13, color: '#16a34a', marginBottom: 10 }}>{loadingMsg}</p>
      )}

      {/* Settings */}
      <div style={{ marginBottom: 16, padding: 16, backgroundColor: '#f9fafb', borderRadius: 8, border: '1px solid #e5e7eb' }}>
        <h3 style={{ margin: '0 0 12px', fontSize: 14, fontWeight: 700 }}>Interview Settings</h3>
        {[
          { label: `Start Difficulty: ${startDifficulty}/5`, min: 1, max: 5, val: startDifficulty, set: setStartDifficulty },
          { label: `Fail Threshold: ${failThreshold}%`, min: 20, max: 80, val: failThreshold, set: setFailThreshold },
          { label: `Max Questions: ${maxQuestions}`, min: 3, max: 60, val: maxQuestions, set: setMaxQuestions },
          { label: `Seconds per Question: ${secondsPerQuestion}s`, min: 30, max: 300, val: secondsPerQuestion, set: setSecondsPerQuestion },
        ].map(({ label, min, max, val, set }) => (
          <div key={label} style={{ marginBottom: 10 }}>
            <label style={{ display: 'block', fontSize: 13, marginBottom: 3, color: '#374151' }}>{label}</label>
            <input type="range" min={min} max={max} value={val} onChange={e => set(parseInt(e.target.value))} style={{ width: '100%' }} />
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', gap: 10 }}>
        <button onClick={handleLoadDemo}
          style={{ flex: 1, padding: 12, backgroundColor: '#f3f4f6', color: '#374151', border: '1px solid #d1d5db', borderRadius: 6, cursor: 'pointer', fontWeight: 600 }}>
          Load Demo
        </button>
        <button onClick={() => questions.length > 0 && name && setScreen('interview')}
          disabled={questions.length === 0 || !name}
          style={{ flex: 2, padding: 12, backgroundColor: questions.length > 0 && name ? '#6366f1' : '#9ca3af', color: 'white', border: 'none', borderRadius: 6, cursor: questions.length > 0 && name ? 'pointer' : 'default', fontWeight: 700, fontSize: 15 }}>
          {questions.length === 0 ? 'Generate Questions First' : !name ? 'Enter Your Name First' : 'Start Interview →'}
        </button>
      </div>
    </div>
  );

  // ============ RENDER: INTERVIEW ============
  const renderInterview = () => {
    const q = questions[currentQuestionIdx];
    const progress = (currentQuestionIdx / questions.length) * 100;
    const timerPct = (questionTimer / secondsPerQuestion) * 100;

    return (
      <div style={{ display: 'flex', height: '100vh', fontFamily: 'system-ui', backgroundColor: '#f8fafc' }}>

        {/* LEFT PANEL */}
        <div style={{ flex: '0 0 65%', padding: 24, overflow: 'auto', display: 'flex', flexDirection: 'column' }}>

          {/* Header */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
            <div>
              <p style={{ margin: 0, fontSize: 13, color: '#6b7280' }}>Interviewing: <strong>{name}</strong> · {jobTitle}</p>
              <div style={{ height: 4, backgroundColor: '#e5e7eb', borderRadius: 2, marginTop: 6, width: 300 }}>
                <div style={{ height: '100%', backgroundColor: '#6366f1', borderRadius: 2, width: `${progress}%`, transition: 'width 0.3s' }} />
              </div>
            </div>
            <span style={{ fontSize: 13, color: '#6b7280' }}>Q{currentQuestionIdx + 1} / {questions.length}</span>
          </div>

          {/* Termination Banner */}
          {terminated && terminationData ? (
            <div style={{ padding: 20, backgroundColor: '#fee2e2', border: '2px solid #dc2626', borderRadius: 8, marginBottom: 16 }}>
              <h2 style={{ color: '#991b1b', marginTop: 0 }}>Interview Terminated</h2>
              <p><strong>Reason:</strong> {terminationData.terminationReason}</p>
              <p><strong>Weakest Area:</strong> {terminationData.weakestArea}</p>
              <p><strong>Pattern:</strong> {terminationData.patternObserved}</p>
              <h4 style={{ marginBottom: 6 }}>Recovery Plan:</h4>
              <ul>{terminationData.recoveryPlan?.map((p, i) => <li key={i} style={{ marginBottom: 4 }}>{p}</li>)}</ul>
              <button onClick={() => setScreen('results')}
                style={{ padding: '10px 24px', backgroundColor: '#6366f1', color: 'white', border: 'none', borderRadius: 6, cursor: 'pointer', fontWeight: 600 }}>
                View Full Results →
              </button>
            </div>
          ) : q ? (
            <>
              {/* Question */}
              <div style={{ padding: 20, backgroundColor: 'white', borderRadius: 10, border: '1px solid #e5e7eb', marginBottom: 16, boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
                <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
                  <span style={{ padding: '3px 10px', backgroundColor: '#dbeafe', color: '#1e40af', borderRadius: 12, fontSize: 12, fontWeight: 600 }}>
                    {q.type?.toUpperCase()}
                  </span>
                  <span style={{ padding: '3px 10px', backgroundColor: '#fef3c7', color: '#92400e', borderRadius: 12, fontSize: 12, fontWeight: 600 }}>
                    Difficulty {q.difficulty}/5
                  </span>
                </div>
                <h2 style={{ margin: 0, fontSize: 18, color: '#111827', lineHeight: 1.5 }}>
                  Q{currentQuestionIdx + 1}: {q.text}
                </h2>
              </div>

              {/* Answer */}
              <textarea value={currentAnswer || transcript} onChange={e => setCurrentAnswer(e.target.value)} rows={5}
                style={{ width: '100%', padding: '10px 12px', border: '1px solid #d1d5db', borderRadius: 8, fontSize: 14, fontFamily: 'system-ui', resize: 'vertical', boxSizing: 'border-box', marginBottom: 8 }}
                placeholder="Speak or type your answer here..." />

              {interimTranscript && (
                <div style={{ padding: 8, backgroundColor: '#f3f4f6', borderRadius: 6, fontSize: 13, color: '#6b7280', marginBottom: 8, fontStyle: 'italic' }}>
                  Listening: {interimTranscript}
                </div>
              )}

              {loadingMsg && (
                <div style={{ padding: 8, backgroundColor: '#eff6ff', borderRadius: 6, fontSize: 13, color: '#1d4ed8', marginBottom: 8 }}>
                  ⏳ {loadingMsg}
                </div>
              )}

              {/* Confidence */}
              <div style={{ marginBottom: 12 }}>
                <label style={{ fontSize: 13, fontWeight: 600, color: '#374151' }}>Confidence: {confidence}/5</label>
                <input type="range" min={1} max={5} value={confidence} onChange={e => setConfidence(parseInt(e.target.value))} style={{ width: '100%', marginTop: 4 }} />
              </div>

              {/* Buttons */}
              <div style={{ display: 'flex', gap: 10, marginBottom: 20 }}>
                <button onClick={() => { setCurrentQuestionIdx(i => i + 1); setCurrentAnswer(''); setTranscript(''); }}
                  style={{ flex: 1, padding: 12, backgroundColor: '#ef4444', color: 'white', border: 'none', borderRadius: 6, cursor: 'pointer', fontWeight: 600 }}>
                  Skip
                </button>
                <button onClick={handleSubmitAnswer}
                  style={{ flex: 2, padding: 12, backgroundColor: '#6366f1', color: 'white', border: 'none', borderRadius: 6, cursor: 'pointer', fontWeight: 700, fontSize: 15 }}>
                  Submit Answer →
                </button>
              </div>

              {/* Progress dots */}
              <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                {questions.map((_, idx) => (
                  <div key={idx} style={{
                    width: 10, height: 10, borderRadius: '50%',
                    backgroundColor: idx < currentQuestionIdx
                      ? (answers[idx]?.weightedScore >= failThreshold ? '#22c55e' : '#ef4444')
                      : idx === currentQuestionIdx ? '#6366f1' : '#e5e7eb'
                  }} />
                ))}
              </div>
            </>
          ) : (
            <div style={{ textAlign: 'center', padding: 40 }}>
              <p style={{ fontSize: 18, color: '#374151' }}>All questions answered!</p>
              <button onClick={finishInterview}
                style={{ padding: '12px 32px', backgroundColor: '#6366f1', color: 'white', border: 'none', borderRadius: 6, cursor: 'pointer', fontWeight: 700, fontSize: 16 }}>
                View Results →
              </button>
            </div>
          )}
        </div>

        {/* RIGHT PANEL */}
        <div style={{ flex: '0 0 35%', padding: 20, backgroundColor: 'white', borderLeft: '1px solid #e5e7eb', display: 'flex', flexDirection: 'column', gap: 14, overflow: 'auto' }}>

          {/* Video */}
          <div style={{ position: 'relative', width: '100%', aspectRatio: '4/3', backgroundColor: '#111', borderRadius: 8, overflow: 'hidden' }}>
            {cameraOn
              ? <video ref={videoRef} autoPlay muted style={{ width: '100%', height: '100%', objectFit: 'cover', transform: 'scaleX(-1)' }} />
              : <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#666', fontSize: 13 }}>Camera unavailable</div>
            }
            <div style={{ position: 'absolute', top: 8, right: 8, backgroundColor: '#dc2626', color: 'white', padding: '3px 8px', borderRadius: 4, fontSize: 11, fontWeight: 700 }}>● LIVE</div>
          </div>

          {/* Timer Ring */}
          <div style={{ textAlign: 'center' }}>
            <svg width={90} height={90}>
              <circle cx={45} cy={45} r={38} fill="none" stroke="#e5e7eb" strokeWidth={5} />
              <circle cx={45} cy={45} r={38} fill="none"
                stroke={questionTimer < 30 ? '#ef4444' : questionTimer < 60 ? '#f59e0b' : '#6366f1'}
                strokeWidth={5}
                strokeDasharray={`${2 * Math.PI * 38 * (questionTimer / secondsPerQuestion)} ${2 * Math.PI * 38}`}
                style={{ transform: 'rotate(-90deg)', transformOrigin: '50% 50%', transition: 'stroke-dasharray 1s linear' }} />
              <text x={45} y={50} textAnchor="middle" fontSize={18} fontWeight="bold"
                fill={questionTimer < 30 ? '#ef4444' : '#374151'}>{questionTimer}s</text>
            </svg>
            <p style={{ margin: '4px 0 0', fontSize: 12, color: '#6b7280' }}>
              Session: {Math.floor(sessionTimer / 60)}:{String(sessionTimer % 60).padStart(2, '0')}
            </p>
          </div>

          {/* Mic Level */}
          <div>
            <label style={{ fontSize: 12, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 4 }}>Mic Level</label>
            <div style={{ height: 8, backgroundColor: '#e5e7eb', borderRadius: 4, overflow: 'hidden' }}>
              <div style={{ height: '100%', backgroundColor: '#6366f1', width: `${micLevel * 100}%`, transition: 'width 0.1s' }} />
            </div>
          </div>

          {/* Composure */}
          <div>
            <label style={{ fontSize: 12, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 4 }}>Composure: {composureScore}%</label>
            <div style={{ height: 20, backgroundColor: '#e5e7eb', borderRadius: 4, overflow: 'hidden' }}>
              <div style={{
                height: '100%', borderRadius: 4,
                backgroundColor: composureScore > 75 ? '#22c55e' : composureScore > 50 ? '#eab308' : '#ef4444',
                width: `${composureScore}%`, transition: 'width 0.5s'
              }} />
            </div>
          </div>

          {/* Speech Stats */}
          <div style={{ padding: 12, backgroundColor: '#f9fafb', borderRadius: 8, border: '1px solid #e5e7eb' }}>
            <p style={{ margin: '0 0 8px', fontSize: 12, fontWeight: 700, color: '#374151' }}>Speech Analytics</p>
            {[
              ['WPM', wpm],
              ['Filler words', fillerWords],
              ['Long pauses', pauseCount],
              ['Words spoken', Math.round((wpm / 60) * sessionTimer)],
            ].map(([label, val]) => (
              <div key={label} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                <span style={{ color: '#6b7280' }}>{label}</span>
                <span style={{ fontWeight: 600, color: '#111827' }}>{val}</span>
              </div>
            ))}
          </div>

          {/* End early */}
          <button onClick={() => { if (window.confirm('End interview early?')) finishInterview(); }}
            style={{ padding: '8px 12px', backgroundColor: 'transparent', border: '1px solid #d1d5db', borderRadius: 6, cursor: 'pointer', fontSize: 13, color: '#6b7280' }}>
            End Interview Early
          </button>
        </div>
      </div>
    );
  };

  // ============ RENDER: RESULTS ============
  const renderResults = () => {
    if (!results) return null;

    const skillsByType = {};
    results.answers.forEach(ans => {
      if (!skillsByType[ans.type]) skillsByType[ans.type] = [];
      skillsByType[ans.type].push(ans);
    });

    const readinessLabel =
      results.averageScore >= 85 ? 'Exceptional' :
      results.averageScore >= 75 ? 'Strong Hire' :
      results.averageScore >= 60 ? 'Promising' :
      results.averageScore >= 40 ? 'Developing' : 'Not Ready';

    const scoreColor =
      results.averageScore >= 75 ? '#16a34a' :
      results.averageScore >= 50 ? '#d97706' : '#dc2626';

    return (
      <div style={{ maxWidth: 900, margin: '0 auto', padding: '32px 20px', fontFamily: 'system-ui' }}>

        {/* Hero */}
        <div style={{ textAlign: 'center', padding: 40, backgroundColor: '#1f2937', borderRadius: 12, color: 'white', marginBottom: 28 }}>
          <div style={{ fontSize: 72, fontWeight: 800, color: scoreColor, marginBottom: 8 }}>{results.averageScore}</div>
          <div style={{ fontSize: 24, fontWeight: 600, marginBottom: 8 }}>{readinessLabel}</div>
          <div style={{ fontSize: 13, color: '#9ca3af', marginBottom: 12 }}>
            {results.name} · {results.jobTitle} · {Math.floor(results.sessionDuration / 60)}m {results.sessionDuration % 60}s
          </div>
          <div style={{ height: 8, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 4, overflow: 'hidden', maxWidth: 400, margin: '0 auto' }}>
            <div style={{ height: '100%', backgroundColor: scoreColor, width: `${results.averageScore}%`, borderRadius: 4 }} />
          </div>
          <p style={{ fontSize: 13, color: '#9ca3af', marginTop: 8 }}>{results.benchmarkLabel}</p>
        </div>

        {/* Tabs */}
        <div style={{ display: 'flex', gap: 4, borderBottom: '1px solid #e5e7eb', marginBottom: 20 }}>
          {['skills', 'questions', 'feedback', 'chart'].map(tab => (
            <button key={tab} onClick={() => setActiveTab(tab)}
              style={{ padding: '10px 20px', backgroundColor: activeTab === tab ? '#6366f1' : 'transparent', color: activeTab === tab ? 'white' : '#6b7280', border: 'none', borderRadius: '6px 6px 0 0', cursor: 'pointer', fontWeight: activeTab === tab ? 700 : 400, textTransform: 'capitalize', fontSize: 14 }}>
              {tab}
            </button>
          ))}
        </div>

        {/* Skills Tab */}
        {activeTab === 'skills' && (
          <div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12, marginBottom: 20 }}>
              {Object.entries(skillsByType).map(([type, ans]) => {
                const avg = ans.reduce((s, a) => s + (a.weightedScore || 0), 0) / ans.length;
                return (
                  <div key={type} style={{ padding: 16, backgroundColor: '#f9fafb', borderRadius: 8, border: '1px solid #e5e7eb', textAlign: 'center' }}>
                    <p style={{ margin: '0 0 6px', fontSize: 12, color: '#6b7280', textTransform: 'capitalize', fontWeight: 600 }}>{type}</p>
                    <p style={{ margin: 0, fontSize: 28, fontWeight: 700, color: avg >= 75 ? '#16a34a' : avg >= 50 ? '#d97706' : '#dc2626' }}>{Math.round(avg)}</p>
                    <p style={{ margin: '4px 0 0', fontSize: 11, color: '#9ca3af' }}>{ans.length} question{ans.length !== 1 ? 's' : ''}</p>
                  </div>
                );
              })}
            </div>
            {/* Dimension bars */}
            {['accuracy', 'clarity', 'depth', 'relevance', 'timeEfficiency'].map(dim => {
              const vals = results.answers.map(a => a.scoreData?.[dim] || 0);
              const avg = vals.length ? vals.reduce((s, v) => s + v, 0) / vals.length : 0;
              const colors = { accuracy: '#6366f1', clarity: '#0891b2', depth: '#d97706', relevance: '#16a34a', timeEfficiency: '#7c3aed' };
              return (
                <div key={dim} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                  <span style={{ fontSize: 12, color: '#6b7280', width: 100, textTransform: 'capitalize' }}>{dim}</span>
                  <div style={{ flex: 1, height: 8, backgroundColor: '#e5e7eb', borderRadius: 4, overflow: 'hidden' }}>
                    <div style={{ height: '100%', backgroundColor: colors[dim], width: `${avg}%`, borderRadius: 4 }} />
                  </div>
                  <span style={{ fontSize: 12, fontWeight: 600, width: 32, textAlign: 'right' }}>{Math.round(avg)}</span>
                </div>
              );
            })}
          </div>
        )}

        {/* Questions Tab */}
        {activeTab === 'questions' && (
          <div>
            {results.answers.map((ans, idx) => (
              <div key={idx} style={{ marginBottom: 12, padding: 16, border: '1px solid #e5e7eb', borderRadius: 8, backgroundColor: 'white' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                  <strong style={{ fontSize: 14, color: '#111827', flex: 1, marginRight: 12 }}>Q{idx + 1}: {ans.text.substring(0, 80)}{ans.text.length > 80 ? '...' : ''}</strong>
                  <span style={{
                    padding: '3px 10px', borderRadius: 12, fontSize: 13, fontWeight: 700, flexShrink: 0,
                    backgroundColor: ans.weightedScore >= 75 ? '#dcfce7' : ans.weightedScore >= 50 ? '#fef3c7' : '#fee2e2',
                    color: ans.weightedScore >= 75 ? '#166534' : ans.weightedScore >= 50 ? '#92400e' : '#991b1b',
                  }}>{Math.round(ans.weightedScore || 0)}</span>
                </div>
                <p style={{ fontSize: 13, color: '#6b7280', margin: '0 0 4px' }}>
                  Type: {ans.type} · Composure: {ans.composure} · WPM: {ans.wpm} · Fillers: {ans.fillers}
                </p>
                {ans.scoreData?.shortFeedback && (
                  <p style={{ fontSize: 13, color: '#374151', margin: 0, padding: '8px 12px', backgroundColor: '#f9fafb', borderRadius: 6, borderLeft: '3px solid #6366f1' }}>
                    {ans.scoreData.shortFeedback}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Feedback Tab */}
        {activeTab === 'feedback' && (
          <div>
            <div style={{ padding: 16, backgroundColor: results.averageScore >= 75 ? '#f0fdf4' : '#fef2f2', border: `1px solid ${results.averageScore >= 75 ? '#bbf7d0' : '#fecaca'}`, borderRadius: 8, marginBottom: 20 }}>
              <strong style={{ color: results.averageScore >= 75 ? '#166534' : '#991b1b', fontSize: 15 }}>
                {results.averageScore >= 75 ? '✓ Strong Candidate' : '⚠ Needs More Preparation'}
              </strong>
            </div>
            <h3 style={{ fontSize: 15, marginBottom: 12 }}>Key Strengths</h3>
            {results.answers.flatMap(a => a.scoreData?.keyStrengths || []).slice(0, 8).map((s, i) => (
              <div key={i} style={{ padding: '8px 12px', marginBottom: 6, backgroundColor: '#f0fdf4', borderRadius: 6, fontSize: 13, color: '#166534' }}>✓ {s}</div>
            ))}
            <h3 style={{ fontSize: 15, marginBottom: 12, marginTop: 20 }}>Improvement Areas</h3>
            {results.answers.flatMap(a => a.scoreData?.improvements || []).slice(0, 8).map((t, i) => (
              <div key={i} style={{ padding: '8px 12px 8px 16px', marginBottom: 6, backgroundColor: '#f9fafb', borderRadius: 6, borderLeft: '3px solid #6366f1', fontSize: 13 }}>
                {i + 1}. {t}
              </div>
            ))}
          </div>
        )}

        {/* Chart Tab */}
        {activeTab === 'chart' && (
          <div>
            <h3 style={{ fontSize: 15, marginBottom: 16 }}>Score Progression</h3>
            <svg width="100%" height={280} viewBox="0 0 600 280" style={{ overflow: 'visible' }}>
              {/* Grid lines */}
              {[0, 25, 50, 75, 100].map(v => (
                <g key={v}>
                  <line x1={50} y1={250 - v * 2} x2={580} y2={250 - v * 2} stroke="#f3f4f6" strokeWidth={1} />
                  <text x={40} y={255 - v * 2} textAnchor="end" fontSize={10} fill="#9ca3af">{v}</text>
                </g>
              ))}
              {/* Fail threshold */}
              <line x1={50} y1={250 - failThreshold * 2} x2={580} y2={250 - failThreshold * 2} stroke="#ef4444" strokeDasharray="6,3" strokeWidth={1.5} />
              <text x={585} y={255 - failThreshold * 2} fontSize={10} fill="#ef4444">threshold</text>
              {/* Bars */}
              {results.answers.map((ans, idx) => {
                const x = 60 + (idx * 500) / Math.max(results.answers.length, 1);
                const h = (ans.weightedScore || 0) * 2;
                return (
                  <g key={idx}>
                    <rect x={x - 10} y={250 - h} width={20} height={h} rx={3}
                      fill={ans.weightedScore >= failThreshold ? '#6366f1' : '#ef4444'} opacity={0.85} />
                    <text x={x} y={265} textAnchor="middle" fontSize={10} fill="#6b7280">Q{idx + 1}</text>
                    <text x={x} y={245 - h} textAnchor="middle" fontSize={9} fill="#374151">{Math.round(ans.weightedScore || 0)}</text>
                  </g>
                );
              })}
            </svg>
            <div style={{ display: 'flex', gap: 16, fontSize: 12, color: '#6b7280', marginTop: 8 }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><span style={{ width: 12, height: 12, backgroundColor: '#6366f1', borderRadius: 2, display: 'inline-block' }} />Passed</span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><span style={{ width: 12, height: 12, backgroundColor: '#ef4444', borderRadius: 2, display: 'inline-block' }} />Failed</span>
            </div>
          </div>
        )}

        {/* Download Buttons */}
        <div style={{ display: 'flex', gap: 10, marginTop: 28, flexWrap: 'wrap' }}>
          <button onClick={handleDownloadRecording}
            style={{ flex: 1, minWidth: 160, padding: 12, backgroundColor: '#6366f1', color: 'white', border: 'none', borderRadius: 6, cursor: 'pointer', fontWeight: 600 }}>
            Download Recording (.webm)
          </button>
          <button onClick={handleDownloadReport}
            style={{ flex: 1, minWidth: 160, padding: 12, backgroundColor: '#6366f1', color: 'white', border: 'none', borderRadius: 6, cursor: 'pointer', fontWeight: 600 }}>
            Download Report (.txt)
          </button>
          <button onClick={() => { setScreen('setup'); setCurrentQuestionIdx(0); setAnswers([]); setResults(null); setTerminated(false); setQuestions([]); setFitData(null); }}
            style={{ flex: 1, minWidth: 160, padding: 12, backgroundColor: '#f3f4f6', color: '#374151', border: '1px solid #d1d5db', borderRadius: 6, cursor: 'pointer', fontWeight: 600 }}>
            Start Over
          </button>
        </div>
      </div>
    );
  };

  // ============ MAIN ============
  return (
    <div>
      {screen === 'setup' && renderSetup()}
      {screen === 'interview' && renderInterview()}
      {screen === 'results' && renderResults()}
    </div>
  );
};

export default AIInterviewEngine;