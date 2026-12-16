# LLM Multi-Tester Project Development History

## Recent Updates

### Latest Features & Fixes:
1. **Red Stop Button, Formatted Markdown Renderer & Import Dialog**
   - Added a red **Stop** button right next to **Generate** in the sticky action bar (plus a compact red Stop control in the top header) backed by `AbortController` to abort active fetch/SSE streams immediately without misclassifying aborts as timeouts.
   - Added `MarkdownRenderer` component so the default **Formatted** output view renders full Markdown (headings, bold/italic/strikethrough, GFM tables, lists/task lists, fenced code blocks with copy buttons, blockquotes, and sanitized links).
   - Added `ImportHistoryModal` dialog triggered by the **Import** button (with `sr-only` file input + `<label>` activation, drag-and-drop zone, and direct JSON paste fallback).

2. **Always-Visible Sticky Generate Action Bar**
   - Moved the **Generate** and **Clear Results** bar outside `#section-prompt` into a sticky bottom bar inside the sidebar so controls remain visible even when Prompt is collapsed or scrolled.

3. **Model Selector Modal Filtering Fixes**
   - Fixed visual filtering contrast across light/dark themes, added model ID deduplication, multi-token filtering, `<mark>` match highlighting, All/Selected/Unselected filter chips, and scroll-to-top on filter changes.

4. **Minimized Single-Line Toolbars & Compact Config Strip**
   - Shrunk Parallel Mode, Stream Tokens (SSE), Request Timeout, and Supabase Sync into a single-line 4-column bar (`config-quick-toggles-bar`) with hover detail/preset popovers.
   - Minimized the Results header (`results-header-toolbar`) onto a single compact line with `Results [X Models]` and rollover sub-option bubbles.

5. **Header Table Form & `LITELLM_PROXY_API_KEY` Verification**
   - Removed hardcoded `x-litellm-api-key` defaults and added a two-way synced sub-editable Header Table form with **Verify** action that prepends `LITELLM_PROXY_API_KEY` from environment variables when available.

6. **Web Search Grounding & Internet Presets**
   - Added Web Search checkbox/provider selector (`Off`, `Google Grounding`, `DuckDuckGo`, `Tavily AI`) and 5 Internet & Web Search prompt presets.
   - Hardened Supabase `Failed to fetch` network error handling so offline/unreachable Supabase instances never cause unhandled runtime errors.

7. **Earlier Milestones**:
   - Collapsible sidebar defaults (Config & History collapsed, Prompt active)
   - Target Messages preview & column resizer fix
   - Audio previewer for TTS responses
   - Database result ratings & Supabase sync logging
   - System prompt injection layer & XY capability chart
   - Nerdy Kings prompt presets (18 prompts) & HTML Games presets
   - Multi-theme engine (Light, Dark, Sepia variants)

## Project Overview
The LLM Multi-Tester & Benchmark Workbench is a developer-first, high-precision benchmarking suite for comparing Large Language Models compatible with OpenAI, LiteLLM, vLLM, Ollama, LM Studio, and Groq proxies.

## Technology Stack:
- React 19 with Vite
- TypeScript
- Tailwind CSS 4
- Lucide React for icons
- Framer Motion for animations
- Custom XSS-safe Markdown & GFM renderer (`MarkdownRenderer`)
- Supabase for backend/database
- Vitest & Testing Library (70+ unit tests)