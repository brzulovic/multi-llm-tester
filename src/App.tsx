/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import { 
  Play, 
  Settings, 
  Layers, 
  Zap, 
  Clock, 
  Hash, 
  Terminal, 
  CheckCircle2, 
  AlertCircle, 
  Loader2,
  Cpu,
  RefreshCw,
  Copy,
  Trash2,
  ChevronDown,
  ChevronUp,
  Search,
  Plus,
  X,
  List,
  History,
  Download,
  Upload,
  Calendar,
  ChevronRight,
  Activity,
  BarChart2,
  LayoutGrid,
  Maximize2,
  CheckSquare,
  Square,
  Shuffle,
  PanelLeftClose,
  PanelLeftOpen,
  UploadCloud,
  FileJson,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  Sun,
  Moon,
  Database,
  GitCompare,
  Sparkles,
  FileSpreadsheet,
  ArrowDownAZ,
  ArrowUpAZ,
  Coffee,
  Leaf,
  BookOpen,
  Check,
  Server,
  Globe,
  Filter,
  TrendingUp,
  GripVertical,
  Code,
  FileText,
  Eye,
  EyeOff,
  Share2,
  Volume2,
  ShieldCheck
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { ModelResult, HistoryEntry } from "./types";
import { NetworkWaterfallPanel } from "./components/NetworkWaterfallPanel";
import { DevToolsTimingDetail } from "./components/DevToolsTimingDetail";
import { SupabaseConfigModal } from "./components/SupabaseConfigModal";
import { ModelComparisonView } from "./components/ModelComparisonView";
import { ModelXYGraph } from "./components/ModelXYGraph";
import { DocumentationModal } from "./components/DocumentationModal";
import { SystemPromptModal } from "./components/SystemPromptModal";
import { MarkdownRenderer } from "./components/MarkdownRenderer";
import { ImportHistoryModal } from "./components/ImportHistoryModal";
import { COMMON_TEST_PROMPTS, NERDY_KINGS_PROMPTS, CLASSIC_TEST_PROMPTS, HTMLGAMES_TEST_PROMPTS, INTERNET_TEST_PROMPTS } from "./data/prompts";
import { convertHistoryToCSV, downloadCSV } from "./lib/csvExport";
import {
  buildApiUrl,
  parseApiUrl,
  ENDPOINT_TYPES,
  DEFAULT_API_PRESETS,
  ApiPreset
} from "./lib/apiUrl";
import { 
  insertBenchmarkRunToSupabase, 
  getSupabaseConfig, 
  isSupabaseConfigured 
} from "./lib/supabase";
import {
  CustomHeaderRow,
  getEnvLiteLLMProxyApiKey,
  formatLiteLLMAuthValue,
  prependLiteLLMKeyToHeaders,
  parseCustomHeadersToRows,
  serializeRowsToCustomHeaders,
  verifyAndSyncCustomHeaders,
  HeaderVerificationResult,
} from "./lib/customHeaders";

export type ThemeMode = 'light' | 'dark' | 'sepia-light' | 'sepia-dark' | 'sepia-green';

export const THEME_OPTIONS: { id: ThemeMode; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'dark', label: 'Dark', icon: Moon },
  { id: 'sepia-light', label: 'Sepia Light', icon: BookOpen },
  { id: 'sepia-dark', label: 'Sepia Dark', icon: Coffee },
  { id: 'sepia-green', label: 'Greenish Sepia', icon: Leaf },
];

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("llm_tester_theme") as ThemeMode | null;
      if (saved && ['light', 'dark', 'sepia-light', 'sepia-dark', 'sepia-green'].includes(saved)) {
        return saved;
      }
      if (window.matchMedia?.("(prefers-color-scheme: dark)").matches) return "dark";
    }
    return "light";
  });

  const [isThemeMenuOpen, setIsThemeMenuOpen] = useState(false);
  const themeMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove("dark", "theme-light", "theme-dark", "theme-sepia-light", "theme-sepia-dark", "theme-sepia-green");
    root.classList.add(`theme-${theme}`);
    if (theme === "dark" || theme === "sepia-dark") {
      root.classList.add("dark");
    }
    try {
      localStorage.setItem("llm_tester_theme", theme);
    } catch {}
  }, [theme]);

  // Close theme menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (themeMenuRef.current && !themeMenuRef.current.contains(e.target as Node)) {
        setIsThemeMenuOpen(false);
      }
    };
    if (isThemeMenuOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      return () => document.removeEventListener("mousedown", handleClickOutside);
    }
  }, [isThemeMenuOpen]);

  const toggleTheme = () => {
    const currentIndex = THEME_OPTIONS.findIndex(t => t.id === theme);
    const nextIndex = (currentIndex + 1) % THEME_OPTIONS.length;
    setTheme(THEME_OPTIONS[nextIndex].id);
  };

  const [proxyBaseUrl, setProxyBaseUrl] = useState<string>(() => {
    return localStorage.getItem("benchmark_proxy_base_url") || "http://localhost:4100/";
  });
  const [endpointType, setEndpointType] = useState<string>(() => {
    return localStorage.getItem("benchmark_endpoint_type") || "/v1/chat/completions";
  });
  const [customEndpointPath, setCustomEndpointPath] = useState<string>("");
  const [apiPresets, setApiPresets] = useState<ApiPreset[]>(() => {
    try {
      const saved = localStorage.getItem("benchmark_api_presets");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {
      console.error("Failed to load saved API presets", e);
    }
    return DEFAULT_API_PRESETS;
  });
  const [showAddApiModal, setShowAddApiModal] = useState<boolean>(false);
  const [newApiName, setNewApiName] = useState<string>("");
  const [newApiUrl, setNewApiUrl] = useState<string>("");
  const [copiedEndpoint, setCopiedEndpoint] = useState<boolean>(false);
  const [copiedTargetMessages, setCopiedTargetMessages] = useState<boolean>(false);

  const endpoint = buildApiUrl(proxyBaseUrl, endpointType, customEndpointPath);

  const setEndpoint = (newFullUrl: string) => {
    if (!newFullUrl) return;
    const parsed = parseApiUrl(newFullUrl);
    setProxyBaseUrl(parsed.baseUrl);
    setEndpointType(parsed.endpointType);
    if (parsed.customPath) {
      setCustomEndpointPath(parsed.customPath);
    } else {
      setCustomEndpointPath("");
    }
    try {
      localStorage.setItem("benchmark_proxy_base_url", parsed.baseUrl);
      localStorage.setItem("benchmark_endpoint_type", parsed.endpointType);
    } catch (_) {}
  };

  const handleProxyBaseUrlChange = (newUrl: string) => {
    setProxyBaseUrl(newUrl);
    try {
      localStorage.setItem("benchmark_proxy_base_url", newUrl);
    } catch (_) {}
  };

  const handleEndpointTypeChange = (newType: string) => {
    setEndpointType(newType);
    try {
      localStorage.setItem("benchmark_endpoint_type", newType);
    } catch (_) {}
  };

  const selectApiPreset = (preset: ApiPreset) => {
    setProxyBaseUrl(preset.baseUrl);
    try {
      localStorage.setItem("benchmark_proxy_base_url", preset.baseUrl);
    } catch (_) {}
  };

  const handleAddApiPreset = () => {
    if (!newApiUrl.trim()) return;
    const trimmedUrl = newApiUrl.trim();
    const formattedUrl = trimmedUrl.endsWith('/') ? trimmedUrl : `${trimmedUrl}/`;
    const name = newApiName.trim() || formattedUrl.replace(/^https?:\/\//, '').replace(/\/$/, '');
    const newPreset: ApiPreset = {
      id: `custom-${Date.now()}`,
      name,
      baseUrl: formattedUrl,
      isCustom: true
    };
    const updated = [...apiPresets, newPreset];
    setApiPresets(updated);
    try {
      localStorage.setItem("benchmark_api_presets", JSON.stringify(updated));
      localStorage.setItem("benchmark_proxy_base_url", formattedUrl);
    } catch (_) {}
    setProxyBaseUrl(formattedUrl);
    setNewApiName("");
    setNewApiUrl("");
    setShowAddApiModal(false);
  };

  const handleDeleteCustomPreset = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = apiPresets.filter(p => p.id !== id);
    setApiPresets(updated);
    try {
      localStorage.setItem("benchmark_api_presets", JSON.stringify(updated));
    } catch (_) {}
  };

  const copyCombinedEndpoint = () => {
    navigator.clipboard?.writeText(endpoint);
    setCopiedEndpoint(true);
    setTimeout(() => setCopiedEndpoint(false), 2000);
  };
  const envLiteLLMProxyKey = getEnvLiteLLMProxyApiKey();
  const [customHeaders, setCustomHeaders] = useState<string>(() =>
    prependLiteLLMKeyToHeaders("", envLiteLLMProxyKey)
  );
  const [headerTableRows, setHeaderTableRows] = useState<CustomHeaderRow[]>(() =>
    parseCustomHeadersToRows(prependLiteLLMKeyToHeaders("", envLiteLLMProxyKey))
  );
  const [showHeadersTableForm, setShowHeadersTableForm] = useState<boolean>(true);
  const [maskedHeaderRows, setMaskedHeaderRows] = useState<Record<string, boolean>>({});
  const [headerVerifyStatus, setHeaderVerifyStatus] = useState<HeaderVerificationResult | null>(null);
  const [showEndpointField, setShowEndpointField] = useState<boolean>(true);
  const [showCustomHeadersField, setShowCustomHeadersField] = useState<boolean>(true);
  const [modelList, setModelList] = useState("free");
  const [prompt, setPrompt] = useState("Describe all your capabilities, including your name and a detailed description of your model architecture and features.");
  const [isParallel, setIsParallel] = useState(false);
  const [parallelCount, setParallelCount] = useState(2);
  const [results, setResults] = useState<ModelResult[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [availableModels, setAvailableModels] = useState<string[]>([]);
  const [isFetchingModels, setIsFetchingModels] = useState(false);
  const [showModelSelector, setShowModelSelector] = useState(false);
  const [modelSearch, setModelSearch] = useState("");
  const [modelFilterMode, setModelFilterMode] = useState<'all' | 'selected' | 'unselected'>('all');
  const modelSelectorListRef = useRef<HTMLDivElement>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [viewMode, setViewMode] = useState<"split" | "waterfall" | "cards" | "compare" | "graph">("split");
  const [comparisonModelAId, setComparisonModelAId] = useState<string | undefined>();
  const [comparisonModelBId, setComparisonModelBId] = useState<string | undefined>();
  const [selectedPresetId, setSelectedPresetId] = useState<string>("");
  const [selectedResultId, setSelectedResultId] = useState<string | null>(null);
  const [timeoutSeconds, setTimeoutSeconds] = useState<number>(300); // Default 300s (5m) to allow 50s+ local models
  const [streamResponse, setStreamResponse] = useState<boolean>(true); // Streams SSE tokens to prevent idle timeout
  const [showLeftColumn, setShowLeftColumn] = useState<boolean>(true);
  const [sidebarWidth, setSidebarWidth] = useState<number>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("llm_tester_sidebar_width");
      if (saved) {
        const parsed = parseInt(saved, 10);
        if (!isNaN(parsed) && parsed >= 260 && parsed <= 1200) {
          return parsed;
        }
      }
    }
    return 380;
  });
  const [isDraggingSidebar, setIsDraggingSidebar] = useState<boolean>(false);
  const dragStartXRef = useRef<number>(0);
  const startWidthRef = useRef<number>(380);
  const mainContainerRef = useRef<HTMLDivElement>(null);
  const [isLgScreen, setIsLgScreen] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      return window.innerWidth >= 1024;
    }
    return true;
  });

  useEffect(() => {
    const handleResize = () => {
      setIsLgScreen(window.innerWidth >= 1024);
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const handleSidebarDragStart = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsDraggingSidebar(true);
    dragStartXRef.current = e.clientX;
    startWidthRef.current = sidebarWidth;

    if (typeof document !== "undefined") {
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';
    }

    const handleMouseMove = (moveEvent: MouseEvent) => {
      moveEvent.preventDefault();
      const deltaX = moveEvent.clientX - dragStartXRef.current;
      const minWidth = 260;
      const maxWidth = Math.max(minWidth, Math.min(1000, window.innerWidth - 300));
      const newWidth = Math.max(minWidth, Math.min(maxWidth, Math.round(startWidthRef.current + deltaX)));
      setSidebarWidth(newWidth);
    };

    const handleMouseUp = () => {
      setIsDraggingSidebar(false);
      if (typeof document !== "undefined") {
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
      }
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
  };

  const handleSidebarTouchStart = (e: React.TouchEvent) => {
    if (!e.touches[0]) return;
    setIsDraggingSidebar(true);
    dragStartXRef.current = e.touches[0].clientX;
    startWidthRef.current = sidebarWidth;

    const handleTouchMove = (moveEvent: TouchEvent) => {
      if (!moveEvent.touches[0]) return;
      const deltaX = moveEvent.touches[0].clientX - dragStartXRef.current;
      const minWidth = 260;
      const maxWidth = Math.max(minWidth, Math.min(1000, window.innerWidth - 300));
      const newWidth = Math.max(minWidth, Math.min(maxWidth, Math.round(startWidthRef.current + deltaX)));
      setSidebarWidth(newWidth);
    };

    const handleTouchEnd = () => {
      setIsDraggingSidebar(false);
      window.removeEventListener("touchmove", handleTouchMove);
      window.removeEventListener("touchend", handleTouchEnd);
    };

    window.addEventListener("touchmove", handleTouchMove, { passive: true });
    window.addEventListener("touchend", handleTouchEnd);
  };

  useEffect(() => {
    try {
      localStorage.setItem("llm_tester_sidebar_width", String(sidebarWidth));
    } catch {
      // ignore
    }
  }, [sidebarWidth]);

  const [importStatus, setImportStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [isImportModalOpen, setIsImportModalOpen] = useState<boolean>(false);
  const [isDraggingOver, setIsDraggingOver] = useState<boolean>(false);
  const historyFileInputRef = useRef<HTMLInputElement>(null);
  const sessionStartTimeRef = useRef<number>(0);
  const activeControllersRef = useRef<Set<AbortController>>(new Set());
  const isCancelledRef = useRef<boolean>(false);

  // Custom System Prompt configuration & model-specific injection
  const [customSystemPrompt, setCustomSystemPrompt] = useState<string>(
    "You are a meticulous technical analyst. Provide step-by-step reasoning, edge-case evaluation, and in-depth analysis."
  );
  const [enableSystemPrompt, setEnableSystemPrompt] = useState<boolean>(false);
  const [systemPromptMode, setSystemPromptMode] = useState<'specific' | 'all'>('specific');
  const [systemPromptTargetModels, setSystemPromptTargetModels] = useState<string[]>([]);
  const [showSystemPromptField, setShowSystemPromptField] = useState<boolean>(false);
  const [isSystemPromptModalOpen, setIsSystemPromptModalOpen] = useState<boolean>(false);
  const [webSearchMode, setWebSearchMode] = useState<'off' | 'grounding' | 'duckduckgo' | 'tavily'>('off');

  const configuredModels = React.useMemo(() => {
    return modelList
      .split("\n")
      .map(m => m.trim())
      .filter(Boolean);
  }, [modelList]);

  const toggleSystemPromptModel = (model: string) => {
    setSystemPromptTargetModels(prev => {
      const exists = prev.some(m => m.toLowerCase() === model.toLowerCase());
      if (exists) {
        return prev.filter(m => m.toLowerCase() !== model.toLowerCase());
      } else {
        return [...prev, model];
      }
    });
  };

  const targetMessages = React.useMemo(() => {
    const willInject = enableSystemPrompt && customSystemPrompt.trim().length > 0;
    const msgs: Array<{ role: string; content: string }> = [];
    if (willInject) {
      msgs.push({ role: "system", content: customSystemPrompt.trim() });
    }
    msgs.push({ role: "user", content: prompt });
    return msgs;
  }, [enableSystemPrompt, customSystemPrompt, prompt]);

  const targetMessagesOneLine = React.useMemo(() => {
    const isEmbeddings = endpoint.includes('/embeddings');
    const isAudio = endpoint.includes('/v1/audio/speech');
    if (isEmbeddings || isAudio) {
      return JSON.stringify({ input: prompt.trim() }).trim();
    }
    return JSON.stringify(targetMessages).trim();
  }, [endpoint, prompt, targetMessages]);

  const curlMessageContent = React.useMemo(() => {
    const isEmbeddings = endpoint.includes('/embeddings');
    const isAudio = endpoint.includes('/v1/audio/speech');
    const model = configuredModels[0] || "model-name";

    let bodyPayload: Record<string, any> = { model };
    if (isEmbeddings) {
      bodyPayload.input = prompt;
    } else if (isAudio) {
      bodyPayload.input = prompt;
      bodyPayload.voice = 'alloy';
    } else {
      bodyPayload.messages = targetMessages;
      if (streamResponse) {
        bodyPayload.stream = true;
      }
      if (webSearchMode !== 'off') {
        bodyPayload.web_search = true;
        bodyPayload.search_provider = webSearchMode;
        bodyPayload.grounding = true;
      }
    }

    const headersList: string[] = ['Content-Type: application/json'];
    if (customHeaders.trim()) {
      customHeaders.split("\n").forEach((line) => {
        const trimmed = line.trim();
        if (trimmed) headersList.push(trimmed);
      });
    }

    const headersCurl = headersList.map(h => `  -H "${h.replace(/"/g, '\\"')}"`).join(" \\\n");

    return `curl -X POST "${endpoint}" \\\n${headersCurl} \\\n  -d '${JSON.stringify(bodyPayload)}'`;
  }, [endpoint, customHeaders, configuredModels, prompt, targetMessages, streamResponse, webSearchMode]);

  const copyTargetMessages = () => {
    navigator.clipboard?.writeText(curlMessageContent);
    setCopiedTargetMessages(true);
    setTimeout(() => setCopiedTargetMessages(false), 2000);
  };

  // Display mode per result: 'formatted' | 'raw' | 'md' | 'html' | 'audio'
  const [resultDisplayModes, setResultDisplayModes] = useState<Record<string, 'formatted' | 'raw' | 'md' | 'html' | 'audio'>>({});
  const [isSupabaseModalOpen, setIsSupabaseModalOpen] = useState<boolean>(false);
  const [supabaseSyncStatus, setSupabaseSyncStatus] = useState<{
    status: 'idle' | 'syncing' | 'synced' | 'error';
    message?: string;
    runId?: string;
    timestamp?: number;
  } | null>(null);
  const [supabaseSyncLogs, setSupabaseSyncLogs] = useState<Array<{
    id: string;
    timestamp: number;
    status: 'success' | 'error' | 'syncing';
    message: string;
    runId?: string;
  }>>([]);
  const lastInsertedRunIdRef = useRef<string | null>(null);

  // Documentation & Reference Modal state
  const [isDocsModalOpen, setIsDocsModalOpen] = useState<boolean>(false);
  const [docsModalTab, setDocsModalTab] = useState<'docs' | 'api' | 'privacy'>('docs');

  const openDocs = (tab: 'docs' | 'api' | 'privacy' = 'docs') => {
    setDocsModalTab(tab);
    setIsDocsModalOpen(true);
  };

  type SidebarTab = "config" | "prompt" | "history" | "all";
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>("prompt");

  const [collapsed, setCollapsed] = useState({
    config: typeof import.meta !== 'undefined' && import.meta.env?.MODE === 'test' ? false : true,
    prompt: false,
    history: true
  });

  const configSectionRef = useRef<HTMLDivElement>(null);
  const promptSectionRef = useRef<HTMLDivElement>(null);
  const historySectionRef = useRef<HTMLDivElement>(null);

  const goToSection = (tab: SidebarTab) => {
    setSidebarTab(tab);
    if (!showLeftColumn) {
      setShowLeftColumn(true);
    }

    if (tab === "config") {
      setCollapsed(prev => ({ ...prev, config: false }));
      if (typeof window !== "undefined" && window.history?.replaceState) {
        window.history.replaceState(null, "", "#section-config");
      }
      setTimeout(() => {
        if (configSectionRef.current?.scrollIntoView) {
          configSectionRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      }, 50);
    } else if (tab === "prompt") {
      setCollapsed(prev => ({ ...prev, prompt: false }));
      if (typeof window !== "undefined" && window.history?.replaceState) {
        window.history.replaceState(null, "", "#section-prompt");
      }
      setTimeout(() => {
        if (promptSectionRef.current?.scrollIntoView) {
          promptSectionRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      }, 50);
    } else if (tab === "history") {
      setCollapsed(prev => ({ ...prev, history: false }));
      if (typeof window !== "undefined" && window.history?.replaceState) {
        window.history.replaceState(null, "", "#section-history");
      }
      setTimeout(() => {
        if (historySectionRef.current?.scrollIntoView) {
          historySectionRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      }, 50);
    } else if (tab === "all") {
      setCollapsed({ config: false, prompt: false, history: false });
      if (typeof window !== "undefined" && window.history?.replaceState) {
        window.history.replaceState(null, "", "#section-config");
      }
      setTimeout(() => {
        if (configSectionRef.current?.scrollIntoView) {
          configSectionRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      }, 50);
    }
  };

  const switchSidebarTab = goToSection;

  useEffect(() => {
    if (!showLeftColumn || typeof IntersectionObserver === "undefined") return;

    const sections = [
      { id: "section-config", tab: "config" as SidebarTab },
      { id: "section-prompt", tab: "prompt" as SidebarTab },
      { id: "section-history", tab: "history" as SidebarTab },
    ];

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.find((e) => e.isIntersecting);
        if (visible) {
          const match = sections.find((s) => s.id === visible.target.id);
          if (match && sidebarTab !== "all") {
            setSidebarTab(match.tab);
          }
        }
      },
      { threshold: 0.25 }
    );

    sections.forEach(({ id }) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [showLeftColumn, sidebarTab]);

  // Load history from localStorage on mount
  useEffect(() => {
    const savedHistory = localStorage.getItem("llm_tester_history");
    if (savedHistory) {
      try {
        setHistory(JSON.parse(savedHistory));
      } catch (e) {
        console.error("Failed to parse history", e);
      }
    }
  }, []);

  // Save history to localStorage whenever it changes
  useEffect(() => {
    localStorage.setItem("llm_tester_history", JSON.stringify(history));
  }, [history]);

  const toggleSection = (section: keyof typeof collapsed) => {
    setCollapsed(prev => ({ ...prev, [section]: !prev[section] }));
  };

  const fetchModels = async () => {
    setIsFetchingModels(true);
    try {
      // Derive models endpoint from proxy base URL or chat completions endpoint
      const modelsUrl = buildApiUrl(proxyBaseUrl, "/v1/models") || endpoint.replace(/chat\/completions\/?$/, "models");
      
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };

      if (customHeaders.trim()) {
        customHeaders.split("\n").forEach((line) => {
          const [key, ...valueParts] = line.split(":");
          if (key && valueParts.length > 0) {
            headers[key.trim()] = valueParts.join(":").trim();
          }
        });
      }

      const response = await fetch(modelsUrl, { headers });
      if (!response.ok) throw new Error(`Failed to fetch models: ${response.status}`);
      
      const data = await response.json();
      // OpenAI format is { data: [{ id: "model-id", ... }, ...] }
      const models = Array.from(
        new Set<string>(
          (data.data || [])
            .map((m: any) => (typeof m?.id === 'string' ? m.id.trim() : ''))
            .filter(Boolean)
        )
      ).sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base', numeric: true }));
      setAvailableModels(models);
      setModelFilterMode('all');
      setShowModelSelector(true);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to fetch models");
    } finally {
      setIsFetchingModels(false);
    }
  };

  const getFilteredAvailableModels = (
    searchQuery: string = modelSearch,
    filterMode: 'all' | 'selected' | 'unselected' = modelFilterMode,
    selectedSet: Set<string> = new Set<string>(modelList.split("\n").map(m => m.trim()).filter(Boolean))
  ) => {
    const tokens = searchQuery.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return availableModels.filter((m) => {
      const lower = m.toLowerCase();
      if (tokens.length > 0 && !tokens.every((t) => lower.includes(t))) {
        return false;
      }
      if (filterMode === 'selected') return selectedSet.has(m);
      if (filterMode === 'unselected') return !selectedSet.has(m);
      return true;
    });
  };

  const renderHighlightedModelName = (model: string, searchQuery: string) => {
    const tokens = Array.from(new Set(searchQuery.trim().split(/\s+/).filter(Boolean)));
    if (tokens.length === 0) return model;
    const escaped = tokens
      .sort((a, b) => b.length - a.length)
      .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const regex = new RegExp(`(${escaped.join('|')})`, 'gi');
    const parts = model.split(regex);
    return parts.map((part, idx) =>
      tokens.some((t) => part.toLowerCase() === t.toLowerCase()) ? (
        <mark
          key={`${model}-hl-${idx}`}
          className="bg-amber-200/80 dark:bg-amber-500/35 text-gray-900 dark:text-amber-100 rounded-xs px-0.5 font-bold"
        >
          {part}
        </mark>
      ) : (
        <React.Fragment key={`${model}-tx-${idx}`}>{part}</React.Fragment>
      )
    );
  };

  const toggleModel = (model: string) => {
    const currentModels = modelList.split("\n").map(m => m.trim()).filter(Boolean);
    if (currentModels.includes(model)) {
      setModelList(currentModels.filter(m => m !== model).join("\n"));
    } else {
      setModelList(currentModels.length > 0 ? `${currentModels.join("\n")}\n${model}` : model);
    }
  };

  const addModel = toggleModel;

  const selectAllModels = () => {
    const currentSet = new Set<string>(modelList.split("\n").map(m => m.trim()).filter(Boolean));
    const matching = getFilteredAvailableModels(modelSearch, modelFilterMode, currentSet);
    matching.forEach(m => currentSet.add(m));
    setModelList(Array.from(currentSet).join("\n"));
  };

  const unselectAllModels = () => {
    const currentModels = modelList.split("\n").map(m => m.trim()).filter(Boolean);
    const currentSet = new Set<string>(currentModels);
    const matching = new Set<string>(getFilteredAvailableModels(modelSearch, modelFilterMode, currentSet));
    const remaining = currentModels.filter(m => !matching.has(m));
    setModelList(remaining.join("\n"));
  };

  const [modelSortOrder, setModelSortOrder] = useState<'none' | 'asc' | 'desc' | 'random'>('none');

  const sortModelList = (direction: 'asc' | 'desc') => {
    const models = modelList.split("\n").map(m => m.trim()).filter(Boolean);
    const compare = (a: string, b: string) => {
      const cmp = a.localeCompare(b, undefined, { sensitivity: 'base', numeric: true });
      return direction === 'asc' ? cmp : -cmp;
    };
    if (models.length > 1) {
      setModelList([...models].sort(compare).join("\n"));
    }
    if (availableModels.length > 1) {
      setAvailableModels(prev => [...prev].sort(compare));
    }
    setModelSortOrder(direction);
  };

  const shuffleModelList = () => {
    const shuffleArr = (items: string[]) => {
      const shuffled = [...items];
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }
      if (shuffled.length > 1 && shuffled.every((m, idx) => m === items[idx])) {
        shuffled.reverse();
      }
      return shuffled;
    };
    const models = modelList.split("\n").map(m => m.trim()).filter(Boolean);
    if (models.length > 1) {
      setModelList(shuffleArr(models).join("\n"));
    }
    if (availableModels.length > 1) {
      setAvailableModels(prev => shuffleArr(prev));
    }
    setModelSortOrder('random');
  };

  const exportHistory = () => {
    // Export endpoint, customHeaders, and history sessions
    const exportBundle = {
      version: 1,
      endpoint,
      customHeaders,
      headers: customHeaders,
      exportedAt: new Date().toISOString(),
      history,
    };
    const dataStr = JSON.stringify(exportBundle, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,' + encodeURIComponent(dataStr);
    const exportFileDefaultName = `llm-tester-export-${new Date().toISOString().split('T')[0]}.json`;

    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', exportFileDefaultName);
    linkElement.click();
  };

  const exportHistoryToCSV = () => {
    // If no history and no finished current results, inform the user
    const hasCurrentResults = results.some(r => r.status === 'success' || r.status === 'error');
    if (history.length === 0 && !hasCurrentResults) {
      setImportStatus({
        type: 'error',
        message: 'No benchmark data available to export to CSV yet. Run a prompt test first!'
      });
      return;
    }

    const csvData = convertHistoryToCSV(history, {
      results,
      prompt,
      endpoint
    });

    if (!csvData) {
      setImportStatus({
        type: 'error',
        message: 'No benchmark records found to export to CSV.'
      });
      return;
    }

    downloadCSV(csvData);
    setImportStatus({
      type: 'success',
      message: `Exported benchmark data to CSV successfully! (${history.length > 0 ? history.length + ' history session(s)' : 'Current session'} exported)`
    });
  };

  const handleProcessImportedText = (text: string): boolean => {
    let didSucceed = false;
    try {
      const imported = JSON.parse(text);
      let replacedEndpoint = false;
      let replacedHeaders = false;

      const tryReplaceConfig = (sourceObj: any) => {
        if (sourceObj && typeof sourceObj === 'object') {
          if (typeof sourceObj.endpoint === 'string' && sourceObj.endpoint.trim()) {
            setEndpoint(sourceObj.endpoint.trim());
            setShowEndpointField(true);
            replacedEndpoint = true;
          }
          const headersVal = sourceObj.customHeaders ?? sourceObj.headers;
          if (typeof headersVal === 'string') {
            const nextHeaders = prependLiteLLMKeyToHeaders(headersVal);
            setCustomHeaders(nextHeaders);
            setHeaderTableRows(parseCustomHeadersToRows(nextHeaders));
            setShowCustomHeadersField(true);
            replacedHeaders = true;
          }
        }
      };

      if (Array.isArray(imported)) {
        if (imported.length === 0) {
          setImportStatus({ type: 'error', message: "The imported JSON array is empty." });
          return false;
        }

        // If the first session item has endpoint / headers, replace with new values
        if (imported[0]?.endpoint || imported[0]?.customHeaders !== undefined || imported[0]?.headers !== undefined) {
          tryReplaceConfig(imported[0]);
        }

        if (imported[0].results || imported[0].prompt) {
          setHistory(prev => [...imported, ...prev].slice(0, 100));
          const replacedItems = [replacedEndpoint && "API endpoint", replacedHeaders && "headers"].filter(Boolean).join(" & ");
          setImportStatus({ 
            type: 'success', 
            message: `Imported ${imported.length} history session${imported.length === 1 ? '' : 's'}${replacedItems ? ` and replaced ${replacedItems} with new values!` : '!'}` 
          });
          didSucceed = true;
        } else if (imported[0].modelName) {
          // Array of ModelResult
          const newEntry: HistoryEntry = {
            id: `imported-${Date.now()}`,
            timestamp: Date.now(),
            prompt: prompt || "Imported benchmark results",
            endpoint,
            customHeaders,
            results: imported,
            isParallel: false,
            parallelCount: 2,
            streamResponse: true,
            timeoutSeconds: 300,
            enableSystemPrompt: false,
            systemPromptMode: 'specific',
          };
          setHistory(prev => [newEntry, ...prev].slice(0, 100));
          setImportStatus({ type: 'success', message: "Imported benchmark results as a new history session!" });
          didSucceed = true;
        } else {
          setHistory(prev => [...imported, ...prev].slice(0, 100));
          setImportStatus({ type: 'success', message: `Imported ${imported.length} items to history!` });
          didSucceed = true;
        }
      } else if (imported && typeof imported === 'object') {
        // Extract and replace endpoint and customHeaders from imported object
        tryReplaceConfig(imported);

        if (Array.isArray(imported.history)) {
          // Top-level exported bundle with endpoint, customHeaders, and history
          setHistory(prev => [...imported.history, ...prev].slice(0, 100));
          const replacedItems = [replacedEndpoint && "API endpoint", replacedHeaders && "headers"].filter(Boolean).join(" & ");
          setImportStatus({ 
            type: 'success', 
            message: `Imported ${imported.history.length} history session${imported.history.length === 1 ? '' : 's'}${replacedItems ? ` and replaced ${replacedItems} with new values!` : '!'}` 
          });
          didSucceed = true;
        } else if (imported.results || imported.prompt) {
          const entry: HistoryEntry = {
            id: imported.id || `imported-${Date.now()}`,
            timestamp: imported.timestamp || Date.now(),
            prompt: imported.prompt || "",
            endpoint: imported.endpoint || endpoint,
            customHeaders: imported.customHeaders ?? imported.headers ?? customHeaders,
            results: imported.results || [],
            isParallel: imported.isParallel ?? false,
            parallelCount: imported.parallelCount ?? 2,
            streamResponse: imported.streamResponse ?? true,
            timeoutSeconds: imported.timeoutSeconds ?? 300,
            enableSystemPrompt: imported.enableSystemPrompt ?? false,
            systemPromptMode: imported.systemPromptMode ?? 'specific',
          };
          setHistory(prev => [entry, ...prev].slice(0, 100));
          const replacedItems = [replacedEndpoint && "API endpoint", replacedHeaders && "headers"].filter(Boolean).join(" & ");
          setImportStatus({ 
            type: 'success', 
            message: `History session imported successfully${replacedItems ? ` (replaced ${replacedItems})` : ''}!` 
          });
          didSucceed = true;
        } else if (replacedEndpoint || replacedHeaders) {
          const replacedItems = [replacedEndpoint && "API endpoint", replacedHeaders && "headers"].filter(Boolean).join(" & ");
          setImportStatus({ 
            type: 'success', 
            message: `Replaced ${replacedItems} with new imported values!` 
          });
          didSucceed = true;
        } else {
          throw new Error("Unrecognized JSON format. Expected history session data.");
        }
      } else {
        throw new Error("JSON root must be an array or object.");
      }
    } catch (err: any) {
      setImportStatus({ type: 'error', message: `Failed to import: ${err?.message || "Invalid JSON"}` });
      didSucceed = false;
    }
    setTimeout(() => {
      setImportStatus(null);
    }, 4500);
    return didSucceed;
  };

  const handleFileUpload = (file: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target?.result as string;
      handleProcessImportedText(content);
    };
    reader.onerror = () => {
      setImportStatus({ type: 'error', message: "Failed to read file from disk." });
    };
    reader.readAsText(file);
  };

  const onFileInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      handleFileUpload(file);
    }
    if (event.target) {
      event.target.value = "";
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleFileUpload(file);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingOver(false);
  };

  const loadHistoryEntry = (entry: HistoryEntry) => {
    setPrompt(entry.prompt);
    if (entry.endpoint) {
      setEndpoint(entry.endpoint);
      setShowEndpointField(true);
    }
    const headersVal = entry.customHeaders ?? entry.headers;
    if (typeof headersVal === "string") {
      const nextHeaders = prependLiteLLMKeyToHeaders(headersVal);
      setCustomHeaders(nextHeaders);
      setHeaderTableRows(parseCustomHeadersToRows(nextHeaders));
      setShowCustomHeadersField(true);
    }

    // Ensure when clicking a history run, model list is filled
    const modelsList = (entry.models && entry.models.length > 0)
      ? entry.models
      : (entry.results?.map(r => r.modelName).filter(Boolean) || []);
    if (modelsList.length > 0) {
      setModelList(modelsList.join("\n"));
    }

    if (entry.systemPrompt) {
      setCustomSystemPrompt(entry.systemPrompt);
      setEnableSystemPrompt(true);
    }
    if (entry.systemPromptTargetModels && entry.systemPromptTargetModels.length > 0) {
      setSystemPromptTargetModels(entry.systemPromptTargetModels);
    }
    
    setIsParallel(entry.isParallel ?? false);
    setParallelCount(entry.parallelCount ?? 2);
    setStreamResponse(entry.streamResponse ?? true);
    setTimeoutSeconds(entry.timeoutSeconds ?? 300);
    setEnableSystemPrompt(entry.enableSystemPrompt ?? false);
    setSystemPromptMode(entry.systemPromptMode ?? 'specific');
    setWebSearchMode((entry.webSearchMode as any) ?? 'off');

    setResults(entry.results);
    goToSection("prompt");
  };

  const deleteHistoryEntry = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setHistory(prev => prev.filter(h => h.id !== id));
  };

  const generateResults = async () => {
    if (!prompt.trim() || !modelList.trim()) return;

    const models = modelList
      .split("\n")
      .map((m) => m.trim())
      .filter((m) => m !== "");

    if (models.length === 0) return;

    isCancelledRef.current = false;
    activeControllersRef.current.clear();
    setIsGenerating(true);
    sessionStartTimeRef.current = performance.now();
    const initialResults: ModelResult[] = models.map((model, index) => {
      const willInject = enableSystemPrompt && customSystemPrompt.trim().length > 0 && (
        systemPromptMode === 'all' || 
        systemPromptTargetModels.some(m => m.toLowerCase() === model.toLowerCase())
      );
      return {
        id: `${model}-${index}-${Date.now()}`,
        modelName: model,
        status: "idle",
        output: "",
        hasSystemPrompt: willInject,
        systemPrompt: willInject ? customSystemPrompt : undefined,
        webSearchMode: webSearchMode !== 'off' ? webSearchMode : undefined,
      };
    });

    setResults(initialResults);

    try {
      if (isParallel) {
        await runParallel(initialResults);
      } else {
        await runSequential(initialResults);
      }
    } finally {
      setIsGenerating(false);
    }
  };

  // Effect to save to history when generation finishes
  useEffect(() => {
    if (!isGenerating && results.length > 0 && results.some(r => r.status === 'success' || r.status === 'error')) {
      const newEntry: HistoryEntry = {
        id: `hist-${Date.now()}`,
        timestamp: Date.now(),
        prompt,
        endpoint,
        customHeaders,
        headers: customHeaders,
        results: [...results],
        models: results.map(r => r.modelName),
        systemPrompt: enableSystemPrompt ? customSystemPrompt : undefined,
        systemPromptTargetModels: enableSystemPrompt ? systemPromptTargetModels : undefined,
        isParallel,
        parallelCount,
        streamResponse,
        timeoutSeconds,
        enableSystemPrompt,
        systemPromptMode,
        webSearchMode: webSearchMode !== 'off' ? webSearchMode : undefined,
      };
      
      setHistory(prev => {
        // Prevent duplicate entries if the results haven't changed (e.g. from a re-render)
        if (prev.length > 0 && prev[0].prompt === newEntry.prompt && JSON.stringify(prev[0].results) === JSON.stringify(newEntry.results)) {
          return prev;
        }
        return [newEntry, ...prev].slice(0, 50); // Keep last 50 entries
      });

      // After each run, insert all the results to Supabase if configured and autoSync is enabled
      if (lastInsertedRunIdRef.current !== newEntry.id) {
        lastInsertedRunIdRef.current = newEntry.id;
        const supabaseConfig = getSupabaseConfig();

        if (supabaseConfig.autoSync && isSupabaseConfigured()) {
          setSupabaseSyncStatus({ status: 'syncing', runId: newEntry.id });
          setSupabaseSyncLogs(prev => [
            {
              id: `log-${Date.now()}-syncing`,
              timestamp: Date.now(),
              status: 'syncing',
              message: `Syncing run ${newEntry.id.slice(0, 8)} to Supabase...`,
              runId: newEntry.id
            },
            ...prev
          ].slice(0, 30));

          insertBenchmarkRunToSupabase(newEntry, { isParallel, parallelCount })
            .then((res) => {
              const now = Date.now();
              if (res.success) {
                setSupabaseSyncStatus({
                  status: 'synced',
                  message: `Saved ${res.insertedCount} results to Supabase`,
                  runId: newEntry.id,
                  timestamp: now
                });
                setSupabaseSyncLogs(prev => [
                  {
                    id: `log-${now}-success`,
                    timestamp: now,
                    status: 'success',
                    message: `Successfully saved ${res.insertedCount} results for run ${newEntry.id.slice(0, 8)}`,
                    runId: newEntry.id
                  },
                  ...prev
                ].slice(0, 30));
              } else {
                const errMsg = res.error || 'Failed to insert into Supabase';
                setSupabaseSyncStatus({
                  status: 'error',
                  message: errMsg,
                  runId: newEntry.id
                });
                setSupabaseSyncLogs(prev => [
                  {
                    id: `log-${now}-error`,
                    timestamp: now,
                    status: 'error',
                    message: errMsg,
                    runId: newEntry.id
                  },
                  ...prev
                ].slice(0, 30));
              }
            })
            .catch((err) => {
              const now = Date.now();
              const errMsg = err?.message || 'Error inserting into Supabase';
              setSupabaseSyncStatus({
                status: 'error',
                message: errMsg,
                runId: newEntry.id
              });
              setSupabaseSyncLogs(prev => [
                {
                  id: `log-${now}-error`,
                  timestamp: now,
                  status: 'error',
                  message: errMsg,
                  runId: newEntry.id
                },
                ...prev
              ].slice(0, 30));
            });
        }
      }
    }
  }, [isGenerating]);

  const stopGeneration = () => {
    isCancelledRef.current = true;
    activeControllersRef.current.forEach((ctrl) => {
      try {
        ctrl.abort(new Error("Stopped by user"));
      } catch {
        ctrl.abort();
      }
    });
    activeControllersRef.current.clear();
    setIsGenerating(false);
    setResults((prev) =>
      prev.map((r) =>
        r.status === "pending" || r.status === "idle"
          ? {
              ...r,
              status: "error",
              statusCode: 499,
              statusText: "Stopped",
              isTimeout: false,
              error: "Stopped by user",
            }
          : r
      )
    );
  };

  const runSequential = async (initialResults: ModelResult[]) => {
    for (let i = 0; i < initialResults.length; i++) {
      if (isCancelledRef.current) break;
      await processModel(initialResults[i].id, initialResults[i].modelName);
    }
  };

  const runParallel = async (initialResults: ModelResult[]) => {
    const queue = [...initialResults];
    const active = new Set<string>();
    const limit = Math.max(1, parallelCount);

    return new Promise<void>((resolve) => {
      const next = async () => {
        if ((queue.length === 0 || isCancelledRef.current) && active.size === 0) {
          resolve();
          return;
        }

        while (!isCancelledRef.current && queue.length > 0 && active.size < limit) {
          const item = queue.shift()!;
          active.add(item.id);
          
          processModel(item.id, item.modelName).finally(() => {
            active.delete(item.id);
            next();
          });
        }
      };
      next();
    });
  };

  const retryFailedResults = async () => {
    await bulkRetry('error');
  };

  const bulkRetry = async (status: 'error' | 'pending' | 'idle') => {
    const targets = results.filter((r) => r.status === status);
    if (targets.length === 0 || isGenerating) return;

    isCancelledRef.current = false;
    activeControllersRef.current.clear();
    setIsGenerating(true);
    setResults((prev) =>
      prev.map((r) =>
        r.status === status
          ? { ...r, status: "idle", output: "", error: undefined, isTimeout: undefined }
          : r
      )
    );

    try {
      if (isParallel) {
        const queue = [...targets];
        const runWorker = async () => {
          while (queue.length > 0 && !isCancelledRef.current) {
            const item = queue.shift();
            if (!item) break;
            await processModel(item.id, item.modelName);
          }
        };
        const workers = Array.from(
          { length: Math.min(parallelCount, targets.length) },
          () => runWorker()
        );
        await Promise.all(workers);
      } else {
        for (const item of targets) {
          if (isCancelledRef.current) break;
          await processModel(item.id, item.modelName);
        }
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const handleShare = () => {
    const state = {
      prompt,
      modelList,
      customSystemPrompt,
      isParallel,
      parallelCount,
      streamResponse,
      timeoutSeconds,
      enableSystemPrompt,
      systemPromptMode,
      systemPromptTargetModels,
      webSearchMode,
      results: results.filter(r => r.status === 'success'),
    };
    try {
      const encodedState = btoa(JSON.stringify(state));
      const url = `${window.location.origin}${window.location.pathname}#share=${encodedState}`;
      navigator.clipboard.writeText(url);
      alert('Shareable link copied to clipboard!');
    } catch (e) {
      console.error("Failed to generate share link", e);
      alert("Failed to generate share link");
    }
  };

  const processModel = async (id: string, modelName: string) => {
    if (isCancelledRef.current) return;

    const queueMs = sessionStartTimeRef.current > 0 
      ? Math.max(0, performance.now() - sessionStartTimeRef.current) 
      : 0;

    setResults((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status: "pending", startTimeOffsetMs: queueMs, output: "", error: undefined, isTimeout: undefined } : r))
    );

    const fetchStartTime = performance.now();
    let statusCode = 200;
    let statusText = "OK";
    const controller = new AbortController();
    activeControllersRef.current.add(controller);
    const timeoutTimer = setTimeout(() => {
      controller.abort(new Error(`Client request timed out after ${timeoutSeconds}s`));
    }, timeoutSeconds * 1000);

    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        "X-Request-Timeout": String(timeoutSeconds),
        "Request-Timeout": String(timeoutSeconds),
      };

      if (customHeaders.trim()) {
        customHeaders.split("\n").forEach((line) => {
          const [key, ...valueParts] = line.split(":");
          if (key && valueParts.length > 0) {
            headers[key.trim()] = valueParts.join(":").trim();
          }
        });
      }

      const willInject = enableSystemPrompt && customSystemPrompt.trim().length > 0 && (
        systemPromptMode === 'all' || 
        systemPromptTargetModels.some(m => m.toLowerCase() === modelName.toLowerCase())
      );

      const messages: Array<{ role: string; content: string }> = [];
      if (willInject) {
        messages.push({ role: "system", content: customSystemPrompt.trim() });
      }
      messages.push({ role: "user", content: prompt });

      let bodyPayload: Record<string, any> = {
        model: modelName,
      };

      if (endpoint.includes('/embeddings')) {
        bodyPayload.input = prompt;
      } else if (endpoint.includes('/v1/audio/speech')) {
        bodyPayload.input = prompt;
        bodyPayload.voice = 'alloy'; // Default voice
      } else {
        bodyPayload.messages = messages;
        bodyPayload.stream = streamResponse;
        bodyPayload.timeout = timeoutSeconds;
        bodyPayload.request_timeout = timeoutSeconds;
        if (webSearchMode !== 'off') {
          bodyPayload.web_search = true;
          bodyPayload.search_provider = webSearchMode;
          bodyPayload.grounding = true;
        }
      }

      if (streamResponse && !endpoint.includes('/embeddings') && !endpoint.includes('/v1/audio/speech')) {
        bodyPayload.stream_options = { include_usage: true };
      }

      const response = await fetch(endpoint, {
        method: "POST",
        headers,
        body: JSON.stringify(bodyPayload),
        signal: controller.signal,
      });

      statusCode = response.status;
      statusText = response.statusText || (response.ok ? "OK" : "Error");
      const ttfbEnd = performance.now();
      const ttfbMs = Math.max(1, ttfbEnd - fetchStartTime);

      if (!response.ok) {
        let errorMsg = `HTTP error! status: ${response.status}`;
        let rawDetails = "";
        try {
          const errorText = await response.text();
          rawDetails = errorText;
          try {
            const parsed = JSON.parse(errorText);
            if (parsed.error?.message) {
              errorMsg = parsed.error.message;
            } else if (parsed.message) {
              errorMsg = parsed.message;
            } else if (typeof parsed.error === "string") {
              errorMsg = parsed.error;
            } else if (parsed.detail) {
              errorMsg = typeof parsed.detail === "string" ? parsed.detail : JSON.stringify(parsed.detail);
            }
          } catch {
            if (errorText.trim()) {
              errorMsg = errorText.slice(0, 400);
            }
          }
        } catch {}

        const durationMs = performance.now() - fetchStartTime;
        const isTimeout = 
          response.status === 504 ||
          (response.status === 500 && (
            durationMs >= 45000 ||
            errorMsg.toLowerCase().includes("timeout") ||
            rawDetails.toLowerCase().includes("timeout")
          ));

        const customError: any = new Error(errorMsg);
        customError.isTimeout = isTimeout;
        customError.statusCode = response.status;
        customError.statusText = response.statusText;
        customError.rawDetails = rawDetails;
        throw customError;
      }

      const contentType = response.headers?.get?.("content-type") || "";
      const isSSE = streamResponse && contentType.includes("text/event-stream") && response.body;

      if (isSSE && response.body) {
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let accumulatedOutput = "";
        let promptTokens = 0;
        let completionTokens = 0;
        let totalTokens = 0;
        let firstTokenReceived = false;
        let firstTokenTtfbMs = ttfbMs;
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          if (!firstTokenReceived) {
            firstTokenReceived = true;
            firstTokenTtfbMs = Math.max(1, performance.now() - fetchStartTime);
          }

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() || "";

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed || !trimmed.startsWith("data:")) continue;
            const dataStr = trimmed.replace(/^data:\s*/, "");
            if (dataStr === "[DONE]") continue;

            try {
              const parsed = JSON.parse(dataStr);
              const delta = parsed.choices?.[0]?.delta?.content || parsed.choices?.[0]?.text || "";
              if (delta) {
                accumulatedOutput += delta;
              }
              if (parsed.usage) {
                promptTokens = parsed.usage.prompt_tokens || promptTokens;
                completionTokens = parsed.usage.completion_tokens || completionTokens;
                totalTokens = parsed.usage.total_tokens || totalTokens;
              }
            } catch {}
          }

          // Real-time progress update
          const currentDuration = performance.now() - fetchStartTime;
          const currentCompTokens = completionTokens || Math.max(1, Math.round(accumulatedOutput.length / 4));
          const currentTps = currentCompTokens > 0 ? (currentCompTokens / (currentDuration / 1000)) : 0;

          setResults((prev) =>
            prev.map((r) =>
              r.id === id
                ? {
                    ...r,
                    output: accumulatedOutput,
                    metrics: {
                      promptTokens: promptTokens || Math.round(prompt.length / 4),
                      completionTokens: currentCompTokens,
                      totalTokens: (promptTokens || Math.round(prompt.length / 4)) + currentCompTokens,
                      durationMs: currentDuration,
                      tokensPerSecond: currentTps,
                      ttfbMs: firstTokenTtfbMs,
                      downloadMs: Math.max(1, currentDuration - firstTokenTtfbMs),
                      queueMs,
                      requestSentMs: Math.min(2, Math.round(firstTokenTtfbMs * 0.05)),
                    },
                  }
                : r
            )
          );
        }

        const downloadEnd = performance.now();
        const durationMs = downloadEnd - fetchStartTime;
        const finalPromptTokens = promptTokens || Math.max(1, Math.round(prompt.length / 4));
        const finalCompletionTokens = completionTokens || Math.max(1, Math.round(accumulatedOutput.length / 4));
        const finalTotalTokens = totalTokens || (finalPromptTokens + finalCompletionTokens);
        const tokensPerSecond = finalCompletionTokens > 0 ? (finalCompletionTokens / (durationMs / 1000)) : 0;
        const downloadMs = Math.max(1, durationMs - firstTokenTtfbMs);

        setResults((prev) =>
          prev.map((r) =>
            r.id === id
              ? {
                  ...r,
                  status: "success",
                  statusCode,
                  statusText,
                  startTimeOffsetMs: queueMs,
                  output: accumulatedOutput || "No output received",
                  metrics: {
                    promptTokens: finalPromptTokens,
                    completionTokens: finalCompletionTokens,
                    totalTokens: finalTotalTokens,
                    durationMs,
                    tokensPerSecond,
                    ttfbMs: firstTokenTtfbMs,
                    downloadMs,
                    queueMs,
                    requestSentMs: Math.min(2, Math.round(firstTokenTtfbMs * 0.05)),
                  },
                }
              : r
          )
        );
      } else {
        // Standard JSON or Binary response
        const downloadStart = performance.now();
        
        let output = "";
        let promptTokens = 0;
        let completionTokens = 0;
        let totalTokens = 0;

        if (endpoint.includes('/v1/audio/speech')) {
          const blob = await response.blob();
          const audioObjectUrl = URL.createObjectURL(blob);
          const mimeType = blob.type || contentType.split(';')[0].trim() || 'audio/mpeg';
          output = `Audio file received (${blob.size} bytes)`;

          // Store audio data directly and set display mode to audio
          const downloadMs2 = Math.max(1, performance.now() - downloadStart);
          const durationMs2 = performance.now() - fetchStartTime;

          setResults((prev) =>
            prev.map((r) =>
              r.id === id
                ? {
                    ...r,
                    status: "success",
                    statusCode,
                    statusText,
                    startTimeOffsetMs: queueMs,
                    output,
                    audioUrl: audioObjectUrl,
                    audioBlobSize: blob.size,
                    audioMimeType: mimeType,
                    metrics: {
                      promptTokens: 0,
                      completionTokens: 0,
                      totalTokens: 0,
                      durationMs: durationMs2,
                      tokensPerSecond: 0,
                      ttfbMs,
                      downloadMs: downloadMs2,
                      queueMs,
                      requestSentMs: Math.min(2, Math.round(ttfbMs * 0.05)),
                    },
                  }
                : r
            )
          );

          setResultDisplayModes((prev) => ({ ...prev, [id]: 'audio' }));
          clearTimeout(timeoutTimer);
          return; // Early return — audio result is fully handled
        } else {
          const data = await response.json();
          if (endpoint.includes('/embeddings')) {
            output = JSON.stringify(data.data?.[0]?.embedding || "No embedding found");
            promptTokens = data.usage?.prompt_tokens || 0;
            totalTokens = data.usage?.total_tokens || promptTokens;
          } else {
            output = data.choices?.[0]?.message?.content || data.choices?.[0]?.text || "No output received";
            promptTokens = data.usage?.prompt_tokens || 0;
            completionTokens = data.usage?.completion_tokens || 0;
            totalTokens = data.usage?.total_tokens || (promptTokens + completionTokens);
          }
        }

        const downloadEnd = performance.now();
        const downloadMs = Math.max(1, downloadEnd - downloadStart);
        const durationMs = downloadEnd - fetchStartTime;
        
        const tokensPerSecond = completionTokens > 0 ? (completionTokens / (durationMs / 1000)) : 0;

        setResults((prev) =>
          prev.map((r) =>
            r.id === id
              ? {
                  ...r,
                  status: "success",
                  statusCode,
                  statusText,
                  startTimeOffsetMs: queueMs,
                  output,
                  metrics: {
                    promptTokens,
                    completionTokens,
                    totalTokens,
                    durationMs,
                    tokensPerSecond,
                    ttfbMs,
                    downloadMs,
                    queueMs,
                    requestSentMs: Math.min(2, Math.round(ttfbMs * 0.05)),
                  },
                }
              : r
          )
        );
      }
    } catch (err: any) {
      const durationMs = Math.max(1, performance.now() - fetchStartTime);
      const isUserStop =
        isCancelledRef.current ||
        (err?.message && String(err.message).toLowerCase().includes("stopped by user"));

      const isTimeout =
        !isUserStop && (
          Boolean(err?.isTimeout) ||
          statusCode === 504 ||
          (statusCode === 500 && (
            durationMs >= 45000 ||
            (err?.message && String(err.message).toLowerCase().includes("timeout"))
          )) ||
          (err?.name === "AbortError") ||
          (err?.message && String(err.message).toLowerCase().includes("timed out"))
        );

      const errorMessage = isUserStop
        ? "Stopped by user"
        : (err?.message || (typeof err === "string" ? err : "Unknown error"));

      setResults((prev) =>
        prev.map((r) =>
          r.id === id
            ? {
                ...r,
                status: "error",
                statusCode: isUserStop ? 499 : (statusCode !== 200 ? statusCode : 500),
                statusText: isUserStop ? "Stopped" : (statusText !== "OK" ? statusText : "Error"),
                startTimeOffsetMs: queueMs,
                isTimeout,
                rawErrorDetails: err?.rawDetails,
                metrics: {
                  promptTokens: 0,
                  completionTokens: 0,
                  totalTokens: 0,
                  durationMs,
                  tokensPerSecond: 0,
                  ttfbMs: durationMs,
                  downloadMs: 0,
                  queueMs,
                  requestSentMs: 1,
                },
                error: errorMessage,
              }
            : r
        )
      );
    } finally {
      activeControllersRef.current.delete(controller);
      clearTimeout(timeoutTimer);
    }
  };

  const clearResults = () => {
    setResults([]);
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
  };

  const [sortField, setSortField] = useState<'name' | 'state' | 'time' | 'speed' | 'tokens' | null>(null);
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [filterStatus, setFilterStatus] = useState<'all' | 'success' | 'error' | 'pending' | 'idle'>('all');

  const handleSortChange = (field: 'name' | 'state' | 'time' | 'speed' | 'tokens') => {
    if (sortField === field) {
      if (field === 'speed' || field === 'tokens') {
        if (sortDirection === 'desc') {
          setSortDirection('asc');
        } else {
          setSortField(null);
          setSortDirection('desc');
        }
      } else {
        if (sortDirection === 'asc') {
          setSortDirection('desc');
        } else {
          setSortField(null);
          setSortDirection('asc');
        }
      }
    } else {
      setSortField(field);
      setSortDirection((field === 'speed' || field === 'tokens') ? 'desc' : 'asc');
    }
  };

  const statusCounts = React.useMemo(() => {
    return {
      all: results.length,
      success: results.filter(r => r.status === "success").length,
      error: results.filter(r => r.status === "error").length,
      pending: results.filter(r => r.status === "pending").length,
      idle: results.filter(r => r.status === "idle").length,
    };
  }, [results]);

  const filteredResults = React.useMemo(() => {
    if (filterStatus === 'all') return results;
    return results.filter(r => r.status === filterStatus);
  }, [results, filterStatus]);

  const sortedResults = React.useMemo(() => {
    if (!sortField) return filteredResults;
    return [...filteredResults].sort((a, b) => {
      let cmp = 0;
      if (sortField === 'name') {
        cmp = a.modelName.localeCompare(b.modelName);
      } else if (sortField === 'state') {
        const stateRank: Record<string, number> = {
          success: 1,
          pending: 2,
          error: 3,
          idle: 4
        };
        const rankA = stateRank[a.status] || 99;
        const rankB = stateRank[b.status] || 99;
        cmp = rankA - rankB;
        if (cmp === 0) {
          const codeA = a.statusCode || (a.status === 'success' ? 200 : 500);
          const codeB = b.statusCode || (b.status === 'success' ? 200 : 500);
          cmp = codeA - codeB || a.modelName.localeCompare(b.modelName);
        }
      } else if (sortField === 'time') {
        const timeA = a.metrics?.durationMs ?? (a.status === 'success' ? 0 : 9999999);
        const timeB = b.metrics?.durationMs ?? (b.status === 'success' ? 0 : 9999999);
        cmp = timeA - timeB;
        if (cmp === 0) {
          cmp = a.modelName.localeCompare(b.modelName);
        }
      } else if (sortField === 'speed') {
        const speedA = a.metrics?.tokensPerSecond ?? 0;
        const speedB = b.metrics?.tokensPerSecond ?? 0;
        cmp = speedA - speedB;
        if (cmp === 0) {
          cmp = a.modelName.localeCompare(b.modelName);
        }
      } else if (sortField === 'tokens') {
        const tokA = a.metrics?.totalTokens ?? (a.metrics?.completionTokens ?? 0);
        const tokB = b.metrics?.totalTokens ?? (b.metrics?.completionTokens ?? 0);
        cmp = tokA - tokB;
        if (cmp === 0) {
          cmp = a.modelName.localeCompare(b.modelName);
        }
      }
      return sortDirection === 'asc' ? cmp : -cmp;
    });
  }, [filteredResults, sortField, sortDirection]);

  const finishedResults = results.filter(r => r.status === "success");
  const fastestResult = finishedResults.length > 0
    ? [...finishedResults].sort((a, b) => (a.metrics?.durationMs || 999999) - (b.metrics?.durationMs || 999999))[0]
    : null;

  return (
    <div className={`min-h-screen theme-${theme} ${theme === 'dark' || theme === 'sepia-dark' ? 'dark' : ''} bg-[#F8F9FA] dark:bg-[#0b0f17] text-[#1A1A1A] dark:text-[#E6EDF3] font-sans selection:bg-indigo-100 dark:selection:bg-indigo-900/40 transition-colors duration-200`}>
      {/* Header */}
      <header className="border-b border-gray-200 dark:border-gray-800 bg-white dark:bg-[#111622] sticky top-0 z-30 shadow-md">
        <div className="max-w-[1024px] mx-auto px-4 sm:px-6 py-2.5 sm:py-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 bg-indigo-600 rounded-xl flex items-center justify-center shadow-md shadow-indigo-200 dark:shadow-indigo-950">
              <Layers className="text-white w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-gray-900 dark:text-white leading-tight">LLM Multi-Tester</h1>
              <p className="text-[10px] text-gray-500 dark:text-gray-400 font-semibold uppercase tracking-wider">Sequential & Parallel Benchmarking</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setShowLeftColumn(prev => !prev)}
              data-testid="toggle-left-column-btn"
              className="flex items-center justify-center p-2 bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-xl text-xs font-bold transition-all cursor-pointer border border-gray-200/70 dark:border-gray-700 shadow-2xs"
              title={showLeftColumn ? "Hide configuration and prompt column" : "Show configuration and prompt column"}
              aria-label={showLeftColumn ? "Hide configuration and prompt column" : "Show configuration and prompt column"}
            >
              {showLeftColumn ? (
                <>
                  <PanelLeftClose className="w-4 h-4 text-gray-600 dark:text-gray-400" />
                  <span className="sr-only">Hide Controls</span>
                </>
              ) : (
                <>
                  <PanelLeftOpen className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <span className="sr-only">Show Controls</span>
                </>
              )}
            </button>

            {/* Supabase Database Integration Button */}
            <button
              type="button"
              onClick={() => setIsSupabaseModalOpen(true)}
              data-testid="supabase-config-btn"
              aria-label="Open Supabase database settings"
              title={isSupabaseConfigured() ? "Supabase: Configured (click to configure/sync)" : "Supabase: Click to configure database connection"}
              className="relative flex items-center justify-center p-2 bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-xl text-xs font-bold transition-all cursor-pointer border border-gray-200/70 dark:border-gray-700 shadow-2xs"
            >
              <Database className={`w-4 h-4 ${isSupabaseConfigured() ? 'text-emerald-500' : 'text-gray-400'}`} />
              <span className="sr-only">Supabase</span>
              {supabaseSyncStatus?.status === 'syncing' ? (
                <Loader2 className="w-2.5 h-2.5 animate-spin text-emerald-500 absolute -top-0.5 -right-0.5" />
              ) : isSupabaseConfigured() ? (
                <span className="w-2 h-2 rounded-full bg-emerald-500 absolute -top-0.5 -right-0.5 ring-2 ring-white dark:ring-[#111622]" />
              ) : null}
            </button>

            {/* Share button */}
            <button
              type="button"
              onClick={handleShare}
              data-testid="header-share-btn"
              aria-label="Share benchmark results"
              title="Share benchmark results"
              className="flex items-center justify-center p-2 bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-xl text-xs font-bold transition-all cursor-pointer border border-gray-200/70 dark:border-gray-700 shadow-2xs"
            >
              <Share2 className="w-4 h-4" />
            </button>

            {/* Run Benchmark / Generate Icon-only Blue Button */}
            <button
              type="button"
              onClick={generateResults}
              disabled={isGenerating || !prompt.trim() || !modelList.trim()}
              data-testid="header-generate-btn"
              aria-label="Run benchmark"
              title="Run benchmark"
              className="flex items-center justify-center p-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-all cursor-pointer shadow-md shadow-indigo-200 dark:shadow-indigo-950"
            >
              {isGenerating ? (
                <Loader2 className="w-4 h-4 animate-spin text-white" />
              ) : (
                <Play className="w-4 h-4 fill-white" />
              )}
            </button>

            {/* Stop Benchmark Red Icon Button */}
            <button
              type="button"
              onClick={stopGeneration}
              disabled={!isGenerating}
              data-testid="header-stop-btn"
              aria-label="Stop generation"
              title="Stop generation"
              className="flex items-center justify-center p-2 bg-red-600 hover:bg-red-700 disabled:bg-red-500/40 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl text-xs font-bold transition-all cursor-pointer shadow-md shadow-red-200/60 dark:shadow-red-950/40"
            >
              <Square className="w-4 h-4 fill-white" />
            </button>

            {/* Documentation & Reference Modal button */}
            <button
              type="button"
              onClick={() => openDocs('docs')}
              data-testid="header-docs-btn"
              aria-label="Open Documentation and API Reference"
              title="Documentation (README.md) & API Reference (REFERENCE.md)"
              className="flex items-center justify-center p-2 bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-xl text-xs font-bold transition-all cursor-pointer border border-gray-200/70 dark:border-gray-700 shadow-2xs"
            >
              <BookOpen className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span className="sr-only">Documentation</span>
            </button>

            {/* Theme Picker: Light, Dark, Sepia Light, Sepia Dark, Greenish Sepia */}
            <div className="relative" ref={themeMenuRef}>
              <button
                type="button"
                onClick={() => setIsThemeMenuOpen(prev => !prev)}
                data-testid="theme-toggle-btn"
                aria-label={`Theme: ${THEME_OPTIONS.find(t => t.id === theme)?.label || theme}. Click to choose theme.`}
                title={`Theme: ${THEME_OPTIONS.find(t => t.id === theme)?.label || theme}`}
                className="flex items-center gap-1 p-2 rounded-xl bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 border border-gray-200/70 dark:border-gray-700 transition-all cursor-pointer shadow-2xs text-xs font-bold"
              >
                {theme === 'light' && <Sun className="w-4 h-4 text-amber-500" />}
                {theme === 'dark' && <Moon className="w-4 h-4 text-indigo-400" />}
                {theme === 'sepia-light' && <BookOpen className="w-4 h-4 text-amber-700" />}
                {theme === 'sepia-dark' && <Coffee className="w-4 h-4 text-amber-500" />}
                {theme === 'sepia-green' && <Leaf className="w-4 h-4 text-emerald-600" />}
                <span className="sr-only">
                  {THEME_OPTIONS.find(t => t.id === theme)?.label}
                </span>
                <ChevronDown className={`w-3 h-3 text-gray-400 transition-transform ${isThemeMenuOpen ? 'rotate-180' : ''}`} />
              </button>

              {isThemeMenuOpen && (
                <div 
                  className="absolute right-0 mt-1.5 w-44 bg-white dark:bg-[#161c28] rounded-xl shadow-lg border border-gray-200 dark:border-gray-700 py-1 z-50 text-xs"
                  role="menu"
                >
                  <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500 border-b border-gray-100 dark:border-gray-800">
                    Theme
                  </div>
                  {THEME_OPTIONS.map((opt) => {
                    const Icon = opt.icon;
                    const isSelected = theme === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setTheme(opt.id);
                          setIsThemeMenuOpen(false);
                        }}
                        data-testid={`theme-option-${opt.id}`}
                        className={`w-full flex items-center justify-between px-3 py-1.5 transition-colors cursor-pointer text-left text-xs ${
                          isSelected 
                            ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 font-bold' 
                            : 'text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800/60'
                        }`}
                        role="menuitem"
                      >
                        <div className="flex items-center gap-2">
                          <Icon className="w-3.5 h-3.5 shrink-0" />
                          <span>{opt.label}</span>
                        </div>
                        {isSelected && <Check className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Ready Status Indicator: Moved far right, icons/dot do the job */}
            <div 
              className="flex items-center justify-center p-2 bg-gray-100 dark:bg-gray-800 rounded-xl border border-gray-200/70 dark:border-gray-700 shadow-2xs"
              title={isGenerating ? 'Processing benchmark runs...' : 'Ready to benchmark'}
              aria-label={isGenerating ? 'Processing' : 'Ready'}
              data-testid="status-indicator"
            >
              <div 
                className={`w-2.5 h-2.5 rounded-full ${
                  isGenerating 
                    ? 'bg-amber-500 animate-pulse' 
                    : 'bg-emerald-500 shadow-2xs shadow-emerald-400'
                }`} 
              />
              <span className="sr-only">{isGenerating ? 'Processing...' : 'Ready'}</span>
            </div>
          </div>
        </div>
      </header>

      <main 
        ref={mainContainerRef}
        className={`max-w-[1280px] mx-auto px-4 sm:px-6 py-4 sm:py-5 flex flex-col lg:flex-row gap-4 lg:gap-0 items-start relative ${
          isDraggingSidebar ? 'cursor-col-resize select-none' : ''
        }`}
      >
        {/* Sidebar Controls - Toggled View Column */}
        {showLeftColumn && (
        <div 
          style={{ width: isLgScreen ? `${sidebarWidth}px` : '100%' }}
          className={`space-y-3 shrink-0 ${isDraggingSidebar ? '' : 'transition-[width] duration-75'} lg:pr-2.5 w-full`}
        >
          {/* Column View Section Switcher / Navigation */}
          <div className="bg-white/95 dark:bg-[#111622]/95 rounded-2xl p-1 shadow-xs border border-gray-200/80 dark:border-gray-800 flex items-center gap-1 sticky top-[58px] z-10 backdrop-blur-sm">
            <button 
              type="button"
              data-testid="tab-config"
              aria-label="Go to Configuration section"
              onClick={() => goToSection('config')}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                sidebarTab === 'config'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-gray-100'
              }`}
              title="Go to Configuration section"
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Config</span>
            </button>

            <button 
              type="button"
              data-testid="tab-prompt"
              aria-label="Go to Prompt section"
              onClick={() => goToSection('prompt')}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                sidebarTab === 'prompt'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-gray-100'
              }`}
              title="Go to Prompt section"
            >
              <Terminal className="w-3.5 h-3.5" />
              <span>Prompt</span>
            </button>

            <button 
              type="button"
              data-testid="tab-history"
              aria-label="Go to History section"
              onClick={() => goToSection('history')}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                sidebarTab === 'history'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-gray-100'
              }`}
              title="Go to History section"
            >
              <History className="w-3.5 h-3.5" />
              <span>History</span>
              {history.length > 0 && (
                <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-black ${
                  sidebarTab === 'history' ? 'bg-white/25 text-white' : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300'
                }`}>
                  {history.length}
                </span>
              )}
            </button>

            <button 
              type="button"
              data-testid="tab-all"
              aria-label="View all sections"
              onClick={() => goToSection('all')}
              className={`p-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                sidebarTab === 'all'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-gray-400 dark:text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-700 dark:hover:text-gray-300'
              }`}
              title="View all sections stacked"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>

            <div className="h-4 w-px bg-gray-200 dark:bg-gray-800 mx-0.5" />

            {/* Column Visibility Toggle Button */}
            <button
              type="button"
              data-testid="toggle-visibility-button"
              aria-label="Toggle Column Visibility"
              onClick={() => setShowLeftColumn(false)}
              className="flex items-center gap-1 py-1.5 px-2 rounded-xl text-xs font-bold transition-all cursor-pointer text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-rose-600 dark:hover:text-rose-400"
              title="Hide controls column"
            >
              <PanelLeftClose className="w-3.5 h-3.5" />
              <span className="text-[11px] font-semibold"></span>
            </button>
          </div>

          {/* Configuration View */}
          <div id="section-config" ref={configSectionRef} className="scroll-mt-24 transition-all duration-300">
            <section className="bg-white dark:bg-[#111622] rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 overflow-hidden">
              <button 
                onClick={() => toggleSection('config')}
                data-testid="config-section-toggle-btn"
                className="w-full flex items-center justify-between px-4 py-3 sm:px-5 sm:py-3.5 text-gray-900 dark:text-gray-100 font-semibold hover:bg-gray-50 dark:hover:bg-gray-800/40 transition-colors"
              >
              <div className="flex items-center gap-2">
                <Settings className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <h2>Configuration</h2>
              </div>
              {collapsed.config ? <ChevronDown className="w-4 h-4 text-gray-400" /> : <ChevronUp className="w-4 h-4 text-gray-400" />}
            </button>
            
            <AnimatePresence>
              {!collapsed.config && (
                <motion.div 
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="px-4 pb-4 space-y-3 border-t border-gray-50 dark:border-gray-800/60 pt-3 sm:px-5 sm:pb-4"
                >
                  <div>
                    <div 
                      onClick={() => setShowEndpointField(prev => !prev)}
                      className="flex items-center justify-between cursor-pointer select-none mb-1 group"
                      role="button"
                      tabIndex={0}
                      aria-expanded={showEndpointField}
                      aria-label="Toggle API Endpoint input field"
                      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setShowEndpointField(prev => !prev); } }}
                      data-testid="toggle-endpoint-field"
                    >
                      <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors cursor-pointer">
                        API Endpoint
                      </label>
                      <div className="flex items-center gap-1.5 text-[11px] text-gray-400 dark:text-gray-500 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                        {!showEndpointField && endpoint && (
                          <span className="text-[10px] font-mono text-gray-400 dark:text-gray-500 truncate max-w-[140px] hidden sm:inline">
                            {endpoint.replace(/^https?:\/\//, '')}
                          </span>
                        )}
                        {showEndpointField ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      </div>
                    </div>
                    {showEndpointField && (
                      <div className="space-y-2.5 pt-1" data-testid="endpoint-input-container">
                        {/* API Base URL presets row & Add API */}
                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <span className="text-[11px] font-semibold text-gray-600 dark:text-gray-300 flex items-center gap-1">
                              <Server className="w-3.5 h-3.5 text-indigo-500" />
                              <span>API Base URL</span>
                            </span>
                            <button
                              type="button"
                              onClick={() => setShowAddApiModal(prev => !prev)}
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 cursor-pointer"
                              data-testid="add-api-btn"
                              title="Add custom API Base URL"
                            >
                              <Plus className="w-3 h-3" />
                              <span>Add API</span>
                            </button>
                          </div>

                          {/* Quick API presets chips */}
                          <div className="flex flex-wrap gap-1 mb-2">
                            {apiPresets.map((preset) => {
                              const isSelected = proxyBaseUrl.replace(/\/+$/, '') === preset.baseUrl.replace(/\/+$/, '');
                              return (
                                <div key={preset.id} className="inline-flex items-center">
                                  <button
                                    type="button"
                                    onClick={() => selectApiPreset(preset)}
                                    className={`px-2 py-0.5 text-[11px] font-medium rounded-lg transition-colors cursor-pointer border ${
                                      isSelected
                                        ? 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-400 dark:border-indigo-600 text-indigo-700 dark:text-indigo-300 font-semibold'
                                        : 'bg-white dark:bg-[#111622] border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:border-gray-300 dark:hover:border-gray-600'
                                    }`}
                                    title={preset.baseUrl}
                                    data-testid={`preset-${preset.id}`}
                                  >
                                    {preset.name}
                                  </button>
                                  {preset.isCustom && (
                                    <button
                                      type="button"
                                      onClick={(e) => handleDeleteCustomPreset(preset.id, e)}
                                      className="ml-0.5 text-gray-400 hover:text-red-500 p-0.5 rounded cursor-pointer"
                                      title="Remove preset"
                                    >
                                      <Trash2 className="w-2.5 h-2.5" />
                                    </button>
                                  )}
                                </div>
                              );
                            })}
                          </div>

                          {/* Inline Add API Form */}
                          {showAddApiModal && (
                            <div className="p-2.5 mb-2 bg-gray-100/90 dark:bg-[#161c28] border border-gray-200 dark:border-gray-700 rounded-xl space-y-1.5 text-xs animate-in fade-in duration-150">
                              <div className="text-[11px] font-semibold text-gray-700 dark:text-gray-200">Add API Base URL</div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                <input
                                  type="text"
                                  placeholder="Name (e.g. Local vLLM)"
                                  value={newApiName}
                                  onChange={(e) => setNewApiName(e.target.value)}
                                  className="px-2 py-1 bg-white dark:bg-[#0b0f17] border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-gray-100 rounded-lg text-xs outline-none focus:border-indigo-500"
                                  data-testid="new-api-name-input"
                                />
                                <input
                                  type="text"
                                  placeholder="http://localhost:8000/"
                                  value={newApiUrl}
                                  onChange={(e) => setNewApiUrl(e.target.value)}
                                  className="px-2 py-1 bg-white dark:bg-[#0b0f17] border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-gray-100 rounded-lg text-xs font-mono outline-none focus:border-indigo-500"
                                  data-testid="new-api-url-input"
                                />
                              </div>
                              <div className="flex justify-end gap-1.5 pt-1">
                                <button
                                  type="button"
                                  onClick={() => setShowAddApiModal(false)}
                                  className="px-2 py-0.5 text-[11px] text-gray-500 hover:text-gray-700 dark:text-gray-400 cursor-pointer"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  onClick={handleAddApiPreset}
                                  className="px-2.5 py-0.5 text-[11px] font-medium bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 cursor-pointer"
                                  data-testid="save-new-api-btn"
                                >
                                  Save
                                </button>
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Custom Proxy Base URL input field */}
                        <div>
                          <label htmlFor="proxy-base-url-input" className="block text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase mb-1">
                            Custom Proxy Base URL
                          </label>
                          <div className="relative">
                            <Globe className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                            <input 
                              id="proxy-base-url-input"
                              type="text" 
                              value={proxyBaseUrl}
                              onChange={(e) => handleProxyBaseUrlChange(e.target.value)}
                              data-testid="custom-proxy-base-url-input"
                              className="w-full pl-9 pr-3 py-1.5 bg-gray-50 dark:bg-[#0b0f17] border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-gray-100 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all font-mono"
                              placeholder="http://localhost:4100/"
                            />
                          </div>
                        </div>

                        {/* Endpoint Type Select Box */}
                        <div>
                          <label htmlFor="endpoint-type-select" className="block text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase mb-1">
                            Endpoint Type
                          </label>
                          <select
                            id="endpoint-type-select"
                            value={endpointType}
                            onChange={(e) => handleEndpointTypeChange(e.target.value)}
                            data-testid="endpoint-type-select"
                            className="w-full px-3 py-1.5 bg-gray-50 dark:bg-[#0b0f17] border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-gray-100 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all font-mono cursor-pointer"
                          >
                            {ENDPOINT_TYPES.map(opt => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label} ({opt.description})
                              </option>
                            ))}
                          </select>
                          {endpointType === 'custom' && (
                            <div className="mt-1.5">
                              <input
                                type="text"
                                value={customEndpointPath}
                                onChange={(e) => setCustomEndpointPath(e.target.value)}
                                placeholder="/v1/custom/endpoint"
                                className="w-full px-3 py-1.5 bg-gray-50 dark:bg-[#0b0f17] border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-gray-100 rounded-xl text-xs font-mono focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none"
                                data-testid="custom-endpoint-path-input"
                              />
                            </div>
                          )}
                        </div>

                        {/* Combined Effective Target URL Preview */}
                        <div className="flex items-center justify-between p-2 rounded-xl bg-gray-100/80 dark:bg-[#161c28]/80 border border-gray-200/60 dark:border-gray-700/60 text-xs">
                          <div className="flex items-center gap-1.5 overflow-hidden min-w-0 mr-2">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 shrink-0">Target URL:</span>
                            <span className="font-mono text-[11px] text-indigo-600 dark:text-indigo-400 truncate" title={endpoint} data-testid="target-endpoint-display">
                              {endpoint}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={copyCombinedEndpoint}
                            className="shrink-0 p-1 rounded-md text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer"
                            title="Copy full target endpoint URL"
                            aria-label="Copy full target endpoint URL"
                            data-testid="copy-endpoint-btn"
                          >
                            {copiedEndpoint ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                        </div>

                        {/* Target Messages Preview */}
                        <div className="flex items-center justify-between p-2 rounded-xl bg-gray-100/80 dark:bg-[#161c28]/80 border border-gray-200/60 dark:border-gray-700/60 text-xs mt-1.5">
                          <div className="flex items-center gap-1.5 overflow-hidden min-w-0 mr-2">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 shrink-0">Target Messages:</span>
                            <span 
                              className="font-mono text-[11px] text-indigo-600 dark:text-indigo-400 truncate whitespace-nowrap" 
                              title={curlMessageContent} 
                              data-testid="target-messages-display"
                            >
                              {targetMessagesOneLine}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={copyTargetMessages}
                            className="shrink-0 p-1 rounded-md text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer"
                            title="Copy full target messages curl command"
                            aria-label="Copy full target messages curl command"
                            data-testid="copy-messages-btn"
                          >
                            {copiedTargetMessages ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  <div>
                    <div 
                      onClick={() => setShowCustomHeadersField(prev => !prev)}
                      className="flex items-center justify-between cursor-pointer select-none mb-1 group"
                      role="button"
                      tabIndex={0}
                      aria-expanded={showCustomHeadersField}
                      aria-label="Toggle Custom Headers textarea field"
                      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setShowCustomHeadersField(prev => !prev); } }}
                      data-testid="toggle-headers-field"
                    >
                      <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors cursor-pointer">
                        Custom Headers (one per line)
                      </label>
                      <div className="flex items-center gap-1.5 text-[11px] text-gray-400 dark:text-gray-500 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                        {!showCustomHeadersField && (
                          <span className="text-[10px] text-gray-400 dark:text-gray-500 hidden sm:inline">
                            {customHeaders.trim() ? `${customHeaders.trim().split('\n').length} configured` : 'none'}
                          </span>
                        )}
                        {showCustomHeadersField ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      </div>
                    </div>
                    {showCustomHeadersField && (
                      <div className="space-y-2">
                        <textarea 
                          value={customHeaders}
                          onChange={(e) => {
                            const nextVal = e.target.value;
                            setCustomHeaders(nextVal);
                            setHeaderTableRows(parseCustomHeadersToRows(nextVal));
                            setHeaderVerifyStatus(null);
                          }}
                          data-testid="custom-headers-textarea"
                          className="w-full px-3 py-2 bg-gray-50 dark:bg-[#0b0f17] border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-gray-100 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all min-h-[64px] font-mono leading-relaxed"
                          placeholder="x-litellm-api-key: Bearer sk-1234"
                        />

                        {/* Sub Editable Table Form + LITELLM_PROXY_API_KEY Verify/Prepend */}
                        <div
                          data-testid="custom-headers-table-panel"
                          className="rounded-xl border border-gray-200/80 dark:border-gray-800 bg-gray-50/70 dark:bg-[#0b0f17]/80 overflow-hidden"
                        >
                          <div className="px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-1.5 border-b border-gray-200/70 dark:border-gray-800 bg-white/60 dark:bg-[#111622]/60">
                            <button
                              type="button"
                              onClick={() => setShowHeadersTableForm(prev => !prev)}
                              className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-gray-600 dark:text-gray-300 hover:text-indigo-600 dark:hover:text-indigo-400 cursor-pointer"
                              data-testid="toggle-headers-subtable"
                            >
                              <span>Header Table</span>
                              <span className="px-1.5 py-0.5 rounded bg-gray-200/80 dark:bg-gray-800 text-[9px] font-mono text-gray-600 dark:text-gray-400">
                                {headerTableRows.length}
                              </span>
                              {envLiteLLMProxyKey ? (
                                <span
                                  className="px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 text-[9px] font-semibold normal-case"
                                  title="LITELLM_PROXY_API_KEY detected in environment"
                                >
                                  env: LITELLM_PROXY_API_KEY
                                </span>
                              ) : null}
                              {showHeadersTableForm ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                            </button>

                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  const result = verifyAndSyncCustomHeaders(customHeaders);
                                  if (result.updatedHeaders !== customHeaders) {
                                    setCustomHeaders(result.updatedHeaders);
                                    setHeaderTableRows(parseCustomHeadersToRows(result.updatedHeaders));
                                  }
                                  setHeaderVerifyStatus(result);
                                }}
                                data-testid="verify-headers-btn"
                                title="Verify headers syntax & prepend LITELLM_PROXY_API_KEY if set in env"
                                className="flex items-center gap-1 px-2 py-0.5 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 rounded-md text-[10px] font-bold transition-colors cursor-pointer"
                              >
                                <ShieldCheck className="w-3 h-3" />
                                <span>Verify</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  const existingIdx = headerTableRows.findIndex(
                                    r => r.key.trim().toLowerCase() === 'x-litellm-api-key'
                                  );
                                  if (existingIdx !== -1) {
                                    setShowHeadersTableForm(true);
                                    return;
                                  }
                                  const envVal = getEnvLiteLLMProxyApiKey();
                                  const newRow: CustomHeaderRow = {
                                    id: `hdr-${Date.now()}`,
                                    key: 'x-litellm-api-key',
                                    value: envVal ? formatLiteLLMAuthValue(envVal) : 'Bearer ',
                                  };
                                  const nextRows = [newRow, ...headerTableRows];
                                  setHeaderTableRows(nextRows);
                                  setCustomHeaders(serializeRowsToCustomHeaders(nextRows));
                                  setHeaderVerifyStatus(null);
                                  setShowHeadersTableForm(true);
                                }}
                                data-testid="add-litellm-header-btn"
                                title="Add editable x-litellm-api-key header row"
                                className="flex items-center gap-1 px-2 py-0.5 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/50 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 rounded-md text-[10px] font-bold transition-colors cursor-pointer"
                              >
                                <Plus className="w-2.5 h-2.5" />
                                <span>x-litellm-api-key</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  const newRow: CustomHeaderRow = {
                                    id: `hdr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                                    key: '',
                                    value: '',
                                  };
                                  setHeaderTableRows(prev => [...prev, newRow]);
                                  setShowHeadersTableForm(true);
                                }}
                                data-testid="add-header-row-btn"
                                title="Add new editable header row"
                                className="flex items-center gap-1 px-2 py-0.5 bg-white hover:bg-gray-100 dark:bg-[#161c28] dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-700 rounded-md text-[10px] font-bold transition-colors cursor-pointer"
                              >
                                <Plus className="w-2.5 h-2.5" />
                                <span>Row</span>
                              </button>
                            </div>
                          </div>

                          {headerVerifyStatus && (
                            <div
                              data-testid="headers-verify-status"
                              className={`px-2.5 py-1.5 text-[10px] font-medium border-b border-gray-200/70 dark:border-gray-800 flex items-center justify-between gap-2 ${
                                headerVerifyStatus.valid
                                  ? 'bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-amber-50/80 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300'
                              }`}
                            >
                              <span className="truncate">{headerVerifyStatus.message}</span>
                              <button
                                type="button"
                                onClick={() => setHeaderVerifyStatus(null)}
                                aria-label="Dismiss header verification status"
                                className="text-current opacity-70 hover:opacity-100 cursor-pointer shrink-0"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          )}

                          {showHeadersTableForm && (
                            <div className="p-2">
                              {headerTableRows.length === 0 ? (
                                <div className="text-[11px] text-gray-400 dark:text-gray-500 text-center py-2">
                                  No headers configured. Click <span className="font-semibold text-indigo-500">+ x-litellm-api-key</span> or <span className="font-semibold">+ Row</span>, or set <code className="font-mono text-[10px]">LITELLM_PROXY_API_KEY</code> in env.
                                </div>
                              ) : (
                                <div className="overflow-x-auto">
                                  <table data-testid="custom-headers-table" className="w-full text-left border-collapse">
                                    <thead>
                                      <tr className="text-[9px] font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500 border-b border-gray-200/70 dark:border-gray-800">
                                        <th className="pb-1 pr-1.5 w-[42%]">Header</th>
                                        <th className="pb-1 pr-1.5 w-[48%]">Value</th>
                                        <th className="pb-1 text-right w-[10%]"></th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-200/50 dark:divide-gray-800/60">
                                      {headerTableRows.map((row, idx) => {
                                        const isSensitive = /key|token|auth|secret/i.test(row.key);
                                        const isMasked = maskedHeaderRows[row.id] ?? isSensitive;
                                        return (
                                          <tr key={row.id} data-testid={`header-table-row-${idx}`}>
                                            <td className="py-1 pr-1.5">
                                              <input
                                                type="text"
                                                value={row.key}
                                                onChange={(e) => {
                                                  const nextRows = headerTableRows.map((r, rIdx) =>
                                                    rIdx === idx ? { ...r, key: e.target.value } : r
                                                  );
                                                  setHeaderTableRows(nextRows);
                                                  setCustomHeaders(serializeRowsToCustomHeaders(nextRows));
                                                  setHeaderVerifyStatus(null);
                                                }}
                                                placeholder="x-litellm-api-key"
                                                aria-label={`Header name row ${idx + 1}`}
                                                className="w-full px-2 py-1 text-[11px] font-mono bg-white dark:bg-[#111622] border border-gray-200 dark:border-gray-700 rounded-md text-gray-800 dark:text-gray-200 outline-none focus:ring-1 focus:ring-indigo-500"
                                              />
                                            </td>
                                            <td className="py-1 pr-1.5">
                                              <div className="relative flex items-center">
                                                <input
                                                  type={isMasked ? 'password' : 'text'}
                                                  value={row.value}
                                                  onChange={(e) => {
                                                    const nextRows = headerTableRows.map((r, rIdx) =>
                                                      rIdx === idx ? { ...r, value: e.target.value } : r
                                                    );
                                                    setHeaderTableRows(nextRows);
                                                    setCustomHeaders(serializeRowsToCustomHeaders(nextRows));
                                                    setHeaderVerifyStatus(null);
                                                  }}
                                                  placeholder="Bearer ..."
                                                  aria-label={`Header value row ${idx + 1}`}
                                                  className="w-full px-2 py-1 pr-6 text-[11px] font-mono bg-white dark:bg-[#111622] border border-gray-200 dark:border-gray-700 rounded-md text-gray-800 dark:text-gray-200 outline-none focus:ring-1 focus:ring-indigo-500"
                                                />
                                                {isSensitive && (
                                                  <button
                                                    type="button"
                                                    onClick={() =>
                                                      setMaskedHeaderRows(prev => ({
                                                        ...prev,
                                                        [row.id]: !isMasked,
                                                      }))
                                                    }
                                                    title={isMasked ? 'Show header value' : 'Mask header value'}
                                                    aria-label={isMasked ? `Show header value row ${idx + 1}` : `Hide header value row ${idx + 1}`}
                                                    className="absolute right-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 cursor-pointer"
                                                  >
                                                    {isMasked ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                                                  </button>
                                                )}
                                              </div>
                                            </td>
                                            <td className="py-1 text-right">
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  const nextRows = headerTableRows.filter((_, rIdx) => rIdx !== idx);
                                                  setHeaderTableRows(nextRows);
                                                  setCustomHeaders(serializeRowsToCustomHeaders(nextRows));
                                                  setHeaderVerifyStatus(null);
                                                }}
                                                title="Remove header"
                                                aria-label={`Remove header row ${idx + 1}`}
                                                className="p-1 text-gray-400 hover:text-red-500 rounded cursor-pointer"
                                              >
                                                <Trash2 className="w-3 h-3" />
                                              </button>
                                            </td>
                                          </tr>
                                        );
                                      })}
                                    </tbody>
                                  </table>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Custom System Prompt Section */}
                  <div className="rounded-xl border border-gray-200/80 dark:border-gray-800 bg-gray-50/50 dark:bg-[#0f131c]/50 overflow-hidden">
                    <div 
                      className="p-3 flex items-center justify-between select-none hover:bg-gray-100/60 dark:hover:bg-gray-800/40 transition-colors"
                    >
                      <div className="flex items-center gap-2 group/sysprompt">
                        <Sparkles className="w-4 h-4 text-purple-600 dark:text-purple-400 shrink-0" />
                        <div className="flex items-center gap-2">
                          <label 
                            onClick={() => setIsSystemPromptModalOpen(true)}
                            className="block text-xs font-bold text-gray-800 dark:text-gray-200 uppercase tracking-wide cursor-pointer hover:text-purple-600 dark:hover:text-purple-400 transition-colors"
                          >
                            Custom System Prompt
                          </label>

                          {/* Disabled and Disabled message next CUSTOM SYSTEM PROMPT is hidden and shown on hovering this text */}
                          {!enableSystemPrompt ? (
                            <span 
                              data-testid="sys-prompt-disabled-msg"
                              className="text-[9.5px] font-medium text-gray-400 dark:text-gray-500 opacity-0 group-hover/sysprompt:opacity-100 transition-opacity duration-200 bg-gray-200/60 dark:bg-gray-800 px-1.5 py-0.5 rounded border border-gray-300/60 dark:border-gray-700 select-none cursor-pointer"
                              onClick={() => setIsSystemPromptModalOpen(true)}
                            >
                              Disabled (Injects into payload for specific models)
                            </span>
                          ) : (
                            <span className="text-[10px] font-bold text-purple-700 dark:text-purple-300 bg-purple-100/70 dark:bg-purple-950/60 px-1.5 py-0.5 rounded border border-purple-200 dark:border-purple-800">
                              {systemPromptMode === 'all' 
                                ? `Active on all ${configuredModels.length} models` 
                                : `Active on ${systemPromptTargetModels.length} specific ${systemPromptTargetModels.length === 1 ? 'model' : 'models'}`}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {/* Open Layer Button */}
                        <button
                          type="button"
                          onClick={() => setIsSystemPromptModalOpen(true)}
                          data-testid="open-system-prompt-layer-btn"
                          className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold bg-white dark:bg-[#161c28] hover:bg-purple-50 dark:hover:bg-purple-950/40 text-purple-700 dark:text-purple-300 border border-gray-200 dark:border-gray-700 hover:border-purple-300 dark:hover:border-purple-700 transition-all cursor-pointer shadow-2xs"
                          title="Open Custom System Prompt configuration layer"
                        >
                          <Layers className="w-3 h-3 text-purple-600 dark:text-purple-400" />
                          <span>Open Layer</span>
                        </button>

                        {/* Quick Enable Toggle Checkbox */}
                        <div 
                          onClick={(e) => e.stopPropagation()} 
                          className="flex items-center gap-1.5 bg-white dark:bg-[#161c28] px-2 py-1 rounded-lg border border-gray-200 dark:border-gray-700"
                        >
                          <input
                            type="checkbox"
                            id="enable-system-prompt-checkbox"
                            data-testid="enable-system-prompt-checkbox"
                            checked={enableSystemPrompt}
                            aria-hidden="true"
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setEnableSystemPrompt(checked);
                              if (checked && !showSystemPromptField) {
                                setShowSystemPromptField(true);
                              }
                            }}
                            className="w-3.5 h-3.5 rounded border-gray-300 dark:border-gray-600 text-purple-600 focus:ring-purple-500 cursor-pointer"
                          />
                          <label htmlFor="enable-system-prompt-checkbox" className="text-[10px] font-bold text-purple-700 dark:text-purple-300 cursor-pointer select-none">
                            {enableSystemPrompt ? 'Active' : 'Enable'}
                          </label>
                        </div>

                        {/* Inline field toggle */}
                        <button
                          type="button"
                          onClick={() => setShowSystemPromptField(prev => !prev)}
                          data-testid="toggle-system-prompt-field"
                          aria-label="Toggle Custom System Prompt configuration"
                          className="p-1 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-800 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors cursor-pointer"
                        >
                          {showSystemPromptField ? <ChevronUp className="w-3.5 h-3.5 text-gray-400" /> : <ChevronDown className="w-3.5 h-3.5 text-gray-400" />}
                        </button>
                      </div>
                    </div>

                    {showSystemPromptField && (
                      <div className="p-3 pt-0 space-y-3 border-t border-gray-200/50 dark:border-gray-800/60 mt-1">
                        {/* Prompt Presets */}
                        <div className="flex flex-wrap items-center gap-1 pt-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500 py-0.5">Presets:</span>
                          {[
                            { label: "Concise Expert", text: "You are an expert AI assistant. Provide concise, direct, and factual answers without fluff." },
                            { label: "Deep Analyst", text: "You are a meticulous technical analyst. Provide step-by-step reasoning, edge-case evaluation, and in-depth analysis." },
                            { label: "Code Architect", text: "You are a senior software architect. Output clean, optimal, well-commented code strictly conforming to best practices." }
                          ].map(preset => (
                            <button
                              key={preset.label}
                              type="button"
                              onClick={() => {
                                setCustomSystemPrompt(preset.text);
                                setEnableSystemPrompt(true);
                              }}
                              className="px-2 py-0.5 text-[10px] font-semibold bg-white dark:bg-[#161c28] border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 rounded-lg hover:border-purple-300 dark:hover:border-purple-600 transition-colors cursor-pointer"
                            >
                              {preset.label}
                            </button>
                          ))}
                        </div>

                        {/* System Prompt Textarea */}
                        <div>
                          <label htmlFor="custom-system-prompt-textarea" className="block text-[11px] font-bold text-gray-600 dark:text-gray-400 mb-1">
                            System Directive Content
                          </label>
                          <textarea
                            id="custom-system-prompt-textarea"
                            data-testid="system-prompt-textarea"
                            value={customSystemPrompt}
                            onChange={(e) => setCustomSystemPrompt(e.target.value)}
                            placeholder="e.g. You are an expert AI assistant. Always structure your responses with markdown..."
                            className="w-full px-3 py-2 bg-white dark:bg-[#0b0f17] border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-gray-100 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 outline-none transition-all min-h-[64px] font-mono leading-relaxed"
                          />
                        </div>

                        {/* Target Model Selection */}
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <label className="text-[11px] font-bold text-gray-600 dark:text-gray-400">
                              Target Models for Injection
                            </label>
                            
                            {/* Mode toggle */}
                            <div className="flex items-center gap-1 bg-gray-200/70 dark:bg-gray-800 p-0.5 rounded-lg text-[10px] font-bold">
                              <button
                                type="button"
                                onClick={() => setSystemPromptMode('specific')}
                                className={`px-2 py-0.5 rounded-md cursor-pointer transition-colors ${
                                  systemPromptMode === 'specific'
                                    ? 'bg-white dark:bg-[#111622] text-purple-700 dark:text-purple-300 shadow-2xs font-extrabold'
                                    : 'text-gray-500 dark:text-gray-400 hover:text-gray-800'
                                }`}
                                data-testid="system-prompt-mode-specific"
                              >
                                Specific Models
                              </button>
                              <button
                                type="button"
                                onClick={() => setSystemPromptMode('all')}
                                className={`px-2 py-0.5 rounded-md cursor-pointer transition-colors ${
                                  systemPromptMode === 'all'
                                    ? 'bg-white dark:bg-[#111622] text-purple-700 dark:text-purple-300 shadow-2xs font-extrabold'
                                    : 'text-gray-500 dark:text-gray-400 hover:text-gray-800'
                                }`}
                                data-testid="system-prompt-mode-all"
                              >
                                All Models
                              </button>
                            </div>
                          </div>

                          {systemPromptMode === 'specific' ? (
                            <div className="space-y-1.5">
                              <p className="text-[10px] text-gray-500 dark:text-gray-400">
                                Click models to toggle system prompt injection:
                              </p>
                              <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto p-1.5 bg-white dark:bg-[#0b0f17] rounded-xl border border-gray-200 dark:border-gray-800">
                                {configuredModels.length === 0 ? (
                                  <span className="text-[11px] text-gray-400 py-1 px-1">No models in model list</span>
                                ) : (
                                  configuredModels.map((m) => {
                                    const isTargeted = systemPromptTargetModels.some(
                                      tm => tm.toLowerCase() === m.toLowerCase()
                                    );
                                    return (
                                      <button
                                        key={m}
                                        type="button"
                                        onClick={() => toggleSystemPromptModel(m)}
                                        data-testid={`system-prompt-chip-${m}`}
                                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer border ${
                                          isTargeted
                                            ? 'bg-purple-50 dark:bg-purple-950/70 border-purple-400 dark:border-purple-600 text-purple-800 dark:text-purple-300 shadow-2xs font-bold'
                                            : 'bg-gray-50 dark:bg-[#161c28] border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:border-gray-300'
                                        }`}
                                      >
                                        <span className={`w-2 h-2 rounded-full ${isTargeted ? 'bg-purple-500' : 'bg-gray-300 dark:bg-gray-600'}`} />
                                        <span>{m}</span>
                                      </button>
                                    );
                                  })
                                )}
                              </div>
                              <div className="flex items-center justify-between text-[10px]">
                                <span className="text-gray-400">
                                  {systemPromptTargetModels.length} of {configuredModels.length} selected
                                </span>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setSystemPromptTargetModels([...configuredModels])}
                                    className="text-purple-600 dark:text-purple-400 hover:underline cursor-pointer font-bold"
                                  >
                                    Select All
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setSystemPromptTargetModels([])}
                                    className="text-gray-500 hover:underline cursor-pointer"
                                  >
                                    Clear
                                  </button>
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div className="p-2.5 rounded-xl bg-purple-50/70 dark:bg-purple-950/40 border border-purple-200/60 dark:border-purple-800/60 text-xs text-purple-800 dark:text-purple-300 flex items-center gap-2">
                              <Sparkles className="w-4 h-4 text-purple-600 shrink-0" />
                              <span>System prompt will be injected into payloads for <strong>all {configuredModels.length} models</strong> during benchmarking.</span>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase">Model List (one per line)</label>
                      <div className="flex items-center gap-1.5">
                        {/* Sort Ordering Controls: A-Z, Z-A, and Shuffle */}
                        <div className="flex items-center bg-gray-100 dark:bg-gray-800 rounded-lg p-0.5 border border-gray-200/60 dark:border-gray-700/60" title="Sort ordering">
                          <button
                            type="button"
                            onClick={() => sortModelList('asc')}
                            className={`p-1 rounded-md transition-colors cursor-pointer ${
                              modelSortOrder === 'asc' 
                                ? 'bg-white dark:bg-[#161c28] text-indigo-600 dark:text-indigo-400 shadow-2xs font-bold' 
                                : 'text-gray-500 dark:text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400'
                            }`}
                            title="Sort models A-Z (Ascending)"
                            aria-label="Sort models A to Z"
                            data-testid="sort-models-asc-btn"
                          >
                            <ArrowDownAZ className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => sortModelList('desc')}
                            className={`p-1 rounded-md transition-colors cursor-pointer ${
                              modelSortOrder === 'desc' 
                                ? 'bg-white dark:bg-[#161c28] text-indigo-600 dark:text-indigo-400 shadow-2xs font-bold' 
                                : 'text-gray-500 dark:text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400'
                            }`}
                            title="Sort models Z-A (Descending)"
                            aria-label="Sort models Z to A"
                            data-testid="sort-models-desc-btn"
                          >
                            <ArrowUpAZ className="w-3.5 h-3.5" />
                          </button>
                          <button 
                            type="button"
                            onClick={shuffleModelList}
                            className={`p-1 rounded-md transition-colors cursor-pointer ${
                              modelSortOrder === 'random' 
                                ? 'bg-white dark:bg-[#161c28] text-indigo-600 dark:text-indigo-400 shadow-2xs font-bold' 
                                : 'text-gray-500 dark:text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400'
                            }`}
                            title="Random Order (Shuffle models)"
                            aria-label="Random Order"
                            data-testid="random-order-btn"
                          >
                            <Shuffle className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <button 
                          onClick={fetchModels}
                          disabled={isFetchingModels}
                          className="flex items-center gap-1 text-[10px] font-bold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 uppercase tracking-wider transition-colors disabled:opacity-50 cursor-pointer px-2 py-1 bg-indigo-50 dark:bg-indigo-950/40 rounded-lg border border-indigo-100 dark:border-indigo-900/40"
                          title="Fetch available models from API endpoint"
                        >
                          {isFetchingModels ? <Loader2 className="w-3 h-3 animate-spin" /> : <List className="w-3 h-3" />}
                          <span>Fetch Models</span>
                        </button>
                      </div>
                    </div>
                    <textarea 
                      value={modelList}
                      onChange={(e) => setModelList(e.target.value)}
                      className="w-full px-3 py-2 bg-gray-50 dark:bg-[#0b0f17] border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-gray-100 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all min-h-[96px] font-mono leading-relaxed"
                      placeholder="free&#10;myGemma3&#10;myGroq"
                    />
                    
                    {/* Active Model Status Badges & Supabase Insert/Update Ticker */}
                    <div className="mt-2 flex flex-col gap-2">
                      {results.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 p-2 bg-gray-50 dark:bg-[#0b0f17] rounded-xl border border-gray-100 dark:border-gray-800">
                          <span className="text-[10px] uppercase font-bold text-gray-400 dark:text-gray-500 mr-1">Status:</span>
                          {results.map((res) => {
                            const statusColor = 
                              res.status === 'success' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800' :
                              res.status === 'error' ? 'bg-red-100 text-red-800 dark:bg-red-950/70 dark:text-red-300 border-red-200 dark:border-red-800' :
                              res.status === 'pending' ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border-amber-200 dark:border-amber-800 animate-pulse' :
                              'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300 border-gray-200 dark:border-gray-700';

                            return (
                              <span 
                                key={res.id}
                                data-testid={`model-status-badge-${res.modelName}`}
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border ${statusColor}`}
                                title={`Model: ${res.modelName} - State: ${res.status}${res.status === 'error' && res.error ? `\nError: ${res.error}` : ''}`}
                              >
                                <span className={`w-1.5 h-1.5 rounded-full ${
                                  res.status === 'success' ? 'bg-emerald-500' :
                                  res.status === 'error' ? 'bg-red-500' :
                                  res.status === 'pending' ? 'bg-amber-500 animate-ping' :
                                  'bg-gray-400'
                                }`} />
                                <span className="truncate max-w-[100px]">{res.modelName}</span>
                                <span className="opacity-75 text-[9px] capitalize">({res.status})</span>
                              </span>
                            );
                          })}
                        </div>
                      )}

                      {supabaseSyncStatus?.status === 'synced' && supabaseSyncStatus.timestamp && (
                        <div className="flex items-center justify-between px-2.5 py-1.5 bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-900/50 rounded-lg text-[10px] text-emerald-800 dark:text-emerald-300">
                          <div className="flex items-center gap-1.5 font-medium">
                            <Database className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                            <span>Supabase last inserted/updated:</span>
                          </div>
                          <span className="font-mono font-bold">
                            {new Date(supabaseSyncStatus.timestamp).toLocaleTimeString()} ({Math.round((Date.now() - supabaseSyncStatus.timestamp) / 1000)}s ago)
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="pt-2">
                    {/* Compact Single-Line Quick Settings Bar with Hover Details */}
                    <div
                      data-testid="config-quick-toggles-bar"
                      className="grid grid-cols-4 gap-1.5"
                    >
                      {/* 1. Parallel Mode */}
                      <div className="relative group/parallel min-w-0">
                        <div
                          className={`h-9 px-2 rounded-xl border flex items-center justify-between gap-1 transition-colors ${
                            isParallel
                              ? 'bg-indigo-50/80 dark:bg-indigo-950/40 border-indigo-200 dark:border-indigo-800/80'
                              : 'bg-gray-50 dark:bg-[#0b0f17] border-gray-100 dark:border-gray-800 hover:border-gray-200 dark:hover:border-gray-700'
                          }`}
                        >
                          <label
                            htmlFor="parallel-mode-checkbox-input"
                            className="flex items-center gap-1 min-w-0 cursor-pointer"
                            title="Parallel Mode — Concurrent requests"
                          >
                            <Zap className={`w-3.5 h-3.5 shrink-0 ${isParallel ? 'text-indigo-600 dark:text-indigo-400' : 'text-gray-400'}`} />
                            <span className="text-[11px] font-semibold text-gray-800 dark:text-gray-200 truncate">
                              Parallel
                            </span>
                          </label>
                          <div className="flex items-center gap-1 shrink-0">
                            <input
                              id="parallel-mode-checkbox-input"
                              type="checkbox"
                              checked={isParallel}
                              onChange={(e) => setIsParallel(e.target.checked)}
                              data-testid="parallel-mode-checkbox"
                              aria-label="Parallel Mode"
                              className="w-3.5 h-3.5 rounded border-gray-300 dark:border-gray-600 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                            />
                            {isParallel && (
                              <input
                                type="number"
                                value={parallelCount}
                                onChange={(e) => setParallelCount(parseInt(e.target.value) || 1)}
                                aria-label="Parallel thread count"
                                className="w-8 py-0.5 text-center bg-white dark:bg-[#161c28] border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-gray-100 rounded text-[11px] font-bold focus:ring-1 focus:ring-indigo-500 outline-none"
                                min="1"
                                max="10"
                              />
                            )}
                          </div>
                        </div>
                        {/* Hover Tooltip Card */}
                        <div className="opacity-0 pointer-events-none group-hover/parallel:opacity-100 group-hover/parallel:pointer-events-auto group-focus-within/parallel:opacity-100 group-focus-within/parallel:pointer-events-auto transition-opacity duration-150 absolute bottom-full left-0 mb-1.5 w-52 p-2.5 rounded-xl bg-white dark:bg-[#161c28] border border-gray-200 dark:border-gray-700 shadow-lg z-40">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-gray-900 dark:text-gray-100">Parallel Mode</span>
                            <span className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded ${isParallel ? 'bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300' : 'bg-gray-100 dark:bg-gray-800 text-gray-500'}`}>
                              {isParallel ? `${parallelCount} threads` : 'Sequential'}
                            </span>
                          </div>
                          <p className="text-[10px] text-gray-500 dark:text-gray-400 mt-1">
                            Dispatch concurrent model requests in batches (1–10 threads).
                          </p>
                        </div>
                      </div>

                      {/* 2. Stream Tokens (SSE) */}
                      <div className="relative group/sse min-w-0">
                        <div
                          onClick={() => setStreamResponse(!streamResponse)}
                          className={`h-9 px-2 rounded-xl border flex items-center justify-between gap-1 cursor-pointer transition-colors ${
                            streamResponse
                              ? 'bg-indigo-50/80 dark:bg-indigo-950/40 border-indigo-200 dark:border-indigo-800/80'
                              : 'bg-gray-50 dark:bg-[#0b0f17] border-gray-100 dark:border-gray-800 hover:border-gray-200 dark:hover:border-gray-700'
                          }`}
                          title="Stream Tokens (SSE) — Prevents 50s idle gateway drops"
                        >
                          <div className="flex items-center gap-1 min-w-0">
                            <Activity className={`w-3.5 h-3.5 shrink-0 ${streamResponse ? 'text-indigo-600 dark:text-indigo-400' : 'text-gray-400'}`} />
                            <span className="text-[11px] font-semibold text-gray-800 dark:text-gray-200 truncate">
                              SSE
                            </span>
                          </div>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={streamResponse}
                            aria-label="Stream Tokens (SSE)"
                            onClick={(e) => {
                              e.stopPropagation();
                              setStreamResponse(!streamResponse);
                            }}
                            className={`w-7 h-4 flex items-center rounded-full p-0.5 cursor-pointer transition-colors duration-200 shrink-0 ${
                              streamResponse ? 'bg-indigo-600' : 'bg-gray-300 dark:bg-gray-700'
                            }`}
                          >
                            <div
                              className={`bg-white w-3 h-3 rounded-full shadow-xs transform transition-transform duration-200 ${
                                streamResponse ? 'translate-x-3' : 'translate-x-0'
                              }`}
                            />
                          </button>
                        </div>
                        {/* Hover Tooltip Card */}
                        <div className="opacity-0 pointer-events-none group-hover/sse:opacity-100 group-focus-within/sse:opacity-100 transition-opacity duration-150 absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 w-52 p-2.5 rounded-xl bg-white dark:bg-[#161c28] border border-gray-200 dark:border-gray-700 shadow-lg z-40">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-gray-900 dark:text-gray-100">Stream Tokens (SSE)</span>
                            <span className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded ${streamResponse ? 'bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300' : 'bg-gray-100 dark:bg-gray-800 text-gray-500'}`}>
                              {streamResponse ? 'On' : 'Off'}
                            </span>
                          </div>
                          <p className="text-[10px] text-gray-500 dark:text-gray-400 mt-1">
                            Streams tokens continuously to prevent 50s idle gateway drops.
                          </p>
                        </div>
                      </div>

                      {/* 3. Request Timeout */}
                      <div className="relative group/timeout min-w-0">
                        <div
                          className="h-9 px-2 rounded-xl border border-gray-100 dark:border-gray-800 hover:border-gray-200 dark:hover:border-gray-700 bg-gray-50 dark:bg-[#0b0f17] flex items-center justify-between gap-1 transition-colors"
                          title={`Request Timeout: ${timeoutSeconds}s (hover for presets)`}
                        >
                          <Clock className="w-3.5 h-3.5 shrink-0 text-indigo-600 dark:text-indigo-400" />
                          <div className="flex items-center gap-0.5 min-w-0 ml-auto">
                            <input
                              type="text"
                              inputMode="numeric"
                              aria-label="Request Timeout in seconds"
                              value={timeoutSeconds}
                              onChange={(e) => {
                                const val = e.target.value.replace(/[^0-9]/g, "");
                                setTimeoutSeconds(val ? Math.max(1, parseInt(val, 10)) : 60);
                              }}
                              className="w-10 py-0.5 px-1 text-right bg-white dark:bg-[#161c28] border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-gray-100 rounded text-[11px] font-mono font-bold focus:ring-1 focus:ring-indigo-500 outline-none"
                            />
                            <span className="text-[10px] font-bold text-gray-500 dark:text-gray-400">s</span>
                          </div>
                        </div>
                        {/* Hover / Focus Popover with Quick Presets */}
                        <div className="opacity-0 pointer-events-none group-hover/timeout:opacity-100 group-hover/timeout:pointer-events-auto group-focus-within/timeout:opacity-100 group-focus-within/timeout:pointer-events-auto transition-opacity duration-150 absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 w-52 p-2.5 rounded-xl bg-white dark:bg-[#161c28] border border-gray-200 dark:border-gray-700 shadow-lg z-40">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-gray-900 dark:text-gray-100">Request Timeout</span>
                            <span className="text-[10px] text-gray-400 font-mono">
                              {timeoutSeconds >= 300 ? "✓ 50s+ Safe" : "⚠️ Short"}
                            </span>
                          </div>
                          <p className="text-[10px] text-gray-500 dark:text-gray-400 mt-0.5 mb-2">
                            Sent to LiteLLM / proxy
                          </p>
                          <div className="flex items-center gap-1">
                            {[60, 180, 300, 600].map((t) => (
                              <button
                                key={t}
                                type="button"
                                onClick={() => setTimeoutSeconds(t)}
                                className={`flex-1 py-1 text-[10px] font-bold rounded-md transition-all cursor-pointer ${
                                  timeoutSeconds === t
                                    ? "bg-indigo-600 text-white shadow-xs"
                                    : "bg-gray-50 dark:bg-[#0b0f17] text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800"
                                }`}
                              >
                                {t >= 60 ? `${t / 60}m` : `${t}s`}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      {/* 4. Supabase Sync */}
                      <div className="relative group/supa min-w-0">
                        <button
                          type="button"
                          onClick={() => setIsSupabaseModalOpen(true)}
                          data-testid="config-supabase-sync-btn"
                          className={`w-full h-9 px-2 rounded-xl border flex items-center justify-between gap-1 transition-colors cursor-pointer ${
                            isSupabaseConfigured()
                              ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/70 hover:border-emerald-400'
                              : 'bg-gray-50 dark:bg-[#0b0f17] border-gray-100 dark:border-gray-800 hover:border-emerald-400 dark:hover:border-emerald-600'
                          }`}
                          title={isSupabaseConfigured() ? "Supabase Sync Active — Click to Manage" : "Supabase Sync — Click to Setup"}
                        >
                          <div className="flex items-center gap-1 min-w-0">
                            <Database className={`w-3.5 h-3.5 shrink-0 ${isSupabaseConfigured() ? 'text-emerald-600 dark:text-emerald-400' : 'text-gray-400'}`} />
                            <span className="text-[11px] font-semibold text-gray-800 dark:text-gray-200 truncate">
                              Supabase
                            </span>
                          </div>
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${
                              isSupabaseConfigured() ? 'bg-emerald-500' : 'bg-gray-300 dark:bg-gray-600'
                            }`}
                          />
                        </button>
                        {/* Hover Tooltip Card */}
                        <div className="opacity-0 pointer-events-none group-hover/supa:opacity-100 group-focus-within/supa:opacity-100 transition-opacity duration-150 absolute bottom-full right-0 mb-1.5 w-52 p-2.5 rounded-xl bg-white dark:bg-[#161c28] border border-gray-200 dark:border-gray-700 shadow-lg z-40">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-gray-900 dark:text-gray-100">Supabase Sync</span>
                            <span className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded ${isSupabaseConfigured() ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400' : 'bg-gray-100 dark:bg-gray-800 text-gray-500'}`}>
                              {isSupabaseConfigured() ? 'Active' : 'Setup'}
                            </span>
                          </div>
                          <p className="text-[10px] text-gray-500 dark:text-gray-400 mt-1">
                            {isSupabaseConfigured() ? "Inserts results to Supabase on run. Click to manage." : "Store benchmark runs in PostgreSQL. Click to configure."}
                          </p>
                        </div>
                      </div>
                    </div>


                    <div className="pt-2 flex items-center justify-between border-t border-gray-100 dark:border-gray-800 mt-2">
                      <span className="text-[11px] text-gray-500 dark:text-gray-400 font-medium">Ready to test prompt?</span>
                      <button
                        type="button"
                        onClick={() => goToSection('prompt')}
                        className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 flex items-center gap-1 cursor-pointer"
                      >
                        <span>Go to Prompt</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </section>
        </div>

        {/* Prompt View */}
        <div id="section-prompt" ref={promptSectionRef} className="scroll-mt-24 transition-all duration-300">
          <section className="bg-white dark:bg-[#111622] rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 overflow-hidden">
            <button 
              onClick={() => toggleSection('prompt')}
              data-testid="prompt-section-toggle-btn"
              className="w-full flex items-center justify-between px-4 py-3 sm:px-5 sm:py-3.5 text-gray-900 dark:text-gray-100 font-semibold hover:bg-gray-50 dark:hover:bg-gray-800/40 transition-colors"
            >
              <div className="flex items-center gap-2">
                <Terminal className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <h2>Prompt</h2>
              </div>
              {collapsed.prompt ? <ChevronDown className="w-4 h-4 text-gray-400" /> : <ChevronUp className="w-4 h-4 text-gray-400" />}
            </button>

            <AnimatePresence>
              {!collapsed.prompt && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="px-4 pb-4 border-t border-gray-50 dark:border-gray-800/60 pt-3 sm:px-5 sm:pb-4"
                >
                  {/* Web Search & Presets Toolbar */}
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2 bg-gray-50 dark:bg-[#0b0f17] px-2.5 py-1.5 rounded-xl border border-gray-200 dark:border-gray-700">
                      <Globe className={`w-3.5 h-3.5 ${webSearchMode !== 'off' ? 'text-indigo-600 dark:text-indigo-400' : 'text-gray-400'}`} />
                      <label className="text-[11px] font-bold text-gray-700 dark:text-gray-300 cursor-pointer flex items-center gap-1.5 select-none">
                        <input
                          type="checkbox"
                          checked={webSearchMode !== 'off'}
                          onChange={(e) => setWebSearchMode(e.target.checked ? 'grounding' : 'off')}
                          className="w-3.5 h-3.5 rounded border-gray-300 dark:border-gray-600 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                          data-testid="web-search-checkbox"
                        />
                        <span>Web Search</span>
                      </label>
                      <select
                        value={webSearchMode}
                        onChange={(e) => setWebSearchMode(e.target.value as any)}
                        data-testid="web-search-select"
                        className="text-[11px] font-medium h-6 py-0 px-1 bg-white dark:bg-[#161c28] border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 rounded-md outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer"
                        title="Select search grounding provider"
                      >
                        <option value="off">Off</option>
                        <option value="grounding">Grounding (Google)</option>
                        <option value="duckduckgo">DuckDuckGo</option>
                        <option value="tavily">Tavily AI</option>
                      </select>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Sparkles className="w-3 h-3 text-indigo-500 shrink-0" />
                      <span className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider">Presets:</span>
                      <select 
                      value={selectedPresetId}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSelectedPresetId(val);
                        const preset = COMMON_TEST_PROMPTS.find(p => p.id === val);
                        if (preset) {
                          setPrompt(preset.prompt);
                          if (preset.recommendedWebSearch && webSearchMode === 'off') {
                            setWebSearchMode(preset.recommendedWebSearch);
                          }
                        }
                      }}
                      data-testid="common-prompts-select"
                      title="Select a common LLM testing prompt"
                      className="text-[11px] font-medium h-6 py-0 px-2 bg-gray-50 dark:bg-[#0b0f17] border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 rounded-lg outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer max-w-[180px] sm:max-w-[210px] truncate transition-colors"
                    >
                      <option value="">Select prompt preset...</option>
                      <optgroup label={`🌐 Internet & Web Search (${INTERNET_TEST_PROMPTS.length})`}>
                        {INTERNET_TEST_PROMPTS.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.title} - {p.subtitle}
                          </option>
                        ))}
                      </optgroup>
                      <optgroup label={`👑 Prompts Nerdy Kings (${NERDY_KINGS_PROMPTS.length})`}>
                        {NERDY_KINGS_PROMPTS.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.title} - {p.subtitle}
                          </option>
                        ))}
                      </optgroup>
                      <optgroup label={`⚡ Classic Benchmarks (${CLASSIC_TEST_PROMPTS.length})`}>
                        {CLASSIC_TEST_PROMPTS.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.title} - {p.subtitle}
                          </option>
                        ))}
                      </optgroup>
                      <optgroup label={`⚡ HTML Games (${HTMLGAMES_TEST_PROMPTS.length})`}>
                        {HTMLGAMES_TEST_PROMPTS.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.title} - {p.subtitle}
                          </option>
                        ))}
                      </optgroup>
                    </select>
                  </div>
                </div>

                  <textarea 
                    value={prompt}
                    onChange={(e) => {
                      setPrompt(e.target.value);
                      if (selectedPresetId) setSelectedPresetId("");
                    }}
                    className="w-full px-3 py-2 bg-gray-50 dark:bg-[#0b0f17] border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-gray-100 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all min-h-[110px] leading-relaxed"
                    placeholder="Enter your prompt here..."
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </section>
        </div>

        {/* Always-Visible Sticky Generate Action Bar (outside #section-prompt container) */}
        <div
          data-testid="generate-action-bar"
          className="sticky bottom-3 z-20 bg-white/95 dark:bg-[#111622]/95 backdrop-blur-md p-2 rounded-2xl border border-gray-200/80 dark:border-gray-800 shadow-lg shadow-gray-200/50 dark:shadow-black/40 flex gap-2"
        >
          <button
            type="button"
            onClick={generateResults}
            disabled={isGenerating || !prompt.trim() || !modelList.trim()}
            data-testid="sidebar-generate-btn"
            className="flex-1 bg-indigo-600 hover:bg-indigo-700 disabled:bg-gray-300 dark:disabled:bg-gray-800 text-white font-bold py-2.5 px-4 rounded-xl shadow-md shadow-indigo-200 dark:shadow-indigo-950/50 transition-all flex items-center justify-center gap-2 group cursor-pointer text-xs sm:text-sm"
          >
            {isGenerating ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Play className="w-4 h-4 group-hover:scale-110 transition-transform" />
            )}
            <span>Generate</span>
          </button>
          <button
            type="button"
            onClick={stopGeneration}
            disabled={!isGenerating}
            data-testid="sidebar-stop-btn"
            aria-label="Stop"
            title="Stop generation"
            className="bg-red-600 hover:bg-red-700 disabled:bg-red-500/45 disabled:text-white/80 disabled:cursor-not-allowed text-white font-bold py-2.5 px-3.5 rounded-xl shadow-md shadow-red-200/60 dark:shadow-red-950/40 transition-all flex items-center justify-center gap-1.5 cursor-pointer text-xs sm:text-sm shrink-0"
          >
            <Square className="w-3.5 h-3.5 fill-current" />
            <span>Stop</span>
          </button>
          <button
            type="button"
            onClick={clearResults}
            data-testid="sidebar-clear-results-btn"
            className="p-2.5 bg-white dark:bg-[#161c28] border border-gray-200 dark:border-gray-700 text-gray-400 hover:text-red-500 hover:border-red-100 dark:hover:border-red-900/60 hover:bg-red-50 dark:hover:bg-red-950/30 transition-all rounded-xl cursor-pointer shrink-0"
            title="Clear Results"
            aria-label="Clear Results"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>

        {/* History View */}
        <div id="section-history" ref={historySectionRef} className="scroll-mt-24 transition-all duration-300">
          <section className="bg-white dark:bg-[#111622] rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 overflow-hidden">
            <button 
              onClick={() => toggleSection('history')}
              data-testid="history-section-toggle-btn"
              className="w-full flex items-center justify-between px-4 py-3 sm:px-5 sm:py-3.5 text-gray-900 dark:text-gray-100 font-semibold hover:bg-gray-50 dark:hover:bg-gray-800/40 transition-colors"
            >
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <h2>History</h2>
              </div>
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 text-[10px] font-black uppercase rounded-md">
                  {history.length}
                </span>
                {collapsed.history ? <ChevronDown className="w-4 h-4 text-gray-400" /> : <ChevronUp className="w-4 h-4 text-gray-400" />}
              </div>
            </button>

            <AnimatePresence>
              {!collapsed.history && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="px-4 pb-4 border-t border-gray-50 dark:border-gray-800/60 pt-3 sm:px-5 sm:pb-4"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 mb-2.5">
                    <button 
                      onClick={exportHistory}
                      className="flex items-center justify-center gap-1.5 py-1.5 px-2 bg-gray-50 dark:bg-[#161c28] hover:bg-gray-100 dark:hover:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs font-bold text-gray-600 dark:text-gray-300 transition-all cursor-pointer"
                      title="Export history configuration and runs as JSON"
                      data-testid="export-json-btn"
                    >
                      <Download className="w-3.5 h-3.5 shrink-0" />
                      <span>Export JSON</span>
                    </button>
                    <button 
                      type="button"
                      onClick={exportHistoryToCSV}
                      className="flex items-center justify-center gap-1.5 py-1.5 px-2 bg-emerald-50/60 dark:bg-emerald-950/30 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 border border-emerald-200 dark:border-emerald-800/80 text-emerald-800 dark:text-emerald-300 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-xs"
                      title="Download benchmark data as CSV for spreadsheet software"
                      data-testid="export-csv-btn"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span>Export to CSV</span>
                    </button>
                    <button 
                      type="button"
                      onClick={() => setIsImportModalOpen(true)}
                      className="flex items-center justify-center gap-1.5 py-1.5 px-2 bg-gray-50 dark:bg-[#161c28] hover:bg-indigo-50 dark:hover:bg-indigo-950/40 hover:border-indigo-200 dark:hover:border-indigo-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs font-bold text-gray-700 dark:text-gray-200 hover:text-indigo-600 dark:hover:text-indigo-400 transition-all cursor-pointer"
                      title="Open import history dialog"
                      data-testid="import-json-btn"
                    >
                      <Upload className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                      <span>Import</span>
                    </button>
                    <input 
                      id="history-file-input"
                      ref={historyFileInputRef} 
                      type="file" 
                      accept=".json,application/json" 
                      onChange={onFileInputChange} 
                      className="sr-only" 
                      data-testid="history-file-input" 
                    />
                  </div>

                  {/* Drag and Drop Dropbox */}
                  <div 
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    className={`mb-2.5 border-2 border-dashed rounded-xl text-center transition-all ${
                      isDraggingOver 
                        ? 'border-indigo-500 bg-indigo-50/90 dark:bg-indigo-950/60 scale-[1.01]' 
                        : 'border-gray-200 dark:border-gray-700 hover:border-indigo-300 dark:hover:border-indigo-600 hover:bg-indigo-50/30 dark:hover:bg-indigo-950/20 bg-gray-50/50 dark:bg-[#0b0f17]/50'
                    }`}
                    title="Click or drag and drop a JSON file to import"
                    data-testid="history-dropbox"
                  >
                    <label
                      htmlFor="history-file-input"
                      className="flex flex-col items-center justify-center gap-1 p-2.5 cursor-pointer"
                    >
                      <div className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors ${
                        isDraggingOver ? 'bg-indigo-600 text-white' : 'bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400'
                      }`}>
                        <UploadCloud className="w-4 h-4" />
                      </div>
                      <p className="text-xs font-semibold text-gray-700 dark:text-gray-200">
                        {isDraggingOver ? "Drop JSON history file here" : "Drag & drop history JSON, or click to browse"}
                      </p>
                      <span className="text-[10px] text-gray-400 dark:text-gray-500 font-medium">Supports exported history sessions or run benchmarks</span>
                    </label>
                  </div>

                  {/* Import Notification Banner */}
                  {importStatus && (
                    <div className={`mb-3 p-2.5 rounded-xl text-xs font-medium flex items-center justify-between gap-2 ${
                      importStatus.type === 'success' 
                        ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800' 
                        : 'bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-200 border border-rose-200 dark:border-rose-800'
                    }`}>
                      <div className="flex items-center gap-1.5">
                        {importStatus.type === 'success' ? <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" /> : <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />}
                        <span>{importStatus.message}</span>
                      </div>
                      <button type="button" onClick={() => setImportStatus(null)} className="p-0.5 hover:opacity-75 cursor-pointer">
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  <div className="space-y-3 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                    {history.length === 0 ? (
                      <div className="py-8 text-center text-gray-400 dark:text-gray-500">
                        <p className="text-xs">No history yet</p>
                      </div>
                    ) : (
                      history.map((entry) => (
                        <div 
                          key={entry.id}
                          onClick={() => loadHistoryEntry(entry)}
                          className="group p-3 bg-gray-50 dark:bg-[#161c28] hover:bg-indigo-50 dark:hover:bg-indigo-950/40 border border-gray-100 dark:border-gray-800 hover:border-indigo-100 dark:hover:border-indigo-900 rounded-xl transition-all cursor-pointer relative"
                        >
                          <div className="flex items-start justify-between mb-1">
                            <div className="flex items-center gap-1.5 text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider">
                              <Calendar className="w-3 h-3" />
                              {new Date(entry.timestamp).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                            </div>
                            <div className="flex items-center gap-1">
                              <button 
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (entry.results && entry.results.length >= 2) {
                                    setComparisonModelAId(`hist-${entry.id}-${entry.results[0].id || 0}-${entry.results[0].modelName}`);
                                    setComparisonModelBId(`hist-${entry.id}-${entry.results[1].id || 1}-${entry.results[1].modelName}`);
                                  } else if (entry.results && entry.results.length === 1) {
                                    setComparisonModelAId(`hist-${entry.id}-${entry.results[0].id || 0}-${entry.results[0].modelName}`);
                                  }
                                  setViewMode("compare");
                                  const resultsEl = document.getElementById("section-results");
                                  if (resultsEl) resultsEl.scrollIntoView({ behavior: "smooth", block: "start" });
                                }}
                                className="opacity-0 group-hover:opacity-100 p-1 text-gray-400 hover:text-indigo-500 transition-all cursor-pointer"
                                title="Compare models from this run"
                              >
                                <GitCompare className="w-3 h-3" />
                              </button>
                              <button 
                                type="button"
                                onClick={async (e) => {
                                  e.stopPropagation();
                                  if (!isSupabaseConfigured()) {
                                    setIsSupabaseModalOpen(true);
                                    return;
                                  }
                                  const res = await insertBenchmarkRunToSupabase(entry);
                                  if (res.success) {
                                    setImportStatus({ 
                                      type: 'success', 
                                      message: `Inserted history session & ${res.insertedCount} results to Supabase!` 
                                    });
                                  } else {
                                    setImportStatus({ 
                                      type: 'error', 
                                      message: res.error || 'Failed to insert to Supabase' 
                                    });
                                  }
                                }}
                                className="opacity-0 group-hover:opacity-100 p-1 text-gray-400 hover:text-emerald-500 transition-all cursor-pointer"
                                title="Insert this run to Supabase"
                              >
                                <Database className="w-3 h-3" />
                              </button>
                              <button 
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const csv = convertHistoryToCSV([entry]);
                                  downloadCSV(csv, `llm-benchmark-${new Date(entry.timestamp).toISOString().split('T')[0]}-${entry.id.slice(0, 6)}.csv`);
                                  setImportStatus({
                                    type: 'success',
                                    message: `Exported benchmark run to CSV!`
                                  });
                                }}
                                className="opacity-0 group-hover:opacity-100 p-1 text-gray-400 hover:text-emerald-600 dark:hover:text-emerald-400 transition-all cursor-pointer"
                                title="Export this benchmark run to CSV"
                              >
                                <FileSpreadsheet className="w-3 h-3" />
                              </button>
                              <button 
                                onClick={(e) => deleteHistoryEntry(entry.id, e)}
                                className="opacity-0 group-hover:opacity-100 p-1 text-gray-400 hover:text-red-500 transition-all cursor-pointer"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                          <p className="text-xs font-medium text-gray-700 dark:text-gray-200 line-clamp-2 leading-relaxed">
                            {entry.prompt}
                          </p>
                          <div className="mt-2 flex items-center justify-between">
                            <div className="flex -space-x-1.5 overflow-hidden">
                              {entry.results.slice(0, 3).map((r, i) => (
                                <div 
                                  key={i}
                                  className={`w-4 h-4 rounded-full border-2 border-white dark:border-gray-800 flex items-center justify-center text-[6px] font-black text-white ${
                                    r.status === 'success' ? 'bg-emerald-500' : 'bg-red-500'
                                  }`}
                                  title={r.modelName}
                                >
                                  {r.modelName[0].toUpperCase()}
                                </div>
                              ))}
                              {entry.results.length > 3 && (
                                <div className="w-4 h-4 rounded-full border-2 border-white dark:border-gray-800 bg-gray-200 dark:bg-gray-700 flex items-center justify-center text-[6px] font-black text-gray-500 dark:text-gray-300">
                                  +{entry.results.length - 3}
                                </div>
                              )}
                            </div>
                            <ChevronRight className="w-3 h-3 text-gray-300 dark:text-gray-600 group-hover:text-indigo-400 transition-colors" />
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </section>
        </div>
      </div>
      )}

      {/* Draggable & Expandable Resizer Handle */}
      {showLeftColumn && (
        <div
          role="separator"
          aria-orientation="vertical"
          data-testid="layout-resizer"
          onMouseDown={handleSidebarDragStart}
          onTouchStart={handleSidebarTouchStart}
          onDoubleClick={() => setSidebarWidth(380)}
          title="Drag to resize sidebar width (Double click to reset to default 380px)"
          className={`hidden lg:flex flex-col items-center justify-start w-3.5 hover:w-3.5 cursor-col-resize self-stretch shrink-0 group transition-colors select-none z-10 px-0.5 relative ${
            isDraggingSidebar ? 'bg-indigo-500/25' : 'hover:bg-indigo-500/10'
          }`}
        >
          {/* Subtle center line */}
          <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-[2px] bg-gray-200/80 dark:bg-gray-800/80 group-hover:bg-indigo-400 dark:group-hover:bg-indigo-500 transition-colors pointer-events-none" />

          {/* Sticky Grab Pill Handle */}
          <div className="sticky top-[180px] z-10 flex flex-col items-center my-4">
            <div className={`w-1.5 h-16 rounded-full transition-all flex items-center justify-center shadow-xs ${
              isDraggingSidebar ? 'bg-indigo-600 dark:bg-indigo-400 scale-110' : 'bg-gray-300 dark:bg-gray-700 group-hover:bg-indigo-500 dark:group-hover:bg-indigo-400'
            }`}>
              <GripVertical className="w-2.5 h-2.5 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
            </div>
            {isDraggingSidebar && (
              <div className="absolute top-1/2 -translate-y-1/2 left-4 bg-indigo-600 text-white text-[10px] font-mono font-bold px-2 py-0.5 rounded-md shadow-md pointer-events-none z-30 whitespace-nowrap">
                {sidebarWidth}px
              </div>
            )}
          </div>
        </div>
      )}

      {/* Global Transparent Drag Shield */}
      {isDraggingSidebar && (
        <div 
          className="fixed inset-0 z-50 cursor-col-resize select-none bg-transparent"
          style={{ pointerEvents: 'auto' }}
        />
      )}

        {/* Results Display */}
        <div id="section-results" className={`flex-1 min-w-0 w-full ${isDraggingSidebar ? '' : 'transition-all'} lg:pl-2.5`}>
          {results.length === 0 && viewMode !== "compare" && viewMode !== "graph" ? (
            <div className="h-full min-h-[400px] flex flex-col items-center justify-center text-center p-12 bg-white dark:bg-[#111622] rounded-3xl border border-dashed border-gray-200 dark:border-gray-800">
              <div className="w-16 h-16 bg-gray-50 dark:bg-[#0b0f17] rounded-2xl flex items-center justify-center mb-4">
                <Cpu className="text-gray-300 dark:text-gray-600 w-8 h-8" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">No results yet</h3>
              <p className="text-sm text-gray-500 dark:text-gray-400 max-w-xs mt-2">Configure your endpoint and models, then click generate to see comparisons.</p>
              <div className="flex flex-wrap items-center justify-center gap-2 mt-4">
                <button
                  type="button"
                  data-testid="empty-open-graph-btn"
                  onClick={() => setViewMode("graph")}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-2xs"
                >
                  <TrendingUp className="w-3.5 h-3.5" />
                  <span>Open Model XY Graph</span>
                </button>
                {history.length > 0 && (
                  <button
                    type="button"
                    data-testid="empty-open-compare-btn"
                    onClick={() => setViewMode("compare")}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-gray-50 dark:bg-gray-800/80 hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-700 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-2xs"
                  >
                    <GitCompare className="w-3.5 h-3.5" />
                    <span>Open Comparison ({history.length} runs)</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-3.5">
              {/* Results Top Bar & View Mode Switcher (Minimized Single Line with Rollover Bubbles) */}
              <div 
                data-testid="results-header-toolbar"
                className="sticky top-[58px] z-20 bg-[#F8F9FA]/95 dark:bg-[#0b0f17]/95 backdrop-blur-md py-1.5 px-2.5 rounded-2xl border-b border-gray-200/80 dark:border-gray-800 transition-colors shadow-2xs flex items-center justify-between gap-2 flex-nowrap"
              >
                <div className="flex items-center gap-1.5 min-w-0 flex-nowrap">
                  <h2 className="text-sm sm:text-base font-bold flex items-center gap-1.5 text-gray-900 dark:text-white whitespace-nowrap shrink-0">
                    <span>{viewMode === "compare" ? "Comparison" : "Results"}</span>
                    <span className="px-1.5 py-0.5 bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400 text-[10px] font-black uppercase rounded-md">
                      {results.length} Models
                    </span>
                    {supabaseSyncStatus?.status === 'synced' && (
                      <span
                        className="relative group/sync-ok inline-flex items-center justify-center w-6 h-6 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400 rounded-lg cursor-default"
                        title={supabaseSyncStatus.message || "Saved to Supabase"}
                      >
                        <Database className="w-3 h-3" />
                        <span className="opacity-0 pointer-events-none group-hover/sync-ok:opacity-100 transition-opacity absolute left-0 top-full mt-1.5 px-2 py-1 rounded-lg bg-white dark:bg-[#161c28] border border-gray-200 dark:border-gray-700 shadow-lg text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 whitespace-nowrap z-50">
                          {supabaseSyncStatus.message || "Saved to Supabase"}
                        </span>
                      </span>
                    )}
                    {supabaseSyncStatus?.status === 'syncing' && (
                      <span
                        className="relative group/syncing inline-flex items-center justify-center w-6 h-6 bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-indigo-600 dark:text-indigo-400 rounded-lg"
                        title="Saving results to Supabase..."
                      >
                        <Loader2 className="w-3 h-3 animate-spin" />
                      </span>
                    )}
                    {supabaseSyncStatus?.status === 'error' && (
                      <button
                        type="button"
                        onClick={() => setIsSupabaseModalOpen(true)}
                        className="relative group/sync-err inline-flex items-center justify-center w-6 h-6 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/60 dark:hover:bg-amber-900/60 border border-amber-200 dark:border-amber-800 text-amber-600 dark:text-amber-400 rounded-lg transition-colors cursor-pointer"
                        title={supabaseSyncStatus.message || "Supabase sync failed — click to inspect settings"}
                      >
                        <AlertCircle className="w-3 h-3" />
                      </button>
                    )}
                    {statusCounts.error + statusCounts.pending + statusCounts.idle > 0 && (
                      <div className="relative group/retry">
                        <button
                          type="button"
                          disabled={isGenerating}
                          data-testid="bulk-retry-menu-btn"
                          aria-label="Bulk Retry"
                          className="flex items-center gap-1 h-7 px-2 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/60 dark:hover:bg-amber-900/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 rounded-lg text-[11px] font-bold transition-all shadow-2xs cursor-pointer active:scale-95 disabled:opacity-50"
                          title="Bulk retry benchmark models by state"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 text-amber-600 dark:text-amber-400 ${isGenerating ? 'animate-spin' : ''}`} />
                          <span className="text-[10px] font-mono">{statusCounts.error + statusCounts.pending + statusCounts.idle}</span>
                        </button>
                        <div className="opacity-0 pointer-events-none group-hover/retry:opacity-100 group-hover/retry:pointer-events-auto group-focus-within/retry:opacity-100 group-focus-within/retry:pointer-events-auto transition-opacity duration-150 absolute left-0 top-full pt-1.5 z-50">
                          <div className="w-40 bg-white dark:bg-[#111622] rounded-xl shadow-lg border border-gray-200 dark:border-gray-800 py-1.5">
                            {statusCounts.error > 0 && (
                              <button onClick={() => bulkRetry('error')} className="w-full text-left px-3 py-1.5 text-xs text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer">Retry Failed ({statusCounts.error})</button>
                            )}
                            {statusCounts.pending > 0 && (
                              <button onClick={() => bulkRetry('pending')} className="w-full text-left px-3 py-1.5 text-xs text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 cursor-pointer">Retry Pending ({statusCounts.pending})</button>
                            )}
                            {statusCounts.idle > 0 && (
                              <button onClick={() => bulkRetry('idle')} className="w-full text-left px-3 py-1.5 text-xs text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer">Retry Idle ({statusCounts.idle})</button>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </h2>

                  {/* 2. View Mode Switcher (Compact Icon + Rollover Bubble) */}
                  <div className="relative group/viewmode shrink-0">
                    <button
                      type="button"
                      aria-label="View mode options"
                      className="h-7 px-2 flex items-center gap-1 bg-gray-100 hover:bg-gray-200/80 dark:bg-gray-800 dark:hover:bg-gray-700 text-indigo-700 dark:text-indigo-400 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                      title={`View Mode: ${viewMode} (hover for options)`}
                    >
                      {viewMode === "split" && <Layers className="w-3.5 h-3.5" />}
                      {viewMode === "waterfall" && <Activity className="w-3.5 h-3.5" />}
                      {viewMode === "cards" && <LayoutGrid className="w-3.5 h-3.5" />}
                      {viewMode === "compare" && <GitCompare className="w-3.5 h-3.5" />}
                      {viewMode === "graph" && <TrendingUp className="w-3.5 h-3.5" />}
                      <ChevronDown className="w-3 h-3 opacity-60" />
                    </button>
                    <div className="opacity-0 pointer-events-none group-hover/viewmode:opacity-100 group-hover/viewmode:pointer-events-auto group-focus-within/viewmode:opacity-100 group-focus-within/viewmode:pointer-events-auto transition-opacity duration-150 absolute left-0 top-full pt-1.5 z-50">
                      <div className="flex flex-col p-1.5 w-44 bg-white dark:bg-[#111622] border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl text-xs font-semibold text-gray-600 dark:text-gray-300 gap-0.5">
                        <div className="px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500">
                          View Mode
                        </div>
                        <button
                          type="button"
                          onClick={() => setViewMode("split")}
                          className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg transition-all cursor-pointer text-left ${
                            viewMode === "split" 
                              ? "bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400 font-bold" 
                              : "hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-gray-100"
                          }`}
                          title="Show both Waterfall Timeline and Response Cards"
                        >
                          <Layers className="w-3.5 h-3.5 shrink-0" />
                          <span>Split</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setViewMode("waterfall")}
                          className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg transition-all cursor-pointer text-left ${
                            viewMode === "waterfall" 
                              ? "bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400 font-bold" 
                              : "hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-gray-100"
                          }`}
                          title="DevTools Network Table & Waterfall Timeline"
                        >
                          <Activity className="w-3.5 h-3.5 shrink-0" />
                          <span>DevTools Network</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setViewMode("cards")}
                          className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg transition-all cursor-pointer text-left ${
                            viewMode === "cards" 
                              ? "bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400 font-bold" 
                              : "hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-gray-100"
                          }`}
                          title="Cards View with Embedded DevTools Timing"
                        >
                          <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
                          <span>Cards</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setViewMode("compare")}
                          data-testid="view-mode-compare"
                          className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg transition-all cursor-pointer text-left ${
                            viewMode === "compare" 
                              ? "bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400 font-bold" 
                              : "hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-gray-100"
                          }`}
                          title="Model Comparison with Token-Level Diff Highlighter"
                        >
                          <GitCompare className="w-3.5 h-3.5 shrink-0" />
                          <span>Comparison</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setViewMode("graph")}
                          data-testid="view-mode-graph"
                          className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg transition-all cursor-pointer text-left ${
                            viewMode === "graph" 
                              ? "bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400 font-bold" 
                              : "hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-gray-100"
                          }`}
                          title="XY Graph of Model Capabilities and Metrics with Mouseover Info"
                        >
                          <TrendingUp className="w-3.5 h-3.5 shrink-0" />
                          <span>XY Graph</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* 3. Filter State (Compact Icon + Rollover Bubble) */}
                  <div className="relative group/filter shrink-0">
                    <button
                      type="button"
                      aria-label="Filter state options"
                      className={`h-7 px-2 flex items-center gap-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        filterStatus !== 'all'
                          ? 'bg-indigo-100 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800'
                          : 'bg-gray-100 hover:bg-gray-200/80 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300'
                      }`}
                      title={`Filter State: ${filterStatus} (hover for options)`}
                    >
                      <Filter className="w-3.5 h-3.5" />
                      {filterStatus !== 'all' && (
                        <span className="w-1.5 h-1.5 rounded-full bg-indigo-600 dark:bg-indigo-400" />
                      )}
                    </button>
                    <div className="opacity-0 pointer-events-none group-hover/filter:opacity-100 group-hover/filter:pointer-events-auto group-focus-within/filter:opacity-100 group-focus-within/filter:pointer-events-auto transition-opacity duration-150 absolute left-0 top-full pt-1.5 z-50">
                      <div className="p-2 w-48 bg-white dark:bg-[#111622] border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl space-y-1.5">
                        <div className="text-[9px] font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500 flex items-center justify-between">
                          <span>Filter by State</span>
                          {filterStatus !== 'all' && (
                            <button
                              type="button"
                              onClick={() => setFilterStatus('all')}
                              title="Clear state filter"
                              className="p-0.5 hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-500 dark:text-gray-400 rounded cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                        <select
                          value={filterStatus}
                          onChange={(e) => setFilterStatus(e.target.value as any)}
                          data-testid="filter-state-select"
                          aria-label="Filter results by state"
                          className="w-full bg-gray-50 dark:bg-[#161c28] text-gray-800 dark:text-gray-200 text-xs font-bold px-2 py-1.5 rounded-lg border border-gray-200/80 dark:border-gray-700 shadow-2xs focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer"
                        >
                          <option value="all">All States ({statusCounts.all})</option>
                          <option value="success">Success ({statusCounts.success})</option>
                          <option value="error">Failed ({statusCounts.error})</option>
                          <option value="pending">Pending ({statusCounts.pending})</option>
                          <option value="idle">Idle ({statusCounts.idle})</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* 4. Quick Sort Controls (Compact Icon + Rollover Bubble) */}
                  <div className="relative group/sort shrink-0">
                    <button
                      type="button"
                      aria-label="Sort options"
                      className={`h-7 px-2 flex items-center gap-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        sortField === 'time' || sortField === 'speed' || sortField === 'tokens'
                          ? 'bg-gray-100 hover:bg-gray-200/80 dark:bg-gray-800 dark:hover:bg-gray-700 text-indigo-700 dark:text-indigo-400'
                          : 'bg-gray-100 hover:bg-gray-200/80 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300'
                      }`}
                      title={`Sort: ${sortField} (${sortDirection}) — hover for options`}
                    >
                      <ArrowUpDown className="w-3.5 h-3.5" />
                      {sortDirection === 'asc' ? <ArrowUp className="w-2.5 h-2.5 opacity-70" /> : <ArrowDown className="w-2.5 h-2.5 opacity-70" />}
                    </button>
                    <div className="opacity-0 pointer-events-none group-hover/sort:opacity-100 group-hover/sort:pointer-events-auto group-focus-within/sort:opacity-100 group-focus-within/sort:pointer-events-auto transition-opacity duration-150 absolute left-0 top-full pt-1.5 z-50">
                      <div className="flex flex-col p-1.5 w-36 bg-white dark:bg-[#111622] border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl text-xs font-semibold text-gray-600 dark:text-gray-300 gap-0.5">
                        <div className="px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500">
                          Sort Results
                        </div>
                        <button
                          type="button"
                          data-testid="quick-sort-time"
                          onClick={() => handleSortChange('time')}
                          className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg transition-all cursor-pointer ${
                            sortField === 'time' ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400 font-bold' : 'hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-gray-100'
                          }`}
                          title="Sort by Time (fastest duration first)"
                        >
                          <span className="flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" />Time</span>
                          {sortField === 'time' && (sortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-indigo-600 dark:text-indigo-400" /> : <ArrowDown className="w-3 h-3 text-indigo-600 dark:text-indigo-400" />)}
                        </button>
                        <button
                          type="button"
                          data-testid="quick-sort-speed"
                          onClick={() => handleSortChange('speed')}
                          className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg transition-all cursor-pointer ${
                            sortField === 'speed' ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400 font-bold' : 'hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-gray-100'
                          }`}
                          title="Sort by Speed (highest tokens/sec first)"
                        >
                          <span className="flex items-center gap-1.5"><Zap className="w-3.5 h-3.5" />Speed</span>
                          {sortField === 'speed' && (sortDirection === 'desc' ? <ArrowDown className="w-3 h-3 text-indigo-600 dark:text-indigo-400" /> : <ArrowUp className="w-3 h-3 text-indigo-600 dark:text-indigo-400" />)}
                        </button>
                        <button
                          type="button"
                          data-testid="quick-sort-tokens"
                          onClick={() => handleSortChange('tokens')}
                          className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg transition-all cursor-pointer ${
                            sortField === 'tokens' ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400 font-bold' : 'hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-gray-100'
                          }`}
                          title="Sort by Tokens (highest token count first)"
                        >
                          <span className="flex items-center gap-1.5"><Hash className="w-3.5 h-3.5" />Tokens</span>
                          {sortField === 'tokens' && (sortDirection === 'desc' ? <ArrowDown className="w-3 h-3 text-indigo-600 dark:text-indigo-400" /> : <ArrowUp className="w-3 h-3 text-indigo-600 dark:text-indigo-400" />)}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {/* Anchor link to fastest model's result (Compact Pill + Rollover Detail) */}
                  {fastestResult && (
                    <a
                      href={`#${fastestResult.id}`}
                      data-testid="fastest-result-link"
                      onClick={(e) => {
                        e.preventDefault();
                        if (viewMode === "waterfall") {
                          setViewMode("split");
                        }
                        setSelectedResultId(fastestResult.id);
                        setTimeout(() => {
                          const el = document.getElementById(fastestResult.id);
                          if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
                        }, 100);
                      }}
                      className="inline-flex items-center gap-1 h-7 px-2 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 border border-emerald-200 dark:border-emerald-800 hover:border-emerald-300 text-emerald-800 dark:text-emerald-300 rounded-lg text-[11px] font-bold transition-all shadow-2xs group cursor-pointer max-w-[170px] sm:max-w-[230px]"
                      title={`Jump to fastest result: ${fastestResult.modelName} (${((fastestResult.metrics?.durationMs || 0) / 1000).toFixed(2)}s)`}
                    >
                      <Zap className="w-3 h-3 text-emerald-600 dark:text-emerald-400 fill-emerald-500/20 shrink-0 group-hover:scale-110 transition-transform" />
                      <span className="truncate">
                        Fastest: <span className="font-mono underline decoration-emerald-400 underline-offset-2">{fastestResult.modelName}</span> ({((fastestResult.metrics?.durationMs || 0) / 1000).toFixed(2)}s)
                      </span>
                    </a>
                  )}

                  {/* Compact Legend Dots + Rollover Tooltip */}
                  <div className="relative group/legend hidden sm:block">
                    <div className="h-7 px-2 rounded-lg bg-gray-100/80 dark:bg-gray-800/80 flex items-center gap-1.5 cursor-default">
                      <div className="w-2 h-2 rounded-full bg-gray-300 dark:bg-gray-600" />
                      <div className="w-2 h-2 rounded-full bg-amber-400" />
                      <div className="w-2 h-2 rounded-full bg-emerald-400" />
                    </div>
                    <div className="opacity-0 pointer-events-none group-hover/legend:opacity-100 transition-opacity duration-150 absolute right-0 top-full pt-1.5 z-50">
                      <div className="p-2 w-36 bg-white dark:bg-[#111622] border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-gray-300 dark:bg-gray-600" />Idle</span>
                          <span className="font-mono">{statusCounts.idle}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-amber-400" />Pending</span>
                          <span className="font-mono">{statusCounts.pending}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-emerald-400" />Success</span>
                          <span className="font-mono">{statusCounts.success}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Model Capability & Benchmark XY Graph (Visible in 'graph' mode) */}
              {viewMode === "graph" && (
                <div className="space-y-4">
                  <ModelXYGraph 
                    results={filteredResults}
                    allSelectedModels={configuredModels}
                    selectedId={selectedResultId}
                    onSelectResult={(id) => {
                      setSelectedResultId(id);
                    }}
                    systemPromptTargetModels={enableSystemPrompt ? (systemPromptMode === 'all' ? configuredModels : systemPromptTargetModels) : []}
                    customSystemPrompt={customSystemPrompt}
                  />
                </div>
              )}

              {/* Model Comparison View with Token-Level Diff (Visible in 'compare' mode) */}
              {viewMode === "compare" && (
                <ModelComparisonView 
                  currentResults={filteredResults}
                  history={history}
                  currentPrompt={prompt}
                  initialModelAId={comparisonModelAId}
                  initialModelBId={comparisonModelBId}
                />
              )}

              {/* DevTools Network Waterfall Panel (Visible in 'split' and 'waterfall' modes) */}
              {(viewMode === "split" || viewMode === "waterfall") && (
                <div className="space-y-2">
                  <NetworkWaterfallPanel 
                    results={filteredResults} 
                    selectedId={selectedResultId}
                    sortField={sortField}
                    sortDirection={sortDirection}
                    onSortChange={handleSortChange}
                    onRetryModel={processModel}
                    onSelectResult={(id) => {
                      setSelectedResultId(id);
                      if (viewMode === "waterfall") {
                        setViewMode("split");
                      }
                      setTimeout(() => {
                        const el = document.getElementById(id);
                        if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
                      }, 100);
                    }}
                  />
                </div>
              )}

              {/* Response Cards Grid (Visible in 'split' and 'cards' modes) */}
              {(viewMode === "split" || viewMode === "cards") && (
                <div className="grid grid-cols-1 gap-6">
                  {sortedResults.length === 0 && results.length > 0 && (
                    <div className="bg-white dark:bg-[#111622] rounded-2xl border border-gray-200 dark:border-gray-800 p-8 text-center space-y-3 shadow-xs">
                      <div className="w-10 h-10 rounded-xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center mx-auto text-gray-400 dark:text-gray-500">
                        <Filter className="w-5 h-5" />
                      </div>
                      <p className="text-sm font-bold text-gray-700 dark:text-gray-300">
                        No models matching state filter: <span className="text-indigo-600 dark:text-indigo-400 uppercase font-mono font-bold">{filterStatus}</span>
                      </p>
                      <button
                        type="button"
                        onClick={() => setFilterStatus('all')}
                        className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer shadow-xs"
                      >
                        Show All States ({results.length})
                      </button>
                    </div>
                  )}

                  <AnimatePresence mode="popLayout">
                    {sortedResults.map((result, index) => (
                      <motion.div
                        id={result.id}
                        key={result.id}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        transition={{ duration: 0.3, delay: index * 0.05 }}
                        className={`bg-white dark:bg-[#111622] rounded-2xl border transition-all overflow-hidden scroll-mt-24 ${
                          selectedResultId === result.id ? 'ring-2 ring-indigo-500 border-indigo-200 dark:border-indigo-800 shadow-md' :
                          result.status === 'pending' ? 'border-amber-200 dark:border-amber-900/60 shadow-lg shadow-amber-50 dark:shadow-none ring-1 ring-amber-100 dark:ring-amber-900/40' : 
                          result.status === 'success' ? 'border-gray-100 dark:border-gray-800 shadow-sm' : 
                          result.status === 'error' ? 'border-red-100 dark:border-red-900/60 shadow-sm' : 
                          'border-gray-100 dark:border-gray-800 opacity-60'
                        }`}
                      >
                        {/* Card Header */}
                        <div className="px-5 py-4 border-b border-gray-50 dark:border-gray-800 flex items-center justify-between bg-white dark:bg-[#111622]">
                          <div className="flex items-center gap-3">
                            <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold ${
                              result.status === 'pending' ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400' : 
                              result.status === 'success' ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400' : 
                              result.status === 'error' ? 'bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400' : 
                              'bg-gray-100 dark:bg-gray-800 text-gray-400 dark:text-gray-500'
                            }`}>
                              {index + 1}
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <h3 className="font-bold text-sm font-mono text-gray-900 dark:text-white">{result.modelName}</h3>
                                {result.webSearchMode && result.webSearchMode !== 'off' && (
                                  <span 
                                    className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-100 dark:bg-sky-950/70 text-sky-800 dark:text-sky-300 border border-sky-300 dark:border-sky-700 font-mono shadow-2xs"
                                    title={`Web Search Enabled: ${result.webSearchMode}`}
                                    data-testid={`web-search-badge-${result.modelName}`}
                                  >
                                    <Globe className="w-2.5 h-2.5 text-sky-600 dark:text-sky-400" /> Web Search ({result.webSearchMode})
                                  </span>
                                )}
                                {result.hasSystemPrompt && (
                                  <span 
                                    className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 dark:bg-purple-950/70 text-purple-800 dark:text-purple-300 border border-purple-300 dark:border-purple-700 font-mono shadow-2xs"
                                    title={`Injected Custom System Prompt: "${result.systemPrompt?.slice(0, 100) || 'Custom Directive'}"`}
                                    data-testid={`system-prompt-badge-${result.modelName}`}
                                  >
                                    <Sparkles className="w-2.5 h-2.5 text-purple-600 dark:text-purple-400" /> System Prompt
                                  </span>
                                )}
                                {result.id === fastestResult?.id && (
                                  <span className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 font-mono shadow-2xs">
                                    <Zap className="w-2.5 h-2.5 text-emerald-600 dark:text-emerald-400 fill-emerald-500/20" /> Fastest ({((result.metrics?.durationMs || 0) / 1000).toFixed(2)}s)
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-2 mt-0.5">
                                {result.status === 'pending' && (
                                  <span className="flex items-center gap-1 text-[10px] font-bold text-amber-500 uppercase">
                                    <RefreshCw className="w-2.5 h-2.5 animate-spin" /> Processing
                                  </span>
                                )}
                                {result.status === 'success' && (
                                  <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-500 uppercase">
                                    <CheckCircle2 className="w-2.5 h-2.5" /> Completed
                                  </span>
                                )}
                                {result.status === 'error' && (
                                  <span className="flex items-center gap-1 text-[10px] font-bold text-red-500 uppercase">
                                    <AlertCircle className="w-2.5 h-2.5" /> Failed
                                  </span>
                                )}
                                {result.status === 'idle' && (
                                  <span className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase">Waiting</span>
                                )}
                              </div>
                            </div>
                          </div>

                          {result.status === 'success' && (
                            <div className="flex items-center gap-1">
                              <button 
                                type="button"
                                onClick={() => {
                                  setComparisonModelAId(`current-${result.id}-${result.modelName}`);
                                  setViewMode("compare");
                                }}
                                className="p-2 hover:bg-gray-50 dark:hover:bg-gray-800 rounded-lg text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer"
                                title={`Compare ${result.modelName} with another model`}
                              >
                                <GitCompare className="w-4 h-4" />
                              </button>
                              <button 
                                onClick={() => copyToClipboard(result.output)}
                                className="p-2 hover:bg-gray-50 dark:hover:bg-gray-800 rounded-lg text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer"
                                title="Copy Output"
                              >
                                <Copy className="w-4 h-4" />
                              </button>
                            </div>
                          )}

                          {result.status === 'error' && (
                            <div className="flex items-center gap-1">
                              <button 
                                type="button"
                                onClick={() => processModel(result.id, result.modelName)}
                                data-testid={`retry-button-${result.id}`}
                                className="flex items-center gap-1.5 px-3 py-1.5 bg-red-50 hover:bg-red-100 dark:bg-red-950/60 dark:hover:bg-red-900/60 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800 rounded-lg text-xs font-bold transition-all shadow-2xs cursor-pointer active:scale-95"
                                title={`Retry benchmark for ${result.modelName}`}
                              >
                                <RefreshCw className="w-3.5 h-3.5 text-red-600 dark:text-red-400" />
                                <span>Retry</span>
                              </button>
                            </div>
                          )}
                        </div>

                        {/* Card Body */}
                        <div className="p-5">
                          {result.status === 'idle' && (
                            <div className="py-8 flex flex-col items-center justify-center text-gray-300 dark:text-gray-600">
                              <Clock className="w-8 h-8 mb-2 opacity-20" />
                              <p className="text-xs font-medium">Queued for processing</p>
                            </div>
                          )}

                          {result.status === 'pending' && (
                            <div className="space-y-3">
                              <div className="h-4 bg-gray-100 dark:bg-gray-800 rounded-md w-3/4 animate-pulse" />
                              <div className="h-4 bg-gray-100 dark:bg-gray-800 rounded-md w-full animate-pulse" />
                              <div className="h-4 bg-gray-100 dark:bg-gray-800 rounded-md w-5/6 animate-pulse" />
                            </div>
                          )}

                          {result.status === 'success' && (
                            <div className="space-y-4">
                              {/* Display Mode Switcher: Formatted / Raw / .MD / HTML Preview */}
                              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-gray-100 dark:border-gray-800 text-xs">
                                <div className="flex items-center gap-1 bg-gray-100 dark:bg-gray-800 p-1 rounded-xl font-semibold text-gray-600 dark:text-gray-300">
                                  <button
                                    type="button"
                                    onClick={() => setResultDisplayModes(prev => ({ ...prev, [result.id]: 'formatted' }))}
                                    className={`flex items-center gap-1 px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                                      (resultDisplayModes[result.id] || 'formatted') === 'formatted'
                                        ? 'bg-white dark:bg-[#161c28] text-indigo-600 dark:text-indigo-400 shadow-2xs font-bold'
                                        : 'hover:text-gray-900 dark:hover:text-gray-100'
                                    }`}
                                    title="View formatted output"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                    <span>Formatted</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setResultDisplayModes(prev => ({ ...prev, [result.id]: 'raw' }))}
                                    className={`flex items-center gap-1 px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                                      resultDisplayModes[result.id] === 'raw'
                                        ? 'bg-white dark:bg-[#161c28] text-indigo-600 dark:text-indigo-400 shadow-2xs font-bold'
                                        : 'hover:text-gray-900 dark:hover:text-gray-100'
                                    }`}
                                    title="View raw text output"
                                  >
                                    <Code className="w-3.5 h-3.5" />
                                    <span>Raw</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setResultDisplayModes(prev => ({ ...prev, [result.id]: 'md' }))}
                                    className={`flex items-center gap-1 px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                                      resultDisplayModes[result.id] === 'md'
                                        ? 'bg-white dark:bg-[#161c28] text-indigo-600 dark:text-indigo-400 shadow-2xs font-bold'
                                        : 'hover:text-gray-900 dark:hover:text-gray-100'
                                    }`}
                                    title="View Markdown (.md) source"
                                  >
                                    <FileText className="w-3.5 h-3.5" />
                                    <span>.MD</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setResultDisplayModes(prev => ({ ...prev, [result.id]: 'html' }))}
                                    className={`flex items-center gap-1 px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                                      resultDisplayModes[result.id] === 'html'
                                        ? 'bg-white dark:bg-[#161c28] text-indigo-600 dark:text-indigo-400 shadow-2xs font-bold'
                                        : 'hover:text-gray-900 dark:hover:text-gray-100'
                                    }`}
                                    title="Live HTML preview framed snippet"
                                  >
                                    <Globe className="w-3.5 h-3.5" />
                                    <span>HTML Preview</span>
                                  </button>
                                  {result.audioUrl && (
                                    <button
                                      type="button"
                                      onClick={() => setResultDisplayModes(prev => ({ ...prev, [result.id]: 'audio' }))}
                                      className={`flex items-center gap-1 px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                                        resultDisplayModes[result.id] === 'audio'
                                          ? 'bg-white dark:bg-[#161c28] text-indigo-600 dark:text-indigo-400 shadow-2xs font-bold'
                                          : 'hover:text-gray-900 dark:hover:text-gray-100'
                                      }`}
                                      title="Audio player with download"
                                    >
                                      <Volume2 className="w-3.5 h-3.5" />
                                      <span>Audio</span>
                                    </button>
                                  )}
                                </div>

                                <div className="text-[10px] text-gray-400 dark:text-gray-500 font-mono">
                                  Mode: <strong className="uppercase text-indigo-600 dark:text-indigo-400">{resultDisplayModes[result.id] || 'formatted'}</strong>
                                </div>
                              </div>

                              {/* Output Render Container */}
                              {(() => {
                                const mode = resultDisplayModes[result.id] || 'formatted';
                                const rawText = result.output;

                                // Extract HTML snippet if markdown has ```html ... ``` or ```xml ... ``` or raw HTML
                                let htmlContent = rawText;
                                const htmlMatch = rawText.match(/```(?:html|htm|xml)?\s*([\s\S]*?)```/i);
                                if (htmlMatch && htmlMatch[1]) {
                                  htmlContent = htmlMatch[1].trim();
                                }

                                if (mode === 'raw') {
                                  return (
                                    <pre className="p-4 bg-gray-900 text-gray-100 rounded-xl text-xs font-mono overflow-x-auto whitespace-pre-wrap leading-relaxed max-h-[450px]">
                                      {rawText}
                                    </pre>
                                  );
                                }

                                if (mode === 'md') {
                                  return (
                                    <div className="relative">
                                      <div className="absolute top-2 right-2 px-2 py-0.5 bg-gray-800 text-gray-300 text-[10px] font-mono rounded">
                                        markdown (.md)
                                      </div>
                                      <pre className="p-4 bg-gray-900 text-emerald-300 rounded-xl text-xs font-mono overflow-x-auto whitespace-pre-wrap leading-relaxed max-h-[450px]">
                                        {rawText}
                                      </pre>
                                    </div>
                                  );
                                }

                                if (mode === 'html') {
                                  return (
                                    <div className="space-y-3">
                                      <div className="flex items-center justify-between text-xs font-mono text-gray-500 bg-gray-100 dark:bg-gray-800/80 px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700">
                                        <span className="flex items-center gap-1.5 font-bold text-indigo-600 dark:text-indigo-400">
                                          <Globe className="w-3.5 h-3.5" /> Framed Live HTML Sandbox
                                        </span>
                                        <span>Isolated Iframe</span>
                                      </div>
                                      <iframe
                                        className="w-full h-[500px] bg-white rounded-xl border border-gray-200 shadow-inner"
                                        srcDoc={`<!DOCTYPE html><html><head><style>body { font-family: sans-serif; padding: 1rem; }</style></head><body>${htmlContent}</body></html>`}
                                        title="HTML Preview"
                                        sandbox="allow-scripts"
                                      />
                                    </div>
                                  );
                                }

                                if (mode === 'audio' && result.audioUrl) {
                                  const sizeKB = result.audioBlobSize ? (result.audioBlobSize / 1024).toFixed(1) : '?';
                                  const sizeMB = result.audioBlobSize && result.audioBlobSize > 1048576 ? (result.audioBlobSize / 1048576).toFixed(2) : null;
                                  const mimeType = result.audioMimeType || 'audio/mpeg';
                                  const ext = mimeType.includes('wav') ? 'wav' : mimeType.includes('ogg') ? 'ogg' : mimeType.includes('flac') ? 'flac' : mimeType.includes('aac') ? 'aac' : 'mp3';

                                  return (
                                    <div className="space-y-3">
                                      {/* Audio Header Bar */}
                                      <div className="flex items-center justify-between text-xs font-mono text-gray-500 bg-gray-100 dark:bg-gray-800/80 px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700">
                                        <span className="flex items-center gap-1.5 font-bold text-indigo-600 dark:text-indigo-400">
                                          <Volume2 className="w-3.5 h-3.5" /> Audio Response Player
                                        </span>
                                        <span className="text-gray-400 dark:text-gray-500">
                                          {mimeType} &middot; {sizeMB ? `${sizeMB} MB` : `${sizeKB} KB`}
                                        </span>
                                      </div>

                                      {/* Player Card */}
                                      <div className="bg-gradient-to-br from-indigo-50 via-white to-purple-50 dark:from-indigo-950/40 dark:via-[#161c28] dark:to-purple-950/30 rounded-xl border border-indigo-200/60 dark:border-indigo-800/50 p-5 space-y-4 shadow-sm">
                                        {/* Waveform Visual Decoration */}
                                        <div className="flex items-center justify-center gap-[3px] h-10 opacity-60">
                                          {Array.from({ length: 40 }, (_, i) => {
                                            const h = Math.max(6, Math.abs(Math.sin(i * 0.4 + 1.2) * 36) + Math.random() * 8);
                                            return (
                                              <div
                                                key={i}
                                                className="w-1 rounded-full bg-indigo-400 dark:bg-indigo-500"
                                                style={{ height: `${h}px` }}
                                              />
                                            );
                                          })}
                                        </div>

                                        {/* Native Audio Element */}
                                        <audio
                                          controls
                                          preload="metadata"
                                          className="w-full rounded-lg"
                                          style={{ outline: 'none' }}
                                        >
                                          <source src={result.audioUrl} type={mimeType} />
                                          Your browser does not support the audio element.
                                        </audio>

                                        {/* Download & Info Row */}
                                        <div className="flex items-center justify-between">
                                          <div className="flex items-center gap-2 text-[10px] text-gray-500 dark:text-gray-400 font-mono">
                                            <span className="px-2 py-0.5 bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 rounded-md font-bold uppercase">{ext}</span>
                                            <span>{sizeMB ? `${sizeMB} MB` : `${sizeKB} KB`}</span>
                                            <span>&middot;</span>
                                            <span>{result.modelName}</span>
                                          </div>
                                          <a
                                            href={result.audioUrl}
                                            download={`tts-${result.modelName.replace(/[^a-zA-Z0-9_-]/g, '_')}-${Date.now()}.${ext}`}
                                            className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold transition-all shadow-xs cursor-pointer active:scale-95"
                                            title="Download audio file"
                                          >
                                            <Download className="w-3.5 h-3.5" />
                                            <span>Download .{ext}</span>
                                          </a>
                                        </div>
                                      </div>
                                    </div>
                                  );
                                }

                                // Formatted default (Markdown rendered)
                                return (
                                  <div data-testid={`formatted-markdown-${result.id}`}>
                                    <MarkdownRenderer content={rawText} />
                                  </div>
                                );
                              })()}

                              {/* Prompt vs Completion Token Bar Chart */}
                              {result.metrics && (
                                <div className="p-3 bg-gray-50 dark:bg-[#161c28] rounded-xl border border-gray-200/80 dark:border-gray-800 space-y-2">
                                  <div className="flex items-center justify-between text-xs font-mono">
                                    <span className="font-bold text-gray-700 dark:text-gray-200 flex items-center gap-1.5">
                                      <Hash className="w-3.5 h-3.5 text-indigo-500" />
                                      Token Usage (Prompt vs Completion)
                                    </span>
                                    <span className="text-gray-500 dark:text-gray-400">
                                      Total: <strong className="text-indigo-600 dark:text-indigo-400">{result.metrics.totalTokens}</strong> tokens
                                    </span>
                                  </div>
                                  
                                  {/* Multi-segment Token Bar */}
                                  <div className="h-3 w-full bg-gray-200 dark:bg-gray-700/60 rounded-full overflow-hidden flex shadow-inner">
                                    <div 
                                      style={{ width: `${Math.max(5, Math.round(((result.metrics.promptTokens || 0) / Math.max(1, result.metrics.totalTokens)) * 100))}%` }}
                                      className="h-full bg-indigo-500 hover:bg-indigo-400 transition-colors"
                                      title={`Prompt Tokens: ${result.metrics.promptTokens}`}
                                    />
                                    <div 
                                      style={{ width: `${Math.max(5, Math.round(((result.metrics.completionTokens || 0) / Math.max(1, result.metrics.totalTokens)) * 100))}%` }}
                                      className="h-full bg-emerald-500 hover:bg-emerald-400 transition-colors"
                                      title={`Completion Tokens: ${result.metrics.completionTokens}`}
                                    />
                                  </div>

                                  <div className="flex items-center justify-between text-[10px] font-mono text-gray-500 dark:text-gray-400">
                                    <div className="flex items-center gap-1.5">
                                      <span className="w-2 h-2 rounded-full bg-indigo-500 inline-block" />
                                      <span>Prompt: <strong>{result.metrics.promptTokens}</strong> ({Math.round(((result.metrics.promptTokens || 0) / Math.max(1, result.metrics.totalTokens)) * 100)}%)</span>
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                      <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />
                                      <span>Completion: <strong>{result.metrics.completionTokens}</strong> ({Math.round(((result.metrics.completionTokens || 0) / Math.max(1, result.metrics.totalTokens)) * 100)}%)</span>
                                    </div>
                                  </div>
                                </div>
                              )}
                              
                              {/* DevTools Network Timing & Metrics Component */}
                              <DevToolsTimingDetail result={result} />
                            </div>
                          )}

                          {result.status === 'error' && (
                            <div className="space-y-4">
                              <div className="p-4 bg-red-50 dark:bg-red-950/40 rounded-xl border border-red-100 dark:border-red-900/60 flex gap-3">
                                <AlertCircle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2">
                                    <p className="text-sm font-bold text-red-700 dark:text-red-300">Request Failed ({result.statusCode || 500})</p>
                                    {result.isTimeout && (
                                      <span className="px-2 py-0.5 bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800 text-[10px] font-bold uppercase rounded-md flex items-center gap-1 font-mono">
                                        <Clock className="w-3 h-3" /> Timeout (50s+)
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-xs text-red-600 dark:text-red-400 mt-1 leading-relaxed font-mono break-all">{result.error}</p>
                                  <div className="mt-2.5 flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => processModel(result.id, result.modelName)}
                                      data-testid={`retry-action-${result.id}`}
                                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-600 hover:bg-red-700 active:scale-95 text-white text-xs font-bold rounded-lg shadow-xs transition-all cursor-pointer"
                                    >
                                      <RefreshCw className="w-3.5 h-3.5" />
                                      <span>Retry Request</span>
                                    </button>
                                    <span className="text-[11px] text-red-600/70 dark:text-red-400/70">Re-run query for {result.modelName}</span>
                                  </div>
                                </div>
                              </div>

                              {/* Dedicated Timeout Diagnostics & Troubleshooting Guide */}
                              {result.isTimeout && (
                                <div className="p-4 bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 rounded-xl text-xs text-amber-950 dark:text-amber-200 space-y-3">
                                  <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2 font-bold text-amber-900 dark:text-amber-300">
                                      <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                                      <span>Why did this fail with 500 / Timeout?</span>
                                    </div>
                                    <span className="text-[10px] font-mono font-bold bg-amber-200/70 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300 px-2 py-0.5 rounded">
                                      Duration: {((result.metrics?.durationMs || 0) / 1000).toFixed(1)}s
                                    </span>
                                  </div>

                                  <p className="text-amber-800 dark:text-amber-300 leading-relaxed">
                                    Your local model ran for <strong>{((result.metrics?.durationMs || 0) / 1000).toFixed(1)} seconds</strong>. By default, LiteLLM, Ollama proxies, and gateway routers terminate idle non-streaming connections around <strong>50s-60s</strong> and return HTTP 500.
                                  </p>

                                  <div className="bg-white dark:bg-[#161c28] p-3 rounded-lg border border-amber-200/80 dark:border-amber-900/40 space-y-2.5">
                                    <p className="font-bold text-gray-800 dark:text-gray-200 flex items-center gap-1.5">
                                      <Zap className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" /> Recommended fixes:
                                    </p>
                                    <ul className="space-y-2 text-gray-700 dark:text-gray-300">
                                      <li className="flex items-start gap-2">
                                        <span className="font-bold text-indigo-600 shrink-0">1.</span>
                                        <div>
                                          <strong>Enable Stream Tokens (SSE):</strong> Tokens stream continuously as generated, keeping HTTP packets flowing so proxies never drop the connection.
                                          {!streamResponse && (
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setStreamResponse(true);
                                                processModel(result.id, result.modelName);
                                              }}
                                              className="mt-1.5 inline-flex items-center gap-1 px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold rounded-md shadow-xs transition-colors cursor-pointer"
                                            >
                                              <Activity className="w-3 h-3" /> Enable Streaming & Retry
                                            </button>
                                          )}
                                        </div>
                                      </li>
                                      <li className="flex items-start gap-2">
                                        <span className="font-bold text-indigo-600 shrink-0">2.</span>
                                        <div>
                                          <strong>Increase Request Timeout:</strong> Currently set to {timeoutSeconds}s. Try 300s (5m) or 600s (10m).
                                          <div className="flex gap-2 mt-1">
                                            {[300, 600].map((t) => (
                                              <button
                                                key={t}
                                                type="button"
                                                onClick={() => {
                                                  setTimeoutSeconds(t);
                                                  processModel(result.id, result.modelName);
                                                }}
                                                className="px-2 py-0.5 bg-gray-100 hover:bg-gray-200 text-gray-800 text-[10px] font-bold rounded cursor-pointer"
                                              >
                                                Set to {t / 60}m & Retry
                                              </button>
                                            ))}
                                          </div>
                                        </div>
                                      </li>
                                      <li className="flex items-start gap-2">
                                        <span className="font-bold text-indigo-600 shrink-0">3.</span>
                                        <div>
                                          <strong>LiteLLM Proxy Config:</strong> Add <code className="bg-amber-50 text-amber-900 px-1 py-0.5 rounded font-mono">request_timeout: 300</code> in your <code className="font-mono">config.yaml</code> under <code className="font-mono">litellm_settings</code>.
                                        </div>
                                      </li>
                                    </ul>
                                  </div>
                                </div>
                              )}

                              {/* Still show DevTools network failure timing */}
                              {result.metrics && <DevToolsTimingDetail result={result} />}
                            </div>
                          )}
                        </div>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="max-w-7xl mx-auto px-6 py-12 border-t border-gray-200 dark:border-gray-800 mt-12 transition-colors">
        <div className="flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-2 text-gray-500 dark:text-gray-400">
            <Terminal className="w-4 h-4 text-indigo-500" />
            <span className="text-xs font-medium">Ollama & vLLM Compatible Benchmarking Tool</span>
          </div>
          <div className="flex items-center gap-6 text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">
            <button 
              type="button"
              onClick={() => openDocs('docs')}
              data-testid="footer-docs-link"
              className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer"
            >
              Documentation
            </button>
            <button 
              type="button"
              onClick={() => openDocs('api')}
              data-testid="footer-api-ref-link"
              className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer"
            >
              API Reference
            </button>
            <button 
              type="button"
              onClick={() => openDocs('privacy')}
              data-testid="footer-privacy-link"
              className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer"
            >
              Privacy
            </button>
          </div>
        </div>
      </footer>

      {/* Model Selector Modal */}
      <AnimatePresence>
        {showModelSelector && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowModelSelector(false)}
              className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-md bg-white dark:bg-[#111622] rounded-3xl shadow-2xl border border-gray-100 dark:border-gray-800 overflow-hidden"
            >
              <div className="px-6 py-4 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between bg-white dark:bg-[#111622] sticky top-0 z-10">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-indigo-50 dark:bg-indigo-950/60 rounded-lg flex items-center justify-center">
                    <List className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  </div>
                  <h3 className="font-bold text-gray-900 dark:text-gray-100">Select Models</h3>
                </div>
                <button 
                  onClick={() => setShowModelSelector(false)}
                  aria-label="Close Select Models"
                  className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 space-y-3.5">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input 
                    type="text" 
                    value={modelSearch}
                    onChange={(e) => {
                      setModelSearch(e.target.value);
                      if (modelSelectorListRef.current) {
                        modelSelectorListRef.current.scrollTop = 0;
                      }
                    }}
                    placeholder="Filter models..."
                    aria-label="Filter models"
                    data-testid="model-selector-search-input"
                    className="w-full pl-10 pr-9 py-2.5 bg-gray-50 dark:bg-[#0b0f17] border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all"
                    autoFocus
                  />
                  {modelSearch && (
                    <button
                      type="button"
                      onClick={() => {
                        setModelSearch("");
                        if (modelSelectorListRef.current) {
                          modelSelectorListRef.current.scrollTop = 0;
                        }
                      }}
                      aria-label="Clear model filter"
                      data-testid="clear-model-filter-btn"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-200/70 dark:hover:bg-gray-800 transition-colors cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Filter Mode Chips (All / Selected / Unselected) & Visual Match Indicator */}
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <div className="flex items-center gap-1 bg-gray-100 dark:bg-gray-800 p-0.5 rounded-lg">
                    {(['all', 'selected', 'unselected'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        data-testid={`model-filter-mode-${mode}`}
                        onClick={() => {
                          setModelFilterMode(mode);
                          if (modelSelectorListRef.current) {
                            modelSelectorListRef.current.scrollTop = 0;
                          }
                        }}
                        className={`px-2 py-0.5 rounded-md font-bold capitalize transition-colors cursor-pointer ${
                          modelFilterMode === mode
                            ? 'bg-white dark:bg-[#161c28] text-indigo-600 dark:text-indigo-400 shadow-2xs'
                            : 'text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
                        }`}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                  {(modelSearch.trim() || modelFilterMode !== 'all') && (
                    <span
                      data-testid="model-filter-active-badge"
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 font-semibold truncate max-w-[190px]"
                    >
                      <Filter className="w-2.5 h-2.5 shrink-0" />
                      <span className="truncate">
                        {modelSearch.trim() ? `"${modelSearch.trim()}"` : modelFilterMode}
                      </span>
                    </span>
                  )}
                </div>

                {/* Bulk Select Actions & Counter */}
                <div className="flex items-center justify-between py-1 text-xs">
                  <div className="text-gray-500 dark:text-gray-400 font-medium" data-testid="model-selector-count">
                    {(() => {
                      const currentSelected = new Set<string>(modelList.split("\n").map(m => m.trim()).filter(Boolean));
                      const filtered = getFilteredAvailableModels(modelSearch, modelFilterMode, currentSelected);
                      const selectedCount = filtered.filter(m => currentSelected.has(m)).length;
                      return (
                        <span>
                          <strong className="text-gray-900 dark:text-gray-100 font-bold">{selectedCount}</strong> of {filtered.length} selected
                          {(modelSearch.trim() || modelFilterMode !== 'all') && (
                            <span className="text-indigo-500 dark:text-indigo-400 ml-1 font-semibold">
                              (of {availableModels.length} total)
                            </span>
                          )}
                        </span>
                      );
                    })()}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={selectAllModels}
                      className="px-2.5 py-1 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 font-bold rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer text-xs"
                      title="Select all models matching current filter"
                    >
                      <CheckSquare className="w-3.5 h-3.5" />
                      Select All
                    </button>
                    <button
                      type="button"
                      onClick={unselectAllModels}
                      className="px-2.5 py-1 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 font-bold rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer text-xs"
                      title="Unselect all models matching current filter"
                    >
                      <Square className="w-3.5 h-3.5" />
                      Unselect All
                    </button>
                    <div className="flex items-center bg-gray-100 dark:bg-gray-800 rounded-lg p-0.5" title="Sort ordering">
                      <button
                        type="button"
                        onClick={() => sortModelList('asc')}
                        className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                          modelSortOrder === 'asc' ? 'bg-white dark:bg-[#161c28] text-indigo-600 dark:text-indigo-400 shadow-2xs font-bold' : 'text-gray-500 dark:text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400'
                        }`}
                        title="Sort models A-Z (Ascending)"
                        aria-label="Sort models A to Z"
                      >
                        <ArrowDownAZ className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => sortModelList('desc')}
                        className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                          modelSortOrder === 'desc' ? 'bg-white dark:bg-[#161c28] text-indigo-600 dark:text-indigo-400 shadow-2xs font-bold' : 'text-gray-500 dark:text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400'
                        }`}
                        title="Sort models Z-A (Descending)"
                        aria-label="Sort models Z to A"
                      >
                        <ArrowUpAZ className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={shuffleModelList}
                        className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                          modelSortOrder === 'random' ? 'bg-white dark:bg-[#161c28] text-indigo-600 dark:text-indigo-400 shadow-2xs font-bold' : 'text-gray-500 dark:text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400'
                        }`}
                        title="Random Order (Shuffle models)"
                        aria-label="Random Order"
                      >
                        <Shuffle className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                <div
                  ref={modelSelectorListRef}
                  data-testid="model-selector-list"
                  className="max-h-[300px] overflow-y-auto pr-2 custom-scrollbar"
                >
                  {(() => {
                    const currentSelected = new Set<string>(modelList.split("\n").map(m => m.trim()).filter(Boolean));
                    const filtered = getFilteredAvailableModels(modelSearch, modelFilterMode, currentSelected);

                    if (availableModels.length === 0) {
                      return (
                        <div className="py-12 text-center text-gray-400 dark:text-gray-500">
                          <p className="text-sm">No models found</p>
                        </div>
                      );
                    }

                    if (filtered.length === 0) {
                      return (
                        <div className="py-8 text-center text-gray-400 dark:text-gray-500 space-y-2">
                          <p className="text-sm">
                            No models match {modelSearch.trim() ? `"${modelSearch.trim()}"` : `filter "${modelFilterMode}"`}
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              setModelSearch("");
                              setModelFilterMode("all");
                            }}
                            className="px-3 py-1 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 rounded-lg text-xs font-bold hover:bg-indigo-100 dark:hover:bg-indigo-900/50 cursor-pointer"
                          >
                            Reset Filter
                          </button>
                        </div>
                      );
                    }

                    return filtered.map((model) => {
                      const isSelected = currentSelected.has(model);
                      return (
                        <button
                          key={model}
                          type="button"
                          data-testid={`model-toggle-${model}`}
                          onClick={() => toggleModel(model)}
                          className={`w-full flex items-center justify-between p-3 mb-2 rounded-xl border transition-all text-left group cursor-pointer ${
                            isSelected 
                              ? 'bg-indigo-50/90 dark:bg-indigo-950/60 border-indigo-200 dark:border-indigo-700 text-indigo-900 dark:text-indigo-100 shadow-xs' 
                              : 'bg-white dark:bg-[#0b0f17] border-gray-100 dark:border-gray-800 hover:border-indigo-200 dark:hover:border-indigo-700 hover:bg-gray-50/80 dark:hover:bg-gray-800/60 text-gray-700 dark:text-gray-200'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0 pr-2">
                            <div className={`w-4 h-4 rounded flex items-center justify-center border transition-colors shrink-0 ${
                              isSelected 
                                ? 'bg-indigo-600 border-indigo-600 text-white' 
                                : 'border-gray-300 dark:border-gray-600 bg-white dark:bg-[#161c28] group-hover:border-indigo-400'
                            }`}>
                              {isSelected ? (
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              ) : (
                                <Plus className="w-3 h-3 text-transparent group-hover:text-indigo-400" />
                              )}
                            </div>
                            <span className="text-sm font-mono truncate">
                              {renderHighlightedModelName(model, modelSearch)}
                            </span>
                          </div>
                          <span className={`text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded transition-colors shrink-0 ${
                            isSelected 
                              ? 'bg-indigo-200/70 dark:bg-indigo-800/70 text-indigo-800 dark:text-indigo-100' 
                              : 'text-gray-400 dark:text-gray-500 group-hover:text-indigo-600 dark:group-hover:text-indigo-400'
                          }`}>
                            {isSelected ? 'Selected' : 'Add'}
                          </span>
                        </button>
                      );
                    });
                  })()}
                </div>
              </div>

              <div className="px-6 py-4 bg-gray-50 dark:bg-[#0b0f17] border-t border-gray-100 dark:border-gray-800 flex justify-end">
                <button 
                  onClick={() => setShowModelSelector(false)}
                  className="px-6 py-2 bg-indigo-600 text-white text-sm font-bold rounded-xl hover:bg-indigo-700 transition-colors shadow-lg shadow-indigo-100 dark:shadow-none cursor-pointer"
                >
                  Done
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Supabase Database Setup & Configuration Modal */}
      <SupabaseConfigModal 
        isOpen={isSupabaseModalOpen} 
        onClose={() => setIsSupabaseModalOpen(false)} 
        syncLogs={supabaseSyncLogs}
      />

      {/* Documentation & Reference Modal */}
      <DocumentationModal
        isOpen={isDocsModalOpen}
        onClose={() => setIsDocsModalOpen(false)}
        initialTab={docsModalTab}
      />

      {/* Custom System Prompt Layer Modal */}
      <SystemPromptModal
        isOpen={isSystemPromptModalOpen}
        onClose={() => setIsSystemPromptModalOpen(false)}
        customSystemPrompt={customSystemPrompt}
        setCustomSystemPrompt={setCustomSystemPrompt}
        enableSystemPrompt={enableSystemPrompt}
        setEnableSystemPrompt={setEnableSystemPrompt}
        systemPromptMode={systemPromptMode}
        setSystemPromptMode={setSystemPromptMode}
        systemPromptTargetModels={systemPromptTargetModels}
        setSystemPromptTargetModels={setSystemPromptTargetModels}
        configuredModels={configuredModels}
        toggleSystemPromptModel={toggleSystemPromptModel}
      />

      {/* Import History & Configuration Dialog */}
      <ImportHistoryModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onFileSelected={handleFileUpload}
        onJsonTextSubmit={handleProcessImportedText}
      />
    </div>
  );
}
