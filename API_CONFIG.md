# API Configuration & Prompts

All API calls use Anthropic's Claude API (`claude-sonnet-4-20250514`) with `max_tokens: 1000`.

## API Call Template

```javascript
const callAnthropicAPI = async (prompt) => {
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': anthropicApiKey,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 1000,
      messages: [{ role: 'user', content: prompt }],
    }),
  });
  
  const data = await response.json();
  // Parse JSON from response.content[0].text
  return JSON.parse(data.content[0].text);
};
```

---

## 1. Fit Analysis

### Prompt Template
```
Analyze resume-JD fit. Return ONLY valid JSON: {fitScore (0-100), dimensions: {technicalSkills (0-100), experienceLevel (0-100), domainKnowledge (0-100), softSkills (0-100), keywordsMatch (0-100)}, missingKeywords: [list], matchedKeywords: [list], fitSummary: "2-3 sentences"}

Resume: {resumeText.slice(0, 1000)}
JD: {jd.slice(0, 1000)}
```

### Response Schema
```json
{
  "fitScore": 82,
  "dimensions": {
    "technicalSkills": 90,
    "experienceLevel": 80,
    "domainKnowledge": 75,
    "softSkills": 70,
    "keywordsMatch": 85
  },
  "matchedKeywords": [
    "React",
    "TypeScript",
    "5+ years experience"
  ],
  "missingKeywords": [
    "GraphQL",
    "Kubernetes",
    "AWS"
  ],
  "fitSummary": "Strong technical fit with relevant React/TypeScript background. Consider upskilling in GraphQL and cloud platforms."
}
```

### Used For
- Setup screen visualization (SVG radar chart)
- Green/red keyword pills
- Initial fit assessment before interview

---

## 2. Question Generation

### Prompt Template
```
Generate 50-60 interview questions tailored to this resume and JD. Return ONLY valid JSON array: [{text: "question?", type: "technical|behavioral|conceptual|scenario", difficulty: 2-5}]

Resume: {resumeText.slice(0, 800)}
JD: {jd.slice(0, 800)}
```

### Response Schema
```json
[
  {
    "text": "Explain how you would implement state management in a large React application and when you'd use Context API vs Redux",
    "type": "technical",
    "difficulty": 4
  },
  {
    "text": "Tell me about a time you had to debug a critical production issue. What was your approach?",
    "type": "behavioral",
    "difficulty": 3
  },
  {
    "text": "What are the trade-offs between server-side and client-side rendering?",
    "type": "conceptual",
    "difficulty": 4
  },
  {
    "text": "Imagine you're joining a team with legacy React code. How would you modernize it?",
    "type": "scenario",
    "difficulty": 5
  }
]
```

### Constraints
- Total: 50-60 questions
- Types: technical, behavioral, conceptual, scenario (mixed distribution)
- Difficulty: 2-5 scale
- Tailored to resume & job description
- Should cover various topics and complexities

---

## 3. Answer Scoring

### Prompt Template
```
Score this interview answer on 0-100 for: accuracy, clarity, depth, relevance, timeEfficiency.
Question: {question.text}
Answer: {newAnswer.answer.slice(0, 500)}
Return JSON: {score, accuracy (0-100), clarity (0-100), depth (0-100), relevance (0-100), timeEfficiency (0-100), passed (bool), keyStrengths: [list], improvements: [list], shortFeedback: "1 sentence"}
```

### Response Schema
```json
{
  "score": 78,
  "accuracy": 85,
  "clarity": 80,
  "depth": 75,
  "relevance": 70,
  "timeEfficiency": 65,
  "passed": true,
  "keyStrengths": [
    "Clear explanation of Redux vs Context API",
    "Good real-world example",
    "Showed understanding of trade-offs"
  ],
  "improvements": [
    "Could mention performance implications more specifically",
    "Consider edge cases in state management",
    "Example was a bit lengthy"
  ],
  "shortFeedback": "Strong conceptual understanding with practical examples; could go deeper on edge cases."
}
```

### Scoring Weights
```
weightedScore = 
  accuracy × 0.30 +      // Most important: is answer correct?
  clarity × 0.20 +       // Communication quality
  depth × 0.25 +         // Technical depth
  relevance × 0.15 +     # How relevant to JD/role?
  timeEfficiency × 0.10  # Did they use time well?
```

### Penalty Logic
```javascript
if (questionTimer > secondsPerQuestion) {
  weightedScore = Math.max(0, weightedScore - 20);
}
```

### Used For
- Real-time feedback during interview
- Overall performance scoring
- Adaptive difficulty adjustment
- Termination decision logic

---

## 4. Follow-Up Questions

### Prompt Template
```
Based on this answer, should we ask a follow-up? Answer: "{newAnswer.answer.slice(0, 300)}". Return JSON: {followUp: bool, question: "follow-up or empty"}
```

### Response Schema
```json
{
  "followUp": true,
  "question": "That's a good point about Context API. In what scenarios would you still choose Redux despite the added complexity?"
}
```
or
```json
{
  "followUp": false,
  "question": ""
}
```

### Logic
- If `followUp: true` → auto-inject follow-up as next question
- Inserted right after current question
- Maintains question queue order
- Can chain multiple follow-ups

---

## 5. Termination Analysis

### Prompt Template
```
Candidate failed with avg score {avgScore}. Return JSON: {terminationReason: "string", weakestArea: "string", patternObserved: "string", recoveryPlan: [list]}
```

### Response Schema
```json
{
  "terminationReason": "Performance fell below 50% threshold after 3+ answers",
  "weakestArea": "Technical depth and architectural thinking",
  "patternObserved": "Answers lack concrete examples and show surface-level understanding",
  "recoveryPlan": [
    "Study system design patterns",
    "Practice explaining architectural decisions with examples",
    "Learn SOLID principles and design patterns",
    "Do mock interviews with focus on depth over speed"
  ]
}
```

### Trigger Condition
```javascript
if (answers.length >= 3) {
  const lastThree = answers.slice(-3);
  const avgScore = lastThree.reduce((sum, a) => sum + (a.weightedScore || 0), 0) / 3;
  if (avgScore < failThreshold) {
    // Trigger termination
  }
}
```

---

## 6. Adaptive Difficulty

### Calculation (Every 3 Answers)
```javascript
if ((answers.length + 1) % 3 === 0) {
  const lastThree = answers.slice(-3);
  const avgScore = lastThree.reduce((sum, a) => sum + (a.weightedScore || 0), 0) / 3;
  
  if (avgScore >= 75) {
    difficulty = Math.min(5, difficulty + 1);  // Increase
  } else if (avgScore < 50) {
    difficulty = Math.max(2, difficulty - 1);  // Decrease
  }
  // No change if 50-75
}
```

### Thresholds
- `avgScore >= 75` → Increase difficulty by 1 (cap at 5)
- `50 <= avgScore < 75` → Keep difficulty stable
- `avgScore < 50` → Decrease difficulty by 1 (cap at 2)

---

## Error Handling

All API calls wrapped in try/catch:

```javascript
try {
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    // ... config
  });
  const data = await response.json();
  
  if (data.content && data.content[0]) {
    const text = data.content[0].text;
    try {
      return JSON.parse(text);
    } catch {
      return text;  // Fallback: return raw response
    }
  }
} catch (err) {
  console.error('API error:', err);
  return null;  // Fallback: null
}
```

### Fallbacks
- **Fit Analysis**: Empty fit data (no radar chart)
- **Question Generation**: Use demo questions or empty array
- **Answer Scoring**: Use default score (50) and "Unable to score" message
- **Follow-Ups**: Assume `followUp: false`
- **Termination**: Continue interview without termination

---

## Rate Limiting & Costs

### Estimated Usage
- **Fit Analysis**: 1 call (setup)
- **Question Generation**: 1 call (setup)
- **Answer Scoring**: 1 call per answer
- **Follow-Ups**: ~0.5 calls per answer (50% of answers)
- **Termination**: 1 call (if triggered)

### Cost Example (20-question interview)
- 1 fit + 1 questions = 2 calls
- 20 answers + 10 follow-ups = 30 calls
- ~1 termination (worst case)
- **Total: ~35 API calls per interview**

Using `claude-sonnet-4-20250514`:
- Input: $3 per MTok
- Output: $15 per MTok
- Avg call: ~200 input tokens, ~100 output tokens
- ~35 calls × 300 tokens × $0.003/MTok ≈ **$0.03 per interview**

---

## Customization Examples

### Change Scoring Weights
```javascript
// Default:
weightedScore = accuracy×0.3 + clarity×0.2 + depth×0.25 + relevance×0.15 + timeEfficiency×0.1

// More emphasis on speed:
weightedScore = accuracy×0.25 + clarity×0.15 + depth×0.2 + relevance×0.1 + timeEfficiency×0.3

// More emphasis on accuracy:
weightedScore = accuracy×0.4 + clarity×0.15 + depth×0.2 + relevance×0.15 + timeEfficiency×0.1
```

### Change Difficulty Thresholds
```javascript
// Current:
if (avgScore >= 75) increment;
if (avgScore < 50) decrement;

// Stricter:
if (avgScore >= 85) increment;
if (avgScore < 40) decrement;

// More aggressive:
if (avgScore >= 70) increment;
if (avgScore < 55) decrement;
```

### Change Failure Threshold
```javascript
// Setup screen default: failThreshold = 50
// Easier (more lenient):
const [failThreshold, setFailThreshold] = useState(30);

// Harder (stricter):
const [failThreshold, setFailThreshold] = useState(70);
```

---

## Testing Tips

1. **Load Demo Data**: Skips API calls for initial testing
2. **Console Logs**: All API responses logged to browser console
3. **Network Tab**: Monitor API calls in DevTools
4. **Local Testing**: Set invalid API key to test fallbacks

---

## Production Checklist

- [ ] API key securely stored in `.env`
- [ ] Error handling tested (invalid key, network failure)
- [ ] Rate limiting reviewed for expected load
- [ ] Timeout handling implemented (if needed)
- [ ] Logging/analytics integrated (optional)
- [ ] User consent for camera/microphone
- [ ] GDPR compliance for recording storage
- [ ] Mobile responsiveness tested
