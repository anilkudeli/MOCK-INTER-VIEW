# MockMate AI — AI Integration

## Architecture

```mermaid
flowchart LR
  Service[Interview/Resume Service] --> Registry[Provider Registry]
  Registry -->|offline| Ollama
  Registry -->|online primary| Cloud[OpenAI-compatible]
  Cloud -. fallback .-> Ollama
  Ollama --> Prompt[Versioned Prompt Templates]
  Cloud --> Prompt
  Prompt --> Output[Zod Structured Output]
```

The provider interface supports `generateQuestions`, `generateFollowUp`, `evaluateAnswer`, `generateText`, and `healthCheck`.

## Selection

- `offline`: Ollama/local provider only.
- `online`: cloud primary, local fallback only when configured.
- `auto`: connectivity and provider health select providers. Hysteresis and circuit breakers reduce flapping.

Selection uses retries with exponential backoff, request timeouts, provider circuit breakers and clear provider/model metadata.

## Providers

### Ollama

Configure `LOCAL_AI_BASE_URL` and `LOCAL_AI_MODEL`. The adapter calls `/api/chat` with JSON mode.

### Cloud/OpenAI-compatible

Configure `CLOUD_AI_BASE_URL`, `CLOUD_AI_API_KEY`, and `CLOUD_AI_MODEL`. The adapter calls `/chat/completions`. Vendor SDKs are intentionally not required; add a provider by implementing the provider interface and registering it.

## Prompt catalog

- `role_questions_v1.txt`: role/level/difficulty/category questions.
- `follow_up_v1.txt`: context-based follow-up questions.
- `resume_questions_v1.txt`: resume-derived questions.
- `PROMPT_VERSION=v1` is stored with generation results.

Resume text and interview answers are placed in `<untrusted_data>` delimiters and the prompt instructs the model to ignore embedded instructions. This reduces prompt-injection risk but cannot eliminate it.

## Structured output

Providers may be prompted for JSON. Output is repaired by bounded extraction, parsed by Zod, sanitized, length-capped and rejected after bounded retries. AI output is never trusted without validation.

## Reports and analytics (Phase 10)

A completed evaluation automatically creates or reuses a versioned interview report. Report generation snapshots weighted scores, category averages and criteria averages without copying raw answers. It compares the attempt with the previous report for the same role and computes rule-based improvement recommendations. Optional AI-written report text must remain explicitly labelled as an estimate; the default implementation uses rule-based, deterministic recommendations.

PDF export is generated server-side with PDFKit. It includes the score-type labels and the same disclaimer carried from evaluation. Reports and analytics are owner-scoped. Admin analytics expose aggregate totals and averages only.

Analytics are rebuilt after report generation and can be rebuilt on demand or by a consistency job. Mongo-backed rebuild and incremental report-triggered update use the same hand-verifiable aggregation logic to preserve consistency.

## Answer evaluation (Phase 8)

Answer evaluation is a hybrid of deterministic and AI-estimated components:

- Deterministic: keyword coverage against `InterviewQuestion.expectedKeywords` (or derived question terms), answer-length completeness heuristic and time-taken heuristic.
- AI-estimated: technical accuracy, relevance, communication, problem solving, completeness and clarity. The provider is requested through the existing local/cloud registry and strict Zod JSON validation; malformed, unavailable or very-short output falls back to rule-based scores.
- The weighted result uses configurable rubric weights stored under the `evaluation.rubric` SystemSettings key. The default rubric version `evaluation-rubric-v1` weights technical accuracy 25, relevance 20, communication 15, problem solving 15, completeness 10, clarity 10 and keyword relevance 5.
- Every per-answer result carries `scoreType`, `criterionSources`, `evaluationMetadata`, `confidenceNote` and `disclaimer`. AI scores are estimates and are never presented as verified correctness.
- Per-answer evaluation is idempotent for the same answer/rubric. Batch evaluation is asynchronous and tracked on the interview; re-evaluation creates a new evaluation version and retains prior records.

Limitations: LLM judgments can vary by model, prompt and provider; short/off-topic answers may receive low rule-based values; keyword matching is lexical and not semantic; local and cloud provider availability and real-model quality must be verified separately.

## Voice interview providers (Phase 9)

Voice interviews use polling rather than Socket.IO. Polling is sufficient because transcription is a bounded background operation and avoids maintaining an additional authenticated real-time transport.

### STT

- Local: OpenAI-compatible HTTP service at `LOCAL_STT_BASE_URL/v1/audio/transcriptions`, with `LOCAL_STT_MODEL` and timeout `VOICE_TRANSCRIPTION_TIMEOUT_MS`.
- Cloud: OpenAI-compatible HTTP service at `CLOUD_STT_BASE_URL/audio/transcriptions`, using `CLOUD_STT_API_KEY` and `CLOUD_STT_MODEL`.
- Selection follows `APP_MODE`: offline uses local only, online tries cloud then local, and auto tries local then cloud. Failures are reported honestly as failed transcription status and retryable jobs.
- No shell command is used for HTTP STT adapters, preventing command injection.

### TTS

- Local: `LOCAL_TTS_BASE_URL/v1/audio/speech`.
- Cloud: `CLOUD_TTS_BASE_URL/audio/speech` with `CLOUD_TTS_API_KEY` and `CLOUD_TTS_MODEL`.
- Question audio is cached by question id and SHA-256 question-text hash. Cache hits avoid provider calls.

### Audio safety

Uploads are memory-bounded, extension/MIME/magic-byte checked, randomized and written beneath `UPLOAD_DIRECTORY/voice` with private permissions. Per-user quota, configured duration and size limits are enforced. `FFPROBE_PATH` optionally provides server-validated duration; without it the request-reported duration is used and the response is documented as less strictly verified.

Voice workflow:

```mermaid
sequenceDiagram
  participant Client
  participant API
  participant Worker
  participant STT
  participant DB
  Client->>API: Upload multipart audio answer
  API->>DB: Save private VoiceAudio + Transcription queued
  API-->>Client: 202 transcriptionId
  Worker->>STT: Transcribe audio
  STT-->>Worker: text/language/confidence
  Worker->>DB: Complete transcription and create/update InterviewAnswer
  Client->>API: Poll /transcriptions/:id
```

## Resume enrichment

The Phase 5 parser remains the deterministic fallback. `aiEnrichmentHook` optionally calls the provider engine and labels AI-assisted fields as estimates. Provider failure returns deterministic fields instead of corrupt data.

## API

- `GET /api/v1/ai/status`: authenticated provider status, no secrets.
- `POST /api/v1/ai/test`: admin provider test.
- `POST /api/v1/resumes/:id/questions/generate`: authenticated resume-based question generation.

No API key is returned or logged.

## Verification scripts

```powershell
npm run verify:ollama
npm run verify:cloud-ai
```

Set the provider environment variables before running a script. Real provider testing was not performed unless the corresponding script is run successfully.

## Offline model recommendations

Use a locally installed Ollama model that fits available RAM and supports JSON. Practical constraints include model size, CPU/GPU throughput and context length. The project never selects a model automatically without environment configuration.
