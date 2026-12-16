# LLM Multi-Tester & Benchmark Workbench

A developer-first, high-precision benchmarking and comparison suite for Large Language Model (LLM) endpoints compatible with OpenAI, LiteLLM, vLLM, Ollama, LM Studio, and Groq proxies.

---

## 🚀 Key Capabilities

### 1. Multi-Model Execution, Live Cancellation & Real-Time Benchmarking
- **Sequential or Parallel Dispatch**: Test multiple models consecutively or run concurrent queries with configurable parallel worker limits (1–10 threads).
- **Always-Visible Action Bar with Red Stop Control**: Sticky **Generate**, red **Stop**, and **Clear Results** bar placed outside the Prompt card so execution and cancellation stay reachable even when panels are collapsed or scrolled. Clicking **Stop** immediately cancels active `fetch`/SSE streams via `AbortController`.
- **Server-Sent Events (SSE) Streaming**: Low-latency token streaming that prevents 50-second idle gateway disconnects while measuring true Time-To-First-Byte (TTFB) and real-time generation velocity (tokens/sec).
- **Compact Single-Line Execution Strip**: Parallel Mode, Stream Tokens (SSE), Request Timeout, and Supabase Sync fit on a single compact row with hover detail/preset popovers.
- **Fastest Model Anchor & Highlight**: One-click navigation to the fastest responding model in any run.

### 2. Rich Formatted Markdown Output & Multi-Mode Result Viewer
- **Formatted (Markdown)**: Renders headings, bold/italic/strikethrough, inline code, fenced code blocks with copy button, GFM tables, nested/task lists, blockquotes, and sanitized links cleanly in all themes.
- **Raw & `.MD` Source**: Inspect exact raw text or Markdown source syntax.
- **HTML Live Preview & Audio Player**: Sandboxed iframe preview for HTML snippets and native audio player with download for TTS endpoints.

### 3. Custom System Prompt Injection & Web Search Grounding
- **Web Search & Grounding**: Toggleable web search mode (`Off`, `Google Grounding`, `DuckDuckGo`, `Tavily AI`) alongside 5 dedicated Internet & Web Search prompt presets.
- **Model-Specific Targeting**: Inject custom system directives into the payload for select models or globally across all models, with quick personas ("Concise Expert", "Deep Analyst", "Code Architect").

### 4. Interactive XY Capability & Benchmark Graph
- **Dynamic Axis Metrics**: Plot Latency, Generation Speed (tok/s), Total Tokens, Completion Tokens, or TTFB.
- **Mouseover Capabilities Card**: Inspect context window size, modalities, parameter counts, specializations, and run telemetry.

### 5. Chrome DevTools-Grade Network Waterfall & Single-Line Results Toolbar
- **Compact Toolbar**: Single-line `Results [X Models]` bar with rollover popovers for View Mode (`Split`, `Network`, `Cards`, `Compare`, `Graph`), Status Filter, Sorting, Bulk Retry, and Status Legend.
- **Sub-Millisecond Timing Breakdown**: Queueing, Request Sent, Waiting (TTFB), and Content Download waterfall bars.

### 6. Token-Level Model Comparison & Diff Viewer
- Side-by-side or inline comparison of outputs from any two models with word/token diff highlighting and similarity scores.

### 7. Themes & Accessibility
- Multi-theme engine supporting **Light**, **Dark**, **Sepia Dark**, **Sepia Light**, and **Greenish Sepia**.

### 8. Supabase Cloud Sync & History Import/Export
- Automatic or manual cloud sync to PostgreSQL via Supabase.
- Dedicated **Import Dialog** supporting file upload, drag-and-drop `.json`, and direct JSON pasting to restore history sessions, endpoints, and headers, plus one-click JSON and CSV exports.

---

## 🛠️ Configuration Guide

### 1. Setting Up Your API Endpoint
Configure your proxy base URL in the **Configuration** panel:
- **Default Gateway**: `http://localhost:4100/`
- **Ollama**: `http://localhost:11434/`
- **vLLM / Local Server**: `http://localhost:8000/`
- **Groq LPU**: `https://api.groq.com/openai/`

Choose your endpoint format:
- `OpenAI Chat (/v1/chat/completions)` (Recommended)
- `OpenAI Responses (/v1/responses)`
- `OpenAI Legacy Completions (/v1/completions)`
- `Anthropic Messages (/v1/messages)` / `Embeddings` / `Audio TTS` / `Custom`

### 2. Custom Headers & `LITELLM_PROXY_API_KEY`
Manage headers via the **Header Table** editor or raw multiline editor (`Key: Value`, one per line):
- Supports environment variable `LITELLM_PROXY_API_KEY` (server/Vite config) with one-click **Verify** to prepend `x-litellm-api-key: Bearer <key>` cleanly without committing hardcoded secrets.

### 3. Model List Selection
Enter model names (one per line) or click **Fetch Models** to query `/v1/models` and filter/select models using multi-token search and selection status filters.

---

## 🧪 Prompt Presets
- **Internet & Web Search Presets (5)**: Live news, real-time fact verification, tech release tracking, market comparison, and citation synthesis.
- **Nerdy Kings Test Battery (18)**: Reasoning, edge-case math, code generation, ethics, and instruction following.
- **Classic Benchmarks & HTML Games**: Standard capability checks and single-file playable HTML generators.

---

## 📋 License & Compatibility
- **License**: Apache-2.0
- **Standard**: Compatible with OpenAI REST API v1 specification.
