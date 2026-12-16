# Product Requirements Document (PRD)
# LLM Multi-Tester & Benchmark Workbench

## 1. Executive Summary
The **LLM Multi-Tester & Benchmark Workbench** is a high-performance, developer-first benchmarking and prompt engineering suite designed for comparing, analyzing, and stress-testing Large Language Models across OpenAI-compatible APIs, Ollama, vLLM, LM Studio, Groq, and LiteLLM proxies.

---

## 2. Target Audience & Core Use Cases
- **AI Engineers & Researchers**: Benchmarking inference latency, TTFB, tokens/sec, and output quality across multiple models simultaneously.
- **Prompt Engineers**: Testing and refining system prompts, web-grounded queries, evaluating response fidelity, and analyzing token-level diffs.
- **Product & Engineering Teams**: Storing historical test runs, syncing metrics to Supabase (PostgreSQL), and exporting/importing data for analysis (CSV, JSON, shareable links).

---

## 3. Core Features & Functional Requirements

### 3.1. Multi-Model Inference & Execution Engine
- **Sequential & Parallel Execution**: Support for sequential runs and parallel concurrent workers (1–10 threads).
- **Real-Time Cancellation (Stop Control)**: Red **Stop** button placed beside **Generate** (both in the sticky action bar and top header) immediately aborts in-flight HTTP/SSE requests via `AbortController`, preserves any streamed partial tokens, and marks stopped models cleanly without false timeout flags.
- **SSE Streaming**: Real-time Server-Sent Events (SSE) token streaming with Time-to-First-Byte (TTFB) measurement and live speed calculations.
- **Timeout Management**: Configurable per-request timeouts (default 300s) with quick presets to accommodate local models and reasoning chains.
- **Bulk Retry**: One-click bulk retry for failed, pending, or idle results from the results toolbar.
- **Compact Execution Controls**: Parallel Mode, Stream Tokens (SSE), Request Timeout, and Supabase Sync condensed into a single-line control bar with rollover sub-option popovers.

### 3.2. Prompt Engineering, Web Search & System Prompt Layer
- **Custom System Prompt Injection**: Enable/disable system directives with model-specific targeting or global application ("all models" vs. "specific models").
- **Web Search & Grounding**: Toggleable Web Search mode (`Off`, `Google Grounding`, `DuckDuckGo`, `Tavily AI`) passed in the inference payload.
- **Built-in Personas & Presets**: Concise Expert, Deep Analyst, Code Architect.
- **Prompt Test Suites**: Internet & Web Search Presets (5 live-web prompts), Nerdy Kings Test Battery (18 advanced reasoning and coding prompts), HTML Games Generators, and Classic Benchmarks.
- **Custom Headers & Authentication**: Two-way synced sub-editable Header Table form and raw header textarea with `LITELLM_PROXY_API_KEY` environment detection, automatic prepending, and one-click header verification.
- **Model Selector Modal**: Deduplicated model list with multi-token filtering, highlighted query matches, All/Selected/Unselected filter chips, and bulk Select/Unselect controls.

### 3.3. Advanced Data Visualization & Comparison
- **Minimized Single-Line Results Toolbar**: `Results [X Models]` header with rollover sub-option bubbles for View Mode, Status Filter, Sorting, Bulk Retry, and Status Legend.
- **Split View, Network Waterfall, Cards, Compare, & XY Graph**:
  - *Split / Cards*: Detailed model outputs with full Markdown rendering in **Formatted** view (headings, bold/italic/strikethrough, GFM tables, lists/task lists, fenced code blocks with copy, blockquotes, safe links), Raw text, `.MD` source, live HTML sandbox preview, and TTS audio player.
  - *DevTools Network Waterfall*: Sub-millisecond timing breakdown (Queue, Request, TTFB, Download, Total Duration).
  - *Model Comparison (Diff View)*: Side-by-side comparison with token-level insertions, deletions, and modifications.
  - *XY Capability Graph*: Interactive scatter plot of latency vs. speed/tokens with mouseover tooltips and zoom controls.

### 3.4. Persistence, Sync, Import & Export
- **Local History**: Persistent storage of past benchmark sessions in `localStorage` (last 50 runs).
- **Supabase Cloud Sync**: PostgreSQL cloud persistence with graceful network failure handling, auto-sync, test connection, and sync log monitoring.
- **Import History Dialog**: Dedicated Import modal accessible from the History toolbar supporting native JSON file browsing, drag-and-drop upload, and direct JSON pasting with endpoint/header restoration.
- **Export Formats**: JSON export bundles and CSV export for spreadsheets.
- **Shareable Links**: URL hash parameter encoding full benchmark configuration and successful results for instant sharing.

### 3.5. UI/UX Architecture
- **Collapsible Sidebar Accordion & Always-Visible Generate Bar**: Configuration and History collapsed by default and Prompt active by default, with a sticky **Generate / Stop / Clear** action bar positioned outside the Prompt container so execution controls remain always visible.
- **Multi-Theme Support**: Light, Dark, Sepia Light, Sepia Dark, and Greenish Sepia themes.
- **Responsive Layout**: Resizable sidebar with drag handles and touch support.

---

## 4. Technical Architecture & Tech Stack
- **Frontend**: React 19, Vite, TypeScript, Tailwind CSS 4, Lucide React, Framer Motion.
- **Markdown Engine**: Custom XSS-safe React Markdown & GFM renderer (`MarkdownRenderer`) with zero `dangerouslySetInnerHTML`.
- **Backend / Proxy**: OpenAI-compatible REST API integration with robust error parsing, cancellation (`AbortController`), and timeout handling.
- **Database & Storage**: Supabase (PostgreSQL) + `localStorage`.
- **Testing**: Vitest & Testing Library (70+ unit tests across UI and utility modules with 100% passing rate).

---

## 5. Non-Functional Requirements
- **Performance**: Sub-200ms micro-interaction response times; real-time streaming updates without UI blocking.
- **Reliability**: Graceful error handling for gateway timeouts, user aborts, network drops, and API failures with actionable troubleshooting advice.
- **Security**: Client-side API key and header handling via secure custom headers, optional env-backed `LITELLM_PROXY_API_KEY` verification, and sanitized Markdown link rendering.

---

## 6. Future Roadmap
- Headless CLI runner for CI/CD pipeline integration.
- Automated regression testing and baseline comparisons.
- Advanced cost-per-token analytics and tracking.
