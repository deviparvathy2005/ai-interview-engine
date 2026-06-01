import React, { useState, useRef, useEffect } from 'react';

const API_KEY = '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';

const AIInterviewEngine = () => {
  // ============ STATE SETUP ============
  const [screen, setScreen] = useState('setup');
  const [name, setName] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [resume, setResume] = useState(null);
  const [resumeText, setResumeText] = useState('');
  const [resumeStatus, setResumeStatus] = useState('');
  const [jd, setJd] = useState('');
  const [fitData, setFitData] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [startDifficulty, setStartDifficulty] = useState(2);
  const [failThreshold, setFailThreshold] = useState(50);
  const [maxQuestions, setMaxQuestions] = useState(20);
  const [secondsPerQuestion, setSecondsPerQuestion] = useState(120);
  const [parsersReady, setParsersReady] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  // Interview state
  const [currentQuestionIdx, setCurrentQuestionIdx] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [currentAnswer, setCurrentAnswer] = useState('');
  const [confidence, setConfidence] = useState(3);
  const [composureScore, setComposureScore] = useState(100);
  const [sessionTimer, setSessionTimer] = useState(0);
  const [questionTimer, setQuestionTimer] = useState(secondsPerQuestion);
  const [isRecording, setIsRecording] = useState(false);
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
  const [activeTab, setActiveTab] = useState('skills');

  // Refs
  const videoRef = useRef(null);
  const audioContextRef = useRef(null);
  const analyserRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const recordedChunksRef = useRef([]);
  const recognitionRef = useRef(null);
  const sessionTimerIntervalRef = useRef(null);
  const questionTimerIntervalRef = useRef(null);
  const lastSilenceTimeRef = useRef(Date.now());
  const wordCountRef = useRef(0);
  const answersRef = useRef([]);

  // Keep answersRef in sync
  useEffect(() => { answersRef.current = answers; }, [answers]);

  // ============ LOAD PARSERS ON MOUNT ============
  useEffect(() => {
    const loadScript = (src) => new Promise((resolve) => {
      if (document.querySelector(`script[src="${src}"]`)) { resolve(); return; }
      const s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = resolve;
      document.head.appendChild(s);
    });

    Promise.all([
      loadScript('https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js'),
      loadScript('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js'),
    ]).then(() => {
      if (window.pdfjsLib) {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc =
          'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
      }
      setParsersReady(true);
    });
  }, []);

  // ============ RESUME PARSING ============
  const handleResumeUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setResumeStatus('extracting');
    try {
      let text = '';
      if (file.name.endsWith('.docx')) {
        const arrayBuffer = await file.arrayBuffer();
        const zip = await window.JSZip.loadAsync(arrayBuffer);
        const xml = await zip.file('word/document.xml').async('string');
        text = xml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      } else if (file.type === 'application/pdf') {
        const arrayBuffer = await file.arrayBuffer();
        const pdf = await window.pdfjsLib.getDocument({ data: arrayBuffer }).promise;
        for (let i = 1; i <= pdf.numPages; i++) {
          const page = await pdf.getPage(i);
          const content = await page.getTextContent();
          text += content.items.map((item) => item.str).join(' ') + '\n';
        }
      } else {
        text = await file.text();
      }
      setResumeText(text);
      setResume(file.name);
      setResumeStatus(`success:${text.length}`);
    } catch (err) {
      console.error('Resume parse error:', err);
      setResumeStatus('error');
    }
  };

  // ============ API CALL ============
  const callAnthropicAPI = async (prompt, maxTokens = 1000) => {
    try {
      const response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'x-api-key': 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,
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true',
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          model: 'claude-sonnet-4-20250514',
          max_tokens: maxTokens,
          messages: [{ role: 'user', content: prompt }],
          system: 'You are an expert interviewer. Always respond with valid JSON only. No markdown, no explanation.',
        }),
      });
      const data = await response.json();
      if (data.error) { console.error('API error:', data.error); return null; }
      const text = data.content?.[0]?.text || '';
      try { return JSON.parse(text.replace(/```json|```/g, '').trim()); }
      catch { return text; }
    } catch (err) {
      console.error('Fetch error:', err);
      return null;
    }
  };

  // ============ SETUP LOGIC ============
  const handleAnalyzeFit = async () => {
    setIsAnalyzing(true);
    const prompt = `Analyze resume-JD fit. Return ONLY valid JSON:
{"fitScore":0-100,"dimensions":{"technicalSkills":0-100,"experienceLevel":0-100,"domainKnowledge":0-100,"softSkills":0-100,"keywordsMatch":0-100},"missingKeywords":[],"matchedKeywords":[],"fitSummary":"2-3 sentences"}
Resume: ${resumeText.slice(0, 1500)}
JD: ${jd.slice(0, 1000)}`;
    const data = await callAnthropicAPI(prompt);
    if (data?.fitScore !== undefined) setFitData(data);
    setIsAnalyzing(false);
  };

  const handleGenerateQuestions = async () => {
    setIsGenerating(true);
    const prompt = `You are an expert interviewer. Read this resume carefully and generate 55 highly specific interview questions based on EVERY detail — each technology, tool, project, company, role, achievement, and skill mentioned. Cover technical depth, behavioral situations, conceptual understanding, and real scenarios from their background. Mix difficulties 2-5 based on seniority.
Return ONLY a valid JSON array: [{"text":"question?","type":"technical|behavioral|conceptual|scenario","difficulty":2}]
Resume: ${resumeText.slice(0, 2000)}
Job Title: ${jobTitle}
JD: ${jd.slice(0, 800)}`;
    const data = await callAnthropicAPI(prompt, 4000);
    if (Array.isArray(data) && data.length > 0) setQuestions(data);
    else {
      // fallback generic questions
      setQuestions([
        { text: `Tell me about your experience as a ${jobTitle}`, type: 'behavioral', difficulty: 2 },
        { text: `What are your core technical skills for this role?`, type: 'technical', difficulty: 2 },
        { text: `Describe a challenging project you led`, type: 'behavioral', difficulty: 3 },
        { text: `How do you stay updated in your field?`, type: 'conceptual', difficulty: 2 },
        { text: `Walk me through your most impactful work`, type: 'scenario', difficulty: 3 },
      ]);
    }
    setIsGenerating(false);
  };

  const handleLoadDemo = () => {
    setName('Alex Chen');
    setJobTitle('Senior Software Engineer');
    setResumeText('5 years React, Node.js, TypeScript, AWS, Kubernetes. Led team of 6. Built e-commerce platform handling 1M users. Microservices, Redis caching, CI/CD pipelines.');
    setResume('demo-resume.txt');
    setResumeStatus('success:180');
    setJd('Seeking Senior Engineer with React, TypeScript, AWS, system design skills. Lead projects, mentor juniors.');
    setQuestions([
      { text: 'Explain React hooks and when to use useCallback vs useMemo', type: 'technical', difficulty: 3 },
      { text: 'How did you handle the 1M user scale on your e-commerce platform?', type: 'scenario', difficulty: 4 },
      { text: 'Tell me about leading your team of 6 engineers', type: 'behavioral', difficulty: 3 },
      { text: 'Design a rate limiter for a REST API', type: 'technical', difficulty: 5 },
      { text: 'How do you approach mentoring junior developers?', type: 'behavioral', difficulty: 2 },
    ]);
    setFitData({
      fitScore: 87,
      dimensions: { technicalSkills: 92, experienceLevel: 85, domainKnowledge: 80, softSkills: 75, keywordsMatch: 90 },
      matchedKeywords: ['React', 'TypeScript', 'AWS', 'Kubernetes', 'Node.js'],
      missingKeywords: ['GraphQL', 'Terraform'],
      fitSummary: 'Excellent technical fit. Strong leadership background aligns well with senior role requirements.',
    });
  };

  // ============ INTERVIEW SETUP ============
  useEffect(() => {
    if (screen !== 'interview') return;
    setQuestionTimer(secondsPerQuestion);

    const initCamera = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        setVideoStream(stream);
        setTimeout(() => {
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
          }
        }, 500);

        const audioContext = new (window.AudioContext || window.webkitAudioContext)();
        const analyser = audioContext.createAnalyser();
        const source = audioContext.createMediaStreamAudioSource(stream);
        source.connect(analyser);
        audioContextRef.current = audioContext;
        analyserRef.current = analyser;

        const recorder = new MediaRecorder(stream);
        recordedChunksRef.current = [];
        recorder.ondataavailable = (e) => recordedChunksRef.current.push(e.data);
        mediaRecorderRef.current = recorder;
        recorder.start();

        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (SpeechRecognition) {
          const recognition = new SpeechRecognition();
          recognition.continuous = true;
          recognition.interimResults = true;
          recognition.onstart = () => setIsRecording(true);
          recognition.onresult = (event) => {
            let interim = '';
            let final = '';
            for (let i = event.resultIndex; i < event.results.length; i++) {
              const t = event.results[i][0].transcript;
              if (event.results[i].isFinal) final += t + ' ';
              else interim += t;
            }
            if (final) {
              setTranscript((prev) => prev + final);
              wordCountRef.current += final.split(/\s+/).length;
            }
            setInterimTranscript(interim);
          };
          recognitionRef.current = recognition;
          recognition.start();
        }

        // Speak first question
        if (questions[0] && window.speechSynthesis) {
          const utt = new SpeechSynthesisUtterance(`Question 1: ${questions[0].text}`);
          window.speechSynthesis.speak(utt);
        }
      } catch (err) {
        console.error('Camera init error:', err);
        setCameraOn(false);
      }
    };

    initCamera();

    return () => {
      if (mediaRecorderRef.current?.state !== 'inactive') mediaRecorderRef.current?.stop();
      recognitionRef.current?.stop();
      window.speechSynthesis?.cancel();
    };
  }, [screen]);

  // Mic level
  useEffect(() => {
    if (!analyserRef.current) return;
    let frame;
    const update = () => {
      const data = new Uint8Array(analyserRef.current.frequencyBinCount);
      analyserRef.current.getByteFrequencyData(data);
      setMicLevel(data.reduce((a, b) => a + b, 0) / data.length / 255);
      frame = requestAnimationFrame(update);
    };
    update();
    return () => cancelAnimationFrame(frame);
  }, [analyserRef.current]);

  // Session timer
  useEffect(() => {
    if (screen !== 'interview' || terminated) return;
    sessionTimerIntervalRef.current = setInterval(() => setSessionTimer((s) => s + 1), 1000);
    return () => clearInterval(sessionTimerIntervalRef.current);
  }, [screen, terminated]);

  // Question timer
  useEffect(() => {
    if (screen !== 'interview' || terminated) return;
    questionTimerIntervalRef.current = setInterval(() => {
      setQuestionTimer((t) => {
        if (t <= 1) { handleSubmitAnswer(); return secondsPerQuestion; }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(questionTimerIntervalRef.current);
  }, [screen, terminated, currentQuestionIdx]);

  // Composure
  useEffect(() => {
    if (screen !== 'interview') return;
    const fillers = (transcript + interimTranscript).match(/\b(um|uh|like|you know|basically|actually)\b/gi) || [];
    setFillerWords(fillers.length);
    const elapsed = Math.max(sessionTimer / 60, 0.01);
    const currentWPM = Math.round(wordCountRef.current / elapsed);
    setWpm(currentWPM);
    const now = Date.now();
    if (!interimTranscript.trim() && transcript.length > 0 && now - lastSilenceTimeRef.current > 3000) {
      setPauseCount((p) => p + 1);
      lastSilenceTimeRef.current = now;
    } else if (interimTranscript.trim()) lastSilenceTimeRef.current = now;
    setComposureScore(Math.max(0, Math.round(100 - fillers.length * 3 - pauseCount * 5 - Math.abs(currentWPM - 130) * 0.3)));
  }, [transcript, interimTranscript, sessionTimer]);

  // ============ INTERVIEW LOGIC ============
  const handleSubmitAnswer = async () => {
    const currentAnswers = answersRef.current;
    if (currentQuestionIdx >= Math.min(maxQuestions, questions.length)) { finishInterview(); return; }

    const question = questions[currentQuestionIdx];
    const answerText = currentAnswer || transcript;

    const newAnswer = {
      questionIdx: currentQuestionIdx,
      text: question.text,
      type: question.type,
      difficulty: question.difficulty,
      answer: answerText,
      time: secondsPerQuestion - questionTimer,
      confidence,
      composure: composureScore,
      fillers: fillerWords,
      wpm,
      weightedScore: 0,
      scoreData: null,
    };

    const scorePrompt = `Score this interview answer 0-100 on each dimension.
Question: ${question.text}
Type: ${question.type} | Difficulty: ${question.difficulty}/5
Answer: ${answerText.slice(0, 600)}
Return ONLY JSON: {"score":0,"accuracy":0,"clarity":0,"depth":0,"relevance":0,"timeEfficiency":0,"passed":false,"keyStrengths":[],"improvements":[],"shortFeedback":""}`;

    const scoreData = await callAnthropicAPI(scorePrompt);
    if (scoreData && typeof scoreData === 'object') {
      newAnswer.scoreData = scoreData;
      newAnswer.weightedScore = Math.round(
        (scoreData.accuracy || 0) * 0.3 +
        (scoreData.clarity || 0) * 0.2 +
        (scoreData.depth || 0) * 0.25 +
        (scoreData.relevance || 0) * 0.15 +
        (scoreData.timeEfficiency || 0) * 0.1
      );
    }

    const updatedAnswers = [...currentAnswers, newAnswer];
    setAnswers(updatedAnswers);

    // Follow-up
    const followUpData = await callAnthropicAPI(
      `Based on: "${answerText.slice(0, 200)}", should we ask a follow-up? Return JSON: {"followUp":false,"question":""}`
    );
    if (followUpData?.followUp && followUpData?.question) {
      setQuestions((prev) => [
        ...prev.slice(0, currentQuestionIdx + 1),
        { text: followUpData.question, type: 'follow-up', difficulty: question.difficulty },
        ...prev.slice(currentQuestionIdx + 1),
      ]);
    }

    // Termination check
    if (updatedAnswers.length >= 3) {
      const last3 = updatedAnswers.slice(-3);
      const avg = last3.reduce((s, a) => s + a.weightedScore, 0) / 3;
      if (avg < failThreshold) {
        const termData = await callAnthropicAPI(
          `Candidate failed with avg ${Math.round(avg)}. Return JSON: {"terminationReason":"","weakestArea":"","patternObserved":"","recoveryPlan":[]}`
        );
        if (termData) { setTerminationData(termData); setTerminated(true); return; }
      }
    }

    // Adaptive difficulty
    if ((updatedAnswers.length) % 3 === 0) {
      const last3 = updatedAnswers.slice(-3);
      const avg = last3.reduce((s, a) => s + a.weightedScore, 0) / 3;
      setQuestions((prev) => prev.map((q, idx) =>
        idx > currentQuestionIdx ? {
          ...q,
          difficulty: avg >= 75 ? Math.min(5, q.difficulty + 1) : avg < 50 ? Math.max(1, q.difficulty - 1) : q.difficulty,
        } : q
      ));
    }

    // Speak next question
    const nextIdx = currentQuestionIdx + 1;
    if (questions[nextIdx] && window.speechSynthesis) {
      window.speechSynthesis.cancel();
      const utt = new SpeechSynthesisUtterance(`Question ${nextIdx + 1}: ${questions[nextIdx].text}`);
      window.speechSynthesis.speak(utt);
    }

    setCurrentQuestionIdx(nextIdx);
    setCurrentAnswer('');
    setConfidence(3);
    setTranscript('');
    setInterimTranscript('');
    setFillerWords(0);
    setPauseCount(0);
    wordCountRef.current = 0;
    setQuestionTimer(secondsPerQuestion);

    if (nextIdx >= Math.min(maxQuestions, questions.length)) finishInterview();
  };

  const finishInterview = () => {
    clearInterval(sessionTimerIntervalRef.current);
    clearInterval(questionTimerIntervalRef.current);
    if (mediaRecorderRef.current?.state !== 'inactive') mediaRecorderRef.current?.stop();
    recognitionRef.current?.stop();
    window.speechSynthesis?.cancel();

    const currentAnswers = answersRef.current;
    const avg = currentAnswers.length
      ? Math.round(currentAnswers.reduce((s, a) => s + a.weightedScore, 0) / currentAnswers.length)
      : 0;

    setResults({
      name, jobTitle,
      timestamp: new Date().toLocaleString(),
      sessionDuration: sessionTimer,
      answers: currentAnswers,
      averageScore: avg,
      percentileEstimate: Math.min(99, Math.max(1, avg - 10 + Math.random() * 20)),
      benchmarkLabel: avg >= 80 ? 'Top Performer' : avg >= 60 ? 'Above Average' : avg >= 40 ? 'Average' : 'Below Average',
    });
    setScreen('results');
  };

  // ============ RESULTS LOGIC ============
  const handleDownloadRecording = () => {
    if (!recordedChunksRef.current.length) return;
    const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `interview-${name}-${Date.now()}.webm`;
    a.click();
  };

  const handleDownloadReport = async () => {
    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
    document.head.appendChild(script);
    await new Promise((r) => (script.onload = r));
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    doc.setFontSize(18); doc.text('AI Interview Report', 10, 15);
    doc.setFontSize(12);
    doc.text(`Candidate: ${results.name}`, 10, 30);
    doc.text(`Role: ${results.jobTitle}`, 10, 40);
    doc.text(`Date: ${results.timestamp}`, 10, 50);
    doc.text(`Overall Score: ${results.averageScore}/100`, 10, 60);
    doc.text(`Benchmark: ${results.benchmarkLabel}`, 10, 70);
    doc.text('Per-Question Scores:', 10, 85);
    results.answers.forEach((ans, i) => {
      doc.text(`Q${i + 1}: ${ans.text.substring(0, 50)}... | Score: ${Math.round(ans.weightedScore)}`, 10, 95 + i * 10);
    });
    doc.save(`InterviewReport-${results.name}-${Date.now()}.pdf`);
  };

  // ============ RENDER: SETUP ============
  const renderSetup = () => (
    <div style={{ maxWidth: 620, margin: '40px auto', fontFamily: 'system-ui', padding: '0 20px' }}>
      <h1 style={{ color: '#6366f1', marginBottom: 8 }}>AI Interview Simulation</h1>
      <p style={{ color: '#666', marginBottom: 28, fontSize: 14 }}>Upload your resume → Generate personalized questions → Start interview</p>

      {/* Name */}
      <div style={{ marginBottom: 18 }}>
        <label style={{ display: 'block', marginBottom: 5, fontWeight: 600, fontSize: 14 }}>Name</label>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your full name"
          style={{ width: '100%', padding: '10px 12px', border: '1px solid #ddd', borderRadius: 6, boxSizing: 'border-box', fontSize: 14 }} />
      </div>

      {/* Job Title */}
      <div style={{ marginBottom: 18 }}>
        <label style={{ display: 'block', marginBottom: 5, fontWeight: 600, fontSize: 14 }}>Job Title</label>
        <input value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} placeholder="Target job title"
          style={{ width: '100%', padding: '10px 12px', border: '1px solid #ddd', borderRadius: 6, boxSizing: 'border-box', fontSize: 14 }} />
      </div>

      {/* Resume Upload */}
      <div style={{ marginBottom: 18 }}>
        <label style={{ display: 'block', marginBottom: 5, fontWeight: 600, fontSize: 14 }}>Resume (PDF / DOCX / TXT)</label>
        <input type="file" accept=".pdf,.docx,.txt" onChange={handleResumeUpload} disabled={!parsersReady}
          style={{ display: 'block', marginBottom: 6 }} />
        {!parsersReady && <p style={{ fontSize: 12, color: '#f59e0b', margin: '4px 0' }}>⏳ Loading file parsers...</p>}
        {resumeStatus === 'extracting' && <p style={{ fontSize: 12, color: '#6366f1', margin: '4px 0' }}>⏳ Extracting resume text...</p>}
        {resumeStatus.startsWith('success') && <p style={{ fontSize: 12, color: '#16a34a', margin: '4px 0' }}>✓ Extracted {resumeStatus.split(':')[1]} characters</p>}
        {resumeStatus === 'error' && <p style={{ fontSize: 12, color: '#dc2626', margin: '4px 0' }}>✗ Failed — paste your resume text below</p>}
        {(resumeStatus === 'error' || !resumeStatus) && (
          <textarea value={resumeText} onChange={(e) => setResumeText(e.target.value)}
            placeholder="Or paste your resume text here..."
            style={{ width: '100%', padding: '10px 12px', border: '1px solid #ddd', borderRadius: 6, minHeight: 80, fontSize: 13, boxSizing: 'border-box', marginTop: 6 }} />
        )}
      </div>

      {/* JD */}
      <div style={{ marginBottom: 18 }}>
        <label style={{ display: 'block', marginBottom: 5, fontWeight: 600, fontSize: 14 }}>Job Description</label>
        <textarea value={jd} onChange={(e) => setJd(e.target.value)} placeholder="Paste job description here"
          style={{ width: '100%', padding: '10px 12px', border: '1px solid #ddd', borderRadius: 6, minHeight: 100, fontSize: 14, boxSizing: 'border-box' }} />
      </div>

      {/* Analyze Fit */}
      <button onClick={handleAnalyzeFit} disabled={!resumeText || !jd || isAnalyzing}
        style={{ width: '100%', padding: 12, marginBottom: 10, backgroundColor: resumeText && jd ? '#6366f1' : '#ccc', color: 'white', border: 'none', borderRadius: 6, cursor: resumeText && jd ? 'pointer' : 'default', fontWeight: 700, fontSize: 15 }}>
        {isAnalyzing ? '⏳ Analyzing...' : '🔍 Analyze Fit'}
      </button>

      {fitData && (
        <div style={{ marginBottom: 18, padding: 16, backgroundColor: '#f8f7ff', border: '1px solid #e0e7ff', borderRadius: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <h3 style={{ color: '#6366f1', margin: 0, fontSize: 16 }}>Resume ↔ JD Fit</h3>
            <span style={{ fontSize: 28, fontWeight: 800, color: fitData.fitScore >= 70 ? '#16a34a' : '#f59e0b' }}>{fitData.fitScore}%</span>
          </div>
          <div style={{ marginBottom: 8 }}>
            {fitData.matchedKeywords?.map((kw) => (
              <span key={kw} style={{ display: 'inline-block', margin: '2px 4px 2px 0', padding: '3px 8px', backgroundColor: '#dcfce7', color: '#166534', borderRadius: 4, fontSize: 12 }}>{kw} ✓</span>
            ))}
            {fitData.missingKeywords?.map((kw) => (
              <span key={kw} style={{ display: 'inline-block', margin: '2px 4px 2px 0', padding: '3px 8px', backgroundColor: '#fee2e2', color: '#991b1b', borderRadius: 4, fontSize: 12 }}>{kw} ✗</span>
            ))}
          </div>
          <p style={{ fontSize: 13, color: '#555', margin: 0 }}>{fitData.fitSummary}</p>
        </div>
      )}

      {/* Generate Questions */}
      <button onClick={handleGenerateQuestions} disabled={!resumeText || isGenerating}
        style={{ width: '100%', padding: 12, marginBottom: 10, backgroundColor: resumeText ? '#6366f1' : '#ccc', color: 'white', border: 'none', borderRadius: 6, cursor: resumeText ? 'pointer' : 'default', fontWeight: 700, fontSize: 15 }}>
        {isGenerating ? '⏳ Generating personalized questions...' : `🎯 Generate Questions (${questions.length} ready)`}
      </button>

      {/* Settings */}
      <div style={{ marginBottom: 20, padding: 16, backgroundColor: '#f9fafb', borderRadius: 8, border: '1px solid #e5e7eb' }}>
        <h3 style={{ margin: '0 0 14px', fontSize: 14, fontWeight: 700, color: '#374151' }}>Interview Settings</h3>
        {[
          ['Start Difficulty', 'startDifficulty', startDifficulty, setStartDifficulty, 1, 5],
          ['Fail Threshold', 'failThreshold', failThreshold, setFailThreshold, 20, 80, '%'],
          ['Max Questions', 'maxQuestions', maxQuestions, setMaxQuestions, 5, 60],
          ['Seconds/Question', 'secondsPerQuestion', secondsPerQuestion, setSecondsPerQuestion, 30, 300],
        ].map(([label, , val, setter, min, max, unit]) => (
          <div key={label} style={{ marginBottom: 12 }}>
            <label style={{ display: 'block', marginBottom: 4, fontSize: 13, color: '#555' }}>
              {label}: <strong>{val}{unit || ''}</strong>
            </label>
            <input type="range" min={min} max={max} value={val} onChange={(e) => setter(+e.target.value)} style={{ width: '100%' }} />
          </div>
        ))}
      </div>

      <button onClick={handleLoadDemo}
        style={{ width: '100%', padding: 12, marginBottom: 10, backgroundColor: '#f3f4f6', color: '#333', border: '1px solid #ddd', borderRadius: 6, cursor: 'pointer', fontWeight: 700 }}>
        📋 Load Demo Data
      </button>

      <button onClick={() => setScreen('interview')} disabled={questions.length === 0}
        style={{ width: '100%', padding: 14, backgroundColor: questions.length > 0 ? '#6366f1' : '#ccc', color: 'white', border: 'none', borderRadius: 6, cursor: questions.length > 0 ? 'pointer' : 'default', fontWeight: 700, fontSize: 16 }}>
        {questions.length > 0 ? `🚀 Start Interview (${Math.min(maxQuestions, questions.length)} questions)` : 'Generate questions first'}
      </button>
    </div>
  );

  // ============ RENDER: INTERVIEW ============
  const renderInterview = () => {
    const q = questions[currentQuestionIdx];
    const totalQ = Math.min(maxQuestions, questions.length);

    return (
      <div style={{ display: 'flex', height: '100vh', fontFamily: 'system-ui', backgroundColor: '#fafafa' }}>
        {/* LEFT 65% */}
        <div style={{ flex: '0 0 65%', padding: 24, overflowY: 'auto', display: 'flex', flexDirection: 'column' }}>
          {/* Progress */}
          <div style={{ marginBottom: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: '#666', marginBottom: 6 }}>
              <span>Question {currentQuestionIdx + 1} of {totalQ}</span>
              <span style={{ color: '#6366f1', fontWeight: 700 }}>
                Avg: {answers.length ? Math.round(answers.reduce((s, a) => s + a.weightedScore, 0) / answers.length) : '—'}
              </span>
            </div>
            <div style={{ height: 6, backgroundColor: '#e5e7eb', borderRadius: 99, overflow: 'hidden' }}>
              <div style={{ height: '100%', backgroundColor: '#6366f1', width: `${(currentQuestionIdx / totalQ) * 100}%`, transition: 'width 0.3s' }} />
            </div>
            <div style={{ display: 'flex', gap: 4, marginTop: 8, flexWrap: 'wrap' }}>
              {Array.from({ length: totalQ }).map((_, idx) => (
                <div key={idx} style={{ width: 10, height: 10, borderRadius: '50%', backgroundColor: idx < currentQuestionIdx ? (answers[idx]?.weightedScore >= failThreshold ? '#22c55e' : '#ef4444') : idx === currentQuestionIdx ? '#6366f1' : '#e5e7eb' }} />
              ))}
            </div>
          </div>

          {terminated && terminationData ? (
            <div style={{ padding: 20, backgroundColor: '#fee2e2', border: '2px solid #dc2626', borderRadius: 10 }}>
              <h2 style={{ color: '#991b1b', marginTop: 0 }}>⚠️ Interview Terminated</h2>
              <p><strong>Reason:</strong> {terminationData.terminationReason}</p>
              <p><strong>Weakest Area:</strong> {terminationData.weakestArea}</p>
              <p><strong>Pattern:</strong> {terminationData.patternObserved}</p>
              <div style={{ marginTop: 10 }}>
                <strong>Recovery Plan:</strong>
                {terminationData.recoveryPlan?.map((tip, i) => <p key={i} style={{ margin: '4px 0', fontSize: 14 }}>• {tip}</p>)}
              </div>
              <button onClick={finishInterview} style={{ marginTop: 14, padding: '10px 20px', backgroundColor: '#6366f1', color: 'white', border: 'none', borderRadius: 6, cursor: 'pointer', fontWeight: 700 }}>
                View Full Results
              </button>
            </div>
          ) : q ? (
            <>
              <div style={{ padding: 20, backgroundColor: '#fff', border: '2px solid #e0e7ff', borderRadius: 10, marginBottom: 16 }}>
                <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
                  <span style={{ padding: '3px 10px', backgroundColor: '#dbeafe', color: '#1e40af', borderRadius: 4, fontSize: 12, fontWeight: 700 }}>{q.type?.toUpperCase()}</span>
                  <span style={{ padding: '3px 10px', backgroundColor: '#fef3c7', color: '#92400e', borderRadius: 4, fontSize: 12, fontWeight: 700 }}>D{q.difficulty}/5</span>
                  <button onClick={() => { window.speechSynthesis?.cancel(); const u = new SpeechSynthesisUtterance(q.text); window.speechSynthesis?.speak(u); }}
                    style={{ marginLeft: 'auto', background: 'none', border: '1px solid #e5e7eb', borderRadius: 4, padding: '2px 8px', cursor: 'pointer', fontSize: 14 }}>🔊</button>
                </div>
                <h2 style={{ margin: 0, fontSize: 18, color: '#1f2937', lineHeight: 1.5 }}>Q{currentQuestionIdx + 1}: {q.text}</h2>
              </div>

              <textarea value={currentAnswer || transcript} onChange={(e) => setCurrentAnswer(e.target.value)}
                placeholder={cameraOn ? '🎙️ Speak or type your answer...' : 'Type your answer here...'}
                style={{ width: '100%', padding: '12px 14px', border: '1.5px solid #e5e7eb', borderRadius: 8, minHeight: 130, fontSize: 15, fontFamily: 'system-ui', boxSizing: 'border-box', marginBottom: 8, lineHeight: 1.6 }} />

              {interimTranscript && (
                <div style={{ padding: 10, backgroundColor: '#f3f4f6', borderRadius: 6, fontSize: 13, fontStyle: 'italic', color: '#888', marginBottom: 10 }}>
                  🎙️ {interimTranscript}
                </div>
              )}

              <div style={{ marginBottom: 14 }}>
                <label style={{ fontSize: 13, fontWeight: 600, marginBottom: 4, display: 'block' }}>Confidence: {confidence}/5</label>
                <input type="range" min={1} max={5} value={confidence} onChange={(e) => setConfidence(+e.target.value)} style={{ width: '100%' }} />
              </div>

              <div style={{ display: 'flex', gap: 10 }}>
                <button onClick={() => { setCurrentQuestionIdx((i) => i + 1); setCurrentAnswer(''); setTranscript(''); setQuestionTimer(secondsPerQuestion); }}
                  style={{ flex: 1, padding: 12, backgroundColor: '#fee2e2', color: '#991b1b', border: '1px solid #fca5a5', borderRadius: 6, cursor: 'pointer', fontWeight: 700 }}>Skip</button>
                <button onClick={handleSubmitAnswer}
                  style={{ flex: 2, padding: 12, backgroundColor: '#6366f1', color: 'white', border: 'none', borderRadius: 6, cursor: 'pointer', fontWeight: 700, fontSize: 15 }}>Submit Answer ➤</button>
              </div>
            </>
          ) : (
            <div style={{ textAlign: 'center', padding: 40 }}>
              <p style={{ fontSize: 18, color: '#6b7280' }}>All questions answered!</p>
              <button onClick={finishInterview} style={{ padding: '12px 24px', backgroundColor: '#6366f1', color: 'white', border: 'none', borderRadius: 6, cursor: 'pointer', fontWeight: 700, fontSize: 16 }}>
                🏁 View Results
              </button>
            </div>
          )}
        </div>

        {/* RIGHT 35% */}
        <div style={{ flex: '0 0 35%', padding: 20, backgroundColor: '#fff', borderLeft: '1px solid #e5e7eb', display: 'flex', flexDirection: 'column', gap: 14, overflowY: 'auto' }}>
          {/* Camera */}
          {cameraOn ? (
            <div style={{ position: 'relative', width: '100%', height: 160, backgroundColor: '#000', borderRadius: 8, overflow: 'hidden' }}>
              <video ref={videoRef} autoPlay playsInline muted style={{ width: '100%', height: '100%', objectFit: 'cover', transform: 'scaleX(-1)' }} />
              <div style={{ position: 'absolute', top: 6, left: 6, backgroundColor: '#dc2626', color: 'white', padding: '3px 8px', borderRadius: 4, fontSize: 11, fontWeight: 700 }}>● LIVE</div>
            </div>
          ) : (
            <div style={{ width: '100%', height: 160, backgroundColor: '#e5e7eb', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#888', fontSize: 13 }}>
              📷 Camera unavailable — text-only mode
            </div>
          )}

          {/* Mic level */}
          <div>
            <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4 }}>
              🎙️ Mic Level {isRecording ? <span style={{ color: '#dc2626' }}>● REC</span> : ''}
            </label>
            <div style={{ height: 8, backgroundColor: '#e5e7eb', borderRadius: 99, overflow: 'hidden' }}>
              <div style={{ height: '100%', backgroundColor: '#22c55e', width: `${micLevel * 100}%`, transition: 'width 0.1s' }} />
            </div>
          </div>

          {/* Composure */}
          <div>
            <label style={{ fontSize: 12, fontWeight: 600, display: 'block', marginBottom: 4 }}>Composure Score: {composureScore}/100</label>
            <div style={{ height: 16, backgroundColor: '#e5e7eb', borderRadius: 8, overflow: 'hidden' }}>
              <div style={{ height: '100%', width: `${composureScore}%`, borderRadius: 8, transition: 'width 0.5s', backgroundColor: composureScore > 75 ? '#22c55e' : composureScore > 50 ? '#f59e0b' : '#ef4444' }} />
            </div>
          </div>

          {/* Timers */}
          <div style={{ display: 'flex', gap: 10 }}>
            <div style={{ flex: 1, textAlign: 'center', padding: 10, backgroundColor: '#f3f4f6', borderRadius: 8 }}>
              <div style={{ fontSize: 11, color: '#666', marginBottom: 4 }}>SESSION</div>
              <div style={{ fontSize: 18, fontWeight: 800, color: '#374151', fontFamily: 'monospace' }}>
                {Math.floor(sessionTimer / 60)}:{String(sessionTimer % 60).padStart(2, '0')}
              </div>
            </div>
            <div style={{ flex: 1, textAlign: 'center', padding: 10, backgroundColor: questionTimer < 30 ? '#fee2e2' : '#f3f4f6', borderRadius: 8 }}>
              <div style={{ fontSize: 11, color: '#666', marginBottom: 4 }}>QUESTION</div>
              <div style={{ fontSize: 18, fontWeight: 800, color: questionTimer < 30 ? '#dc2626' : '#374151', fontFamily: 'monospace' }}>{questionTimer}s</div>
            </div>
          </div>

          {/* Stats */}
          <div style={{ padding: 12, backgroundColor: '#f9fafb', borderRadius: 8, fontSize: 13 }}>
            {[['Words/min', wpm], ['Filler words', fillerWords], ['Long pauses', pauseCount], ['Confidence', `${confidence}/5`]].map(([label, val]) => (
              <div key={label} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                <span style={{ color: '#6b7280' }}>{label}</span>
                <span style={{ fontWeight: 700, color: '#374151' }}>{val}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  };

  // ============ RENDER: RESULTS ============
  const renderResults = () => {
    if (!results) return null;
    const readinessLabel = results.averageScore >= 85 ? 'Exceptional' : results.averageScore >= 75 ? 'Strong Hire' : results.averageScore >= 60 ? 'Promising' : results.averageScore >= 40 ? 'Developing' : 'Not Ready';
    const skillsByType = {};
    results.answers.forEach((ans) => {
      if (!skillsByType[ans.type]) skillsByType[ans.type] = [];
      skillsByType[ans.type].push(ans);
    });

    return (
      <div style={{ maxWidth: 900, margin: '0 auto', padding: '40px 20px', fontFamily: 'system-ui' }}>
        {/* Hero */}
        <div style={{ textAlign: 'center', padding: '40px 30px', backgroundColor: '#1f2937', borderRadius: 16, color: 'white', marginBottom: 28 }}>
          <div style={{ fontSize: 13, letterSpacing: 2, opacity: 0.6, marginBottom: 8, textTransform: 'uppercase' }}>Interview Complete</div>
          <div style={{ fontSize: 72, fontWeight: 900, color: results.averageScore >= 75 ? '#22c55e' : results.averageScore >= 50 ? '#f59e0b' : '#ef4444', lineHeight: 1 }}>{results.averageScore}</div>
          <div style={{ fontSize: 26, fontWeight: 700, margin: '10px 0', color: '#e5e7eb' }}>{readinessLabel}</div>
          <div style={{ fontSize: 13, opacity: 0.65, marginBottom: 14 }}>Percentile: ~{Math.round(results.percentileEstimate)}% · {results.benchmarkLabel}</div>
          <div style={{ height: 8, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 99, overflow: 'hidden', maxWidth: 400, margin: '0 auto' }}>
            <div style={{ height: '100%', backgroundColor: '#6366f1', width: `${results.percentileEstimate}%`, borderRadius: 99 }} />
          </div>
          <div style={{ marginTop: 16, fontSize: 13, opacity: 0.7 }}>{results.name} · {results.jobTitle} · {results.timestamp}</div>
        </div>

        {/* Tabs */}
        <div style={{ display: 'flex', gap: 4, marginBottom: 20, backgroundColor: '#f3f4f6', borderRadius: 10, padding: 4 }}>
          {['skills', 'questions', 'feedback', 'chart'].map((tab) => (
            <button key={tab} onClick={() => setActiveTab(tab)}
              style={{ flex: 1, padding: '9px 4px', border: 'none', borderRadius: 7, cursor: 'pointer', fontSize: 14, fontWeight: activeTab === tab ? 700 : 500, backgroundColor: activeTab === tab ? '#fff' : 'transparent', color: activeTab === tab ? '#6366f1' : '#6b7280', textTransform: 'capitalize' }}>
              {tab}
            </button>
          ))}
        </div>

        {/* Tab: Skills */}
        {activeTab === 'skills' && (
          <div style={{ backgroundColor: '#fff', border: '1px solid #e5e7eb', borderRadius: 12, padding: 24 }}>
            <h3 style={{ color: '#6366f1', marginTop: 0 }}>Skills by Category</h3>
            {Object.entries(skillsByType).map(([type, ans]) => {
              const avg = Math.round(ans.reduce((s, a) => s + a.weightedScore, 0) / ans.length);
              return (
                <div key={type} style={{ marginBottom: 16 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                    <span style={{ fontWeight: 600, textTransform: 'capitalize' }}>{type}</span>
                    <span style={{ fontWeight: 700, color: avg >= 70 ? '#16a34a' : avg >= 50 ? '#f59e0b' : '#dc2626' }}>{avg}/100</span>
                  </div>
                  <div style={{ height: 10, backgroundColor: '#e5e7eb', borderRadius: 99, overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${avg}%`, backgroundColor: avg >= 70 ? '#22c55e' : avg >= 50 ? '#f59e0b' : '#ef4444', borderRadius: 99 }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Tab: Questions */}
        {activeTab === 'questions' && (
          <div style={{ backgroundColor: '#fff', border: '1px solid #e5e7eb', borderRadius: 12, padding: 24 }}>
            <h3 style={{ color: '#6366f1', marginTop: 0 }}>Per-Question Breakdown</h3>
            {results.answers.map((ans, idx) => (
              <div key={idx} style={{ marginBottom: 14, padding: 14, border: '1px solid #f3f4f6', borderRadius: 8, borderLeft: `4px solid ${ans.weightedScore >= failThreshold ? '#22c55e' : '#ef4444'}` }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <span style={{ fontWeight: 600, fontSize: 14 }}>Q{idx + 1}: {ans.text.substring(0, 60)}...</span>
                  <span style={{ fontWeight: 800, fontSize: 16, color: ans.weightedScore >= 70 ? '#16a34a' : ans.weightedScore >= 50 ? '#f59e0b' : '#dc2626' }}>{Math.round(ans.weightedScore)}</span>
                </div>
                <div style={{ fontSize: 12, color: '#888', marginBottom: 4 }}>Type: {ans.type} · Difficulty: {ans.difficulty}/5 · Composure: {ans.composure} · Fillers: {ans.fillers}</div>
                <p style={{ fontSize: 13, color: '#555', margin: 0 }}>{ans.scoreData?.shortFeedback}</p>
              </div>
            ))}
          </div>
        )}

        {/* Tab: Feedback */}
        {activeTab === 'feedback' && (
          <div style={{ backgroundColor: '#fff', border: '1px solid #e5e7eb', borderRadius: 12, padding: 24 }}>
            <h3 style={{ color: '#6366f1', marginTop: 0 }}>Improvement Tips</h3>
            {results.answers.flatMap((ans) => ans.scoreData?.improvements || []).map((tip, idx) => (
              <div key={idx} style={{ marginBottom: 10, padding: '10px 14px', backgroundColor: '#f9fafb', borderRadius: 6, borderLeft: '3px solid #6366f1', fontSize: 14 }}>
                {idx + 1}. {tip}
              </div>
            ))}
            <div style={{ marginTop: 20, padding: 16, backgroundColor: results.averageScore >= 75 ? '#dcfce7' : '#fee2e2', borderRadius: 8 }}>
              <strong>{results.averageScore >= 75 ? '✅ Strong Candidate — Recommended for next round' : '⚠️ Needs more preparation before interview'}</strong>
            </div>
          </div>
        )}

        {/* Tab: Chart */}
        {activeTab === 'chart' && (
          <div style={{ backgroundColor: '#fff', border: '1px solid #e5e7eb', borderRadius: 12, padding: 24 }}>
            <h3 style={{ color: '#6366f1', marginTop: 0 }}>Score Progression</h3>
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, height: 200, padding: '0 8px' }}>
              {results.answers.map((ans, idx) => (
                <div key={idx} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', height: '100%', justifyContent: 'flex-end' }}>
                  <span style={{ fontSize: 11, fontWeight: 700, marginBottom: 4, color: ans.weightedScore >= failThreshold ? '#16a34a' : '#dc2626' }}>{Math.round(ans.weightedScore)}</span>
                  <div style={{ width: '100%', backgroundColor: ans.weightedScore >= failThreshold ? '#bbf7d0' : '#fecaca', borderRadius: '4px 4px 0 0', height: `${ans.weightedScore}%`, border: `2px solid ${ans.weightedScore >= failThreshold ? '#22c55e' : '#ef4444'}` }} />
                  <span style={{ fontSize: 10, color: '#9ca3af', marginTop: 4 }}>Q{idx + 1}</span>
                </div>
              ))}
            </div>
            <div style={{ marginTop: 10, fontSize: 12, color: '#dc2626' }}>— Fail threshold: {failThreshold}</div>
          </div>
        )}

        {/* Buttons */}
        <div style={{ display: 'flex', gap: 10, marginTop: 24 }}>
          <button onClick={handleDownloadRecording} style={{ flex: 1, padding: 12, backgroundColor: '#6366f1', color: 'white', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 700 }}>⬇️ Download Recording</button>
          <button onClick={handleDownloadReport} style={{ flex: 1, padding: 12, backgroundColor: '#6366f1', color: 'white', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 700 }}>📄 Download PDF Report</button>
          <button onClick={() => { setScreen('setup'); setCurrentQuestionIdx(0); setAnswers([]); setResults(null); setTerminated(false); setSessionTimer(0); }}
            style={{ flex: 1, padding: 12, backgroundColor: '#f3f4f6', color: '#333', border: '1px solid #ddd', borderRadius: 8, cursor: 'pointer', fontWeight: 700 }}>🔄 Start Over</button>
        </div>
      </div>
    );
  };

  return (
    <div>
      {screen === 'setup' && renderSetup()}
      {screen === 'interview' && renderInterview()}
      {screen === 'results' && renderResults()}
    </div>
  );
};

export default AIInterviewEngine;