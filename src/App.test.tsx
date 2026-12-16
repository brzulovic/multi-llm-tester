import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import App from "./App";

describe("LLM Multi-Tester App", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders the main title", () => {
    render(<App />);
    expect(screen.getByText("LLM Multi-Tester")).toBeInTheDocument();
  });

  it("allows changing the Custom Proxy Base URL and Endpoint Type", () => {
    render(<App />);
    const proxyBaseInput = screen.getByPlaceholderText("http://localhost:4100/") as HTMLInputElement;
    expect(proxyBaseInput.value).toBe("http://localhost:4100/");
    
    // Check Endpoint Type select box has options
    const endpointTypeSelect = screen.getByTestId("endpoint-type-select") as HTMLSelectElement;
    expect(endpointTypeSelect.value).toBe("/v1/chat/completions");

    // Change Custom Proxy Base URL
    fireEvent.change(proxyBaseInput, { target: { value: "http://test-api.com/" } });
    expect(proxyBaseInput.value).toBe("http://test-api.com/");

    // Change Endpoint Type to /v1/responses
    fireEvent.change(endpointTypeSelect, { target: { value: "/v1/responses" } });
    expect(endpointTypeSelect.value).toBe("/v1/responses");

    // Target display updates
    expect(screen.getByTestId("target-endpoint-display").textContent).toBe("http://test-api.com/v1/responses");
  });

  it("allows changing the model list", () => {
    render(<App />);
    const modelListTextarea = screen.getByPlaceholderText(/free/i) as HTMLTextAreaElement;
    expect(modelListTextarea.value).toBe("free");
    fireEvent.change(modelListTextarea, { target: { value: "gpt-4\ngpt-3.5" } });
    expect(modelListTextarea.value).toBe("gpt-4\ngpt-3.5");
  });

  it("toggles parallel mode", () => {
    render(<App />);
    const parallelCheckbox = screen.getByTestId("parallel-mode-checkbox") as HTMLInputElement;
    expect(parallelCheckbox.checked).toBe(false);
    
    fireEvent.click(parallelCheckbox);
    expect(parallelCheckbox.checked).toBe(true);
  });

  it("shows parallel count input when parallel mode is active", () => {
    render(<App />);
    const parallelCheckbox = screen.getByTestId("parallel-mode-checkbox");
    
    // Initially not visible (or not in DOM)
    expect(screen.queryByRole("spinbutton")).not.toBeInTheDocument();
    
    fireEvent.click(parallelCheckbox);
    expect(screen.getByRole("spinbutton")).toBeInTheDocument();
  });

  it("sends custom headers in the fetch request", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ choices: [{ message: { content: "test" } }], usage: {} }),
    });
    (global as any).fetch = mockFetch;

    render(<App />);
    
    const headersTextarea = screen.getByPlaceholderText("x-litellm-api-key: Bearer sk-1234") as HTMLTextAreaElement;
    fireEvent.change(headersTextarea, { target: { value: "Authorization: Bearer my-token\nX-Custom: value" } });
    
    const generateButton = screen.getByText("Generate");
    fireEvent.click(generateButton);

    // Wait for fetch to be called
    await vi.waitFor(() => expect(mockFetch).toHaveBeenCalled());

    const lastCallHeaders = mockFetch.mock.calls[0][1].headers;
    expect(lastCallHeaders["Authorization"]).toBe("Bearer my-token");
    expect(lastCallHeaders["X-Custom"]).toBe("value");
    expect(lastCallHeaders["Content-Type"]).toBe("application/json");
  });

  it("displays DevTools network metrics waterfall after model execution", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      statusText: "OK",
      json: () => Promise.resolve({
        choices: [{ message: { content: "Sample response from model" } }],
        usage: { prompt_tokens: 15, completion_tokens: 45, total_tokens: 60 }
      }),
    });
    (global as any).fetch = mockFetch;

    render(<App />);

    // Set to 1 model for deterministic testing
    const modelListTextarea = screen.getByPlaceholderText(/myGemma3/i) as HTMLTextAreaElement;
    fireEvent.change(modelListTextarea, { target: { value: "test-model-1" } });

    const generateButton = screen.getByText("Generate");
    fireEvent.click(generateButton);

    // Wait for the DevTools Network Timing Waterfall to be displayed
    expect(await screen.findByText("Network Timing Waterfall")).toBeInTheDocument();

    // Await completion of the request
    expect(await screen.findByText("DevTools Network Timing")).toBeInTheDocument();

    // Check that DevTools Network features are rendered
    expect(screen.getByText("DevTools")).toBeInTheDocument();
    expect(screen.getByText("Queueing")).toBeInTheDocument();
    expect(screen.getByText("Waiting (TTFB)")).toBeInTheDocument();
  });

  it("allows switching between Split, DevTools Network, and Cards view modes", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      statusText: "OK",
      json: () => Promise.resolve({
        choices: [{ message: { content: "Response content" } }],
        usage: { prompt_tokens: 10, completion_tokens: 20, total_tokens: 30 }
      }),
    });
    (global as any).fetch = mockFetch;

    render(<App />);

    const modelListTextarea = screen.getByPlaceholderText(/myGemma3/i) as HTMLTextAreaElement;
    fireEvent.change(modelListTextarea, { target: { value: "test-model-alpha" } });

    const generateButton = screen.getByText("Generate");
    fireEvent.click(generateButton);

    expect(await screen.findByText("DevTools Network Timing")).toBeInTheDocument();

    // Click DevTools Network view mode
    const networkViewBtn = screen.getByRole("button", { name: /DevTools Network/i });
    fireEvent.click(networkViewBtn);

    // Network timing waterfall should be visible
    expect(screen.getByText("Network Timing Waterfall")).toBeInTheDocument();

    // Inspect Breakdown button in card
    const splitBtn = screen.getByRole("button", { name: /Split/i });
    fireEvent.click(splitBtn);

    const inspectBtn = screen.getByRole("button", { name: /Inspect Breakdown/i });
    fireEvent.click(inspectBtn);

    // Full Timing drawer should now be open
    expect(screen.getByText("Resource Scheduling")).toBeInTheDocument();
    expect(screen.getByText("Request sent")).toBeInTheDocument();
  });

  it("includes timeout parameter in request payload and headers", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: () => Promise.resolve({ choices: [{ message: { content: "ok" } }], usage: {} }),
    });
    (global as any).fetch = mockFetch;

    render(<App />);

    const modelListTextarea = screen.getByPlaceholderText(/myGemma3/i) as HTMLTextAreaElement;
    fireEvent.change(modelListTextarea, { target: { value: "ollama-glm-5:cloud" } });

    // Click 5m (300s) timeout preset or verify 300s is sent
    const generateBtn = screen.getByText("Generate");
    fireEvent.click(generateBtn);

    await vi.waitFor(() => expect(mockFetch).toHaveBeenCalled());

    const fetchCall = mockFetch.mock.calls[0];
    const headers = fetchCall[1].headers;
    const body = JSON.parse(fetchCall[1].body);

    expect(body.timeout).toBe(300);
    expect(body.request_timeout).toBe(300);
    expect(headers["X-Request-Timeout"]).toBe("300");
    expect(headers["Request-Timeout"]).toBe("300");
  });

  it("diagnoses and displays actionable troubleshooting when a request fails with 500 timeout", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      statusText: "Internal Server Error",
      text: () => Promise.resolve(JSON.stringify({
        error: {
          message: "LiteLLM.TimeoutError: Client timeout after 50.0s. Increase timeout or enable streaming.",
          code: 500
        }
      })),
    });
    (global as any).fetch = mockFetch;

    render(<App />);

    const modelListTextarea = screen.getByPlaceholderText(/myGemma3/i) as HTMLTextAreaElement;
    fireEvent.change(modelListTextarea, { target: { value: "local-functiongemma:270m" } });

    const generateBtn = screen.getByText("Generate");
    fireEvent.click(generateBtn);

    // Should display the 500 error and the custom Timeout badge & diagnostics
    expect(await screen.findByText(/Request Failed \(500\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Timeout \(50s\+\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Why did this fail with 500 \/ Timeout\?/i)).toBeInTheDocument();
    expect(screen.getByText(/Enable Stream Tokens \(SSE\)/i)).toBeInTheDocument();
    expect(screen.getByText(/LiteLLM Proxy Config/i)).toBeInTheDocument();
  });

  it("allows selecting and deselecting models in the model selector modal", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: () => Promise.resolve({
        data: [
          { id: "free" },
          { id: "myGroq" },
          { id: "new-llama-3" }
        ]
      })
    });
    (global as any).fetch = mockFetch;

    render(<App />);

    // Click "Fetch Models"
    const fetchModelsBtn = screen.getByText(/Fetch Models/i);
    fireEvent.click(fetchModelsBtn);

    // Modal should open
    expect(await screen.findByText("Select Models")).toBeInTheDocument();

    // Verify Select All and Unselect All buttons are present
    expect(screen.getByText("Select All")).toBeInTheDocument();
    expect(screen.getByText("Unselect All")).toBeInTheDocument();

    // "free" is in default list, so it should be marked as "Selected"
    const freeRow = screen.getByTestId("model-toggle-free");
    expect(freeRow).toBeInTheDocument();
    expect(freeRow).toHaveTextContent("Selected");

    // Click free to DESELECT it
    fireEvent.click(freeRow);

    // Now it should be deselected (status shows 'Add')
    expect(freeRow).toHaveTextContent("Add");

    // Click new-llama-3 to SELECT it
    const newLlamaRow = screen.getByTestId("model-toggle-new-llama-3");
    expect(newLlamaRow).toHaveTextContent("Add");
    fireEvent.click(newLlamaRow);
    expect(newLlamaRow).toHaveTextContent("Selected");

    // Test Unselect All
    const unselectAllBtn = screen.getByText("Unselect All");
    fireEvent.click(unselectAllBtn);
    expect(newLlamaRow).toHaveTextContent("Add");

    // Test Select All
    const selectAllBtn = screen.getByText("Select All");
    fireEvent.click(selectAllBtn);
    expect(newLlamaRow).toHaveTextContent("Selected");
    expect(freeRow).toHaveTextContent("Selected");

    // Filter models visually
    const filterInput = screen.getByTestId("model-selector-search-input") as HTMLInputElement;
    fireEvent.change(filterInput, { target: { value: "llama" } });
    expect(screen.getByTestId("model-filter-active-badge")).toHaveTextContent('"llama"');
    expect(screen.getByTestId("model-selector-count")).toHaveTextContent("1 of 1 selected");
    expect(screen.queryByTestId("model-toggle-free")).not.toBeInTheDocument();
    const filteredLlamaRow = screen.getByTestId("model-toggle-new-llama-3");
    const markEl = filteredLlamaRow.querySelector("mark");
    expect(markEl).toBeInTheDocument();
    expect(markEl).toHaveTextContent("llama");

    // Clear filter restores all rows
    fireEvent.click(screen.getByTestId("clear-model-filter-btn"));
    expect(screen.getByTestId("model-toggle-free")).toBeInTheDocument();
    expect(screen.getByTestId("model-selector-count")).toHaveTextContent("3 of 3 selected");
  });

  it("shuffles the model list order when Random Order is clicked", async () => {
    render(<App />);

    const modelListTextarea = screen.getByPlaceholderText(/myGemma3/i) as HTMLTextAreaElement;
    const initialList = "model-A\nmodel-B\nmodel-C\nmodel-D\nmodel-E";
    fireEvent.change(modelListTextarea, { target: { value: initialList } });

    // Mock Math.random to guarantee a predictable non-identical permutation
    const originalRandom = Math.random;
    let counter = 0;
    Math.random = () => {
      counter += 0.25;
      return counter % 1;
    };

    try {
      const randomOrderBtns = screen.getAllByRole("button", { name: /Random Order/i });
      fireEvent.click(randomOrderBtns[0]);

      // Verify that all original models are still present, but order is altered
      const newModels = modelListTextarea.value.split("\n").map(m => m.trim()).filter(Boolean);
      expect(newModels.length).toBe(5);
      expect(new Set(newModels)).toEqual(new Set(["model-A", "model-B", "model-C", "model-D", "model-E"]));
      expect(modelListTextarea.value).not.toBe(initialList);
    } finally {
      Math.random = originalRandom;
    }
  });

  it("navigates to sections when clicking Config, Prompt, History, or All without toggling visibility", () => {
    const scrollIntoViewMock = vi.fn();
    window.HTMLElement.prototype.scrollIntoView = scrollIntoViewMock;

    render(<App />);

    const configSection = document.getElementById("section-config");
    const promptSection = document.getElementById("section-prompt");
    const historySection = document.getElementById("section-history");

    expect(configSection).toBeInTheDocument();
    expect(promptSection).toBeInTheDocument();
    expect(historySection).toBeInTheDocument();

    // Find tab buttons in the view column
    const configTabBtn = screen.getByTestId("tab-config");
    const promptTabBtn = screen.getByTestId("tab-prompt");
    const historyTabBtn = screen.getByTestId("tab-history");
    const allTabBtn = screen.getByTestId("tab-all");

    expect(configTabBtn).toBeInTheDocument();
    expect(promptTabBtn).toBeInTheDocument();
    expect(historyTabBtn).toBeInTheDocument();
    expect(allTabBtn).toBeInTheDocument();

    // Click Prompt tab - navigates to section, does not hide other sections
    fireEvent.click(promptTabBtn);
    expect(promptTabBtn).toHaveClass("bg-indigo-600");
    expect(configSection).not.toHaveClass("hidden");
    expect(promptSection).not.toHaveClass("hidden");
    expect(historySection).not.toHaveClass("hidden");

    // Click History tab - navigates to section, does not hide other sections
    fireEvent.click(historyTabBtn);
    expect(historyTabBtn).toHaveClass("bg-indigo-600");
    expect(configSection).not.toHaveClass("hidden");
    expect(promptSection).not.toHaveClass("hidden");
    expect(historySection).not.toHaveClass("hidden");

    // Click Config tab - navigates to section, does not hide other sections
    fireEvent.click(configTabBtn);
    expect(configTabBtn).toHaveClass("bg-indigo-600");
    expect(configSection).not.toHaveClass("hidden");
    expect(promptSection).not.toHaveClass("hidden");
    expect(historySection).not.toHaveClass("hidden");

    // Click All tab
    fireEvent.click(allTabBtn);
    expect(allTabBtn).toHaveClass("bg-indigo-600");
    expect(configSection).not.toHaveClass("hidden");
    expect(promptSection).not.toHaveClass("hidden");
    expect(historySection).not.toHaveClass("hidden");
  });

  it("sorts network waterfall list by Name and State columns", async () => {
    const mockFetch = vi.fn().mockImplementation((url, options) => {
      const body = JSON.parse(options.body);
      const model = body.model;
      if (model === "beta-model") {
        return Promise.resolve({
          ok: true,
          status: 200,
          statusText: "OK",
          json: () => Promise.resolve({
            choices: [{ message: { content: "Beta success" } }],
            usage: { total_tokens: 30 }
          }),
        });
      }
      return Promise.reject(new Error("Alpha error"));
    });
    (global as any).fetch = mockFetch;

    render(<App />);

    const modelListTextarea = screen.getByPlaceholderText(/myGemma3/i) as HTMLTextAreaElement;
    fireEvent.change(modelListTextarea, { target: { value: "beta-model\nalpha-model" } });

    const generateBtn = screen.getByText("Generate");
    fireEvent.click(generateBtn);

    // Wait for waterfall table to render
    const nameSortBtn = await screen.findByTitle(/Click to sort by model Name/i);
    const stateSortBtn = await screen.findByTitle(/Click to sort by State/i);

    expect(nameSortBtn).toBeInTheDocument();
    expect(stateSortBtn).toBeInTheDocument();

    // Click Name sort button to sort ascending
    fireEvent.click(nameSortBtn);
    expect(screen.getByTitle(/Click to sort by model Name/i)).toBeInTheDocument();

    // Click State sort button to sort by status
    fireEvent.click(stateSortBtn);
    expect(screen.getByTitle(/Click to sort by State/i)).toBeInTheDocument();
  });

  it("toggles the left column visibility using the header button", () => {
    render(<App />);

    const toggleBtn = screen.getByTestId("toggle-left-column-btn");
    expect(toggleBtn).toBeInTheDocument();
    expect(screen.getByText("Hide Controls")).toBeInTheDocument();

    // Verify left column elements are initially visible
    expect(screen.getByTestId("tab-config")).toBeInTheDocument();

    // Click to hide left column
    fireEvent.click(toggleBtn);
    expect(toggleBtn).toHaveTextContent("Show Controls");
    expect(screen.queryByTestId("tab-config")).not.toBeInTheDocument();

    // Click to restore left column
    fireEvent.click(toggleBtn);
    expect(toggleBtn).toHaveTextContent("Hide Controls");
    expect(screen.getByTestId("tab-config")).toBeInTheDocument();

    // Verify toggle visibility button inside the column div
    const colToggleBtn = screen.getByTestId("toggle-visibility-button");
    expect(colToggleBtn).toBeInTheDocument();
    fireEvent.click(colToggleBtn);
    expect(screen.queryByTestId("tab-config")).not.toBeInTheDocument();
  });

  it("toggles API Endpoint and Custom Headers fields when clicking on their labels", () => {
    render(<App />);

    // Custom Proxy Base URL input is initially visible
    const endpointInput = screen.getByPlaceholderText("http://localhost:4100/");
    expect(endpointInput).toBeInTheDocument();

    // Click API Endpoint label to toggle closed
    const endpointLabel = screen.getByText("API Endpoint");
    fireEvent.click(endpointLabel);
    expect(screen.queryByPlaceholderText("http://localhost:4100/")).not.toBeInTheDocument();

    // Click again to toggle open
    fireEvent.click(endpointLabel);
    expect(screen.getByPlaceholderText("http://localhost:4100/")).toBeInTheDocument();

    // Custom Headers textarea is initially visible
    const headersTextarea = screen.getByPlaceholderText("x-litellm-api-key: Bearer sk-1234");
    expect(headersTextarea).toBeInTheDocument();

    // Click Custom Headers label to toggle closed
    const headersLabel = screen.getByText("Custom Headers (one per line)");
    fireEvent.click(headersLabel);
    expect(screen.queryByPlaceholderText("x-litellm-api-key: Bearer sk-1234")).not.toBeInTheDocument();

    // Click again to toggle open
    fireEvent.click(headersLabel);
    expect(screen.getByPlaceholderText("x-litellm-api-key: Bearer sk-1234")).toBeInTheDocument();
  });

  it("renders history dropbox and triggers import", async () => {
    render(<App />);

    // Switch to History tab
    const historyTabBtn = screen.getByTestId("tab-history");
    fireEvent.click(historyTabBtn);

    // Verify Dropbox is present
    const dropbox = screen.getByTestId("history-dropbox");
    expect(dropbox).toBeInTheDocument();
    expect(screen.getByText(/Drag & drop history JSON, or click to browse/i)).toBeInTheDocument();

    // Verify file input exists
    const fileInput = screen.getByTestId("history-file-input") as HTMLInputElement;
    expect(fileInput).toBeInTheDocument();

    // Test drag over state on dropbox
    fireEvent.dragOver(dropbox);
    expect(screen.getByText(/Drop JSON history file here/i)).toBeInTheDocument();

    fireEvent.dragLeave(dropbox);
    expect(screen.getByText(/Drag & drop history JSON, or click to browse/i)).toBeInTheDocument();

    // Simulate uploading a JSON file via input
    const sampleHistory = [
      {
        id: "hist-101",
        timestamp: Date.now(),
        prompt: "Sample imported benchmark prompt",
        endpoint: "http://localhost:4100/v1/chat/completions",
        results: [
          {
            id: "res-1",
            modelName: "free",
            status: "success",
            output: "Great response!"
          }
        ]
      }
    ];
    const file = new File([JSON.stringify(sampleHistory)], "history.json", {
      type: "application/json",
    });

    fireEvent.change(fileInput, { target: { files: [file] } });

    // Wait for imported entry to show in list
    expect(await screen.findByText("Sample imported benchmark prompt")).toBeInTheDocument();
    expect(screen.getByText(/Imported 1 history session/i)).toBeInTheDocument();
  });

  it("supports sorting results by time or speed and provides an anchor link to the fastest result", async () => {
    let callCount = 0;
    const mockFetch = vi.fn().mockImplementation(() => {
      callCount++;
      // Model 1: slower, lower tokens/sec
      // Model 2: faster, higher tokens/sec
      const isFirst = callCount % 2 === 1;
      return Promise.resolve({
        ok: true,
        status: 200,
        statusText: "OK",
        json: () => Promise.resolve({
          choices: [{ message: { content: isFirst ? "Response from Model Alpha" : "Response from Model Beta" } }],
          usage: { prompt_tokens: 10, completion_tokens: isFirst ? 20 : 50, total_tokens: isFirst ? 30 : 60 }
        }),
      });
    });
    (global as any).fetch = mockFetch;

    render(<App />);

    // Configure two models
    const modelListTextarea = screen.getByPlaceholderText(/free/i) as HTMLTextAreaElement;
    fireEvent.change(modelListTextarea, { target: { value: "model-alpha\nmodel-beta" } });

    const generateButton = screen.getByText("Generate");
    fireEvent.click(generateButton);

    // Wait for completion of both models
    expect(await screen.findByText("Response from Model Alpha")).toBeInTheDocument();
    expect(await screen.findByText("Response from Model Beta")).toBeInTheDocument();

    // Verify Fastest result anchor link in Results header is rendered
    const fastestLink = await screen.findByTestId("fastest-result-link");
    expect(fastestLink).toBeInTheDocument();
    expect(fastestLink.tagName.toLowerCase()).toBe("a");
    expect(fastestLink.getAttribute("href")).toMatch(/^#[a-zA-Z0-9_-]+/);
    expect(fastestLink).toHaveTextContent(/Fastest:/i);

    // Verify Fastest anchor link in DevTools NetworkWaterfallPanel
    const fastestWaterfallAnchor = screen.getByTestId("fastest-result-anchor");
    expect(fastestWaterfallAnchor).toBeInTheDocument();
    expect(fastestWaterfallAnchor.getAttribute("href")).toMatch(/^#[a-zA-Z0-9_-]+/);

    // Test clicking the fastest anchor link
    fireEvent.click(fastestLink);

    // Verify Quick Sort by Time button
    const sortByTimeBtn = screen.getByTestId("quick-sort-time");
    expect(sortByTimeBtn).toBeInTheDocument();
    fireEvent.click(sortByTimeBtn);

    // Verify Quick Sort by Speed button
    const sortBySpeedBtn = screen.getByTestId("quick-sort-speed");
    expect(sortBySpeedBtn).toBeInTheDocument();
    fireEvent.click(sortBySpeedBtn);

    // Verify Time and Speed column buttons in Network Waterfall
    const sortTimeBtn = screen.getByTestId("sort-time-btn");
    const sortSpeedBtn = screen.getByTestId("sort-speed-btn");
    expect(sortTimeBtn).toBeInTheDocument();
    expect(sortSpeedBtn).toBeInTheDocument();

    fireEvent.click(sortTimeBtn);
    fireEvent.click(sortSpeedBtn);
  });

  it("opens Supabase database setup modal and allows saving configuration", () => {
    render(<App />);

    // Supabase button in header
    const supabaseBtn = screen.getByTestId("supabase-config-btn");
    expect(supabaseBtn).toBeInTheDocument();

    // Click to open modal
    fireEvent.click(supabaseBtn);

    // Verify modal title and fields
    expect(screen.getByText("Supabase Database Setup")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("https://xyzcompany.supabase.co")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("llm_tester_")).toBeInTheDocument();
    expect(screen.getByText("Insert results to Supabase after each run")).toBeInTheDocument();
    expect(screen.getByText("make supabase-init DATABASE_URL=\"postgresql://postgres:pwd@db.ref.supabase.co:5432/postgres\"")).toBeInTheDocument();

    // Enter credentials and table prefix
    const urlInput = screen.getByPlaceholderText("https://xyzcompany.supabase.co");
    const keyInput = screen.getByPlaceholderText("eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...");
    const prefixInput = screen.getByPlaceholderText("llm_tester_");
    fireEvent.change(urlInput, { target: { value: "https://my-project.supabase.co" } });
    fireEvent.change(keyInput, { target: { value: "my-anon-key-123" } });
    fireEvent.change(prefixInput, { target: { value: "llm_tester_" } });

    // Click Save Settings
    const saveBtn = screen.getByText("Save Settings");
    fireEvent.click(saveBtn);
    expect(screen.getByText("Saved!")).toBeInTheDocument();

    // Close modal
    const closeBtn = screen.getByLabelText("Close Supabase modal");
    fireEvent.click(closeBtn);
    expect(screen.queryByText("Supabase Database Setup")).not.toBeInTheDocument();
  });

  it("provides common LLM testing prompts selectbox and populates textarea", () => {
    render(<App />);

    const select = screen.getByTestId("common-prompts-select") as HTMLSelectElement;
    expect(select).toBeInTheDocument();

    // Verify key test prompts are present
    expect(screen.getByText(/Car Wash Test - Should you walk or drive\?/i)).toBeInTheDocument();
    expect(screen.getByText(/9\.9 vs 9\.11 - Which one is larger\?/i)).toBeInTheDocument();
    expect(screen.getByText(/Strawberry Test - How many r’s are in the word/i)).toBeInTheDocument();
    expect(screen.getByText(/The Missing Dollar - A classic logic puzzle involving money\./i)).toBeInTheDocument();
    expect(screen.getByText(/Word Transformation - Change one word into another/i)).toBeInTheDocument();

    // Select Car Wash Test
    fireEvent.change(select, { target: { value: "car-wash" } });
    const promptTextarea = screen.getByPlaceholderText("Enter your prompt here...") as HTMLTextAreaElement;
    expect(promptTextarea.value).toContain("car wash");

    // Select 9.9 vs 9.11
    fireEvent.change(select, { target: { value: "9-9-vs-9-11" } });
    expect(promptTextarea.value).toContain("9.9 or 9.11");

    // Select Strawberry Test
    fireEvent.change(select, { target: { value: "strawberry" } });
    expect(promptTextarea.value).toContain("strawberry");

    // Verify Nerdy Kings prompts are present
    expect(screen.getByText(/1\. 🌐 Environnement Web \(OS\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Clone MacOS/i)).toBeInTheDocument();
    expect(screen.getByText(/10\. FPS Doom-like/i)).toBeInTheDocument();
    expect(screen.getByText(/14\. Simulateur Spaceship 3D/i)).toBeInTheDocument();
    expect(screen.getByText(/15\. NerdyPocket Console/i)).toBeInTheDocument();

    // Select Nerdy Kings prompt: FPS Doom-like
    fireEvent.change(select, { target: { value: "nerdy-10-fps-doom" } });
    expect(promptTextarea.value).toContain("DOOM");

    // Select Nerdy Kings prompt: Clone MacOS
    fireEvent.change(select, { target: { value: "nerdy-clone-macos" } });
    expect(promptTextarea.value).toContain("MacOS");

    // Verify the 5 Internet & Web Search presets are present
    expect(screen.getByText(/Latest AI & LLM Releases/i)).toBeInTheDocument();
    expect(screen.getByText(/Frontend Stack Release Check/i)).toBeInTheDocument();
    expect(screen.getByText(/Live LLM API Pricing Comparison/i)).toBeInTheDocument();
    expect(screen.getByText(/Deep Fact-Check & Citation Audit/i)).toBeInTheDocument();
    expect(screen.getByText(/Trending Open-Source Dev Tools/i)).toBeInTheDocument();

    // Selecting an internet preset populates prompt and enables Web Search
    fireEvent.change(select, { target: { value: "internet-ai-releases" } });
    expect(promptTextarea.value).toContain("Search the web for the most notable AI and LLM model releases");
    const webSearchCheckbox = screen.getByTestId("web-search-checkbox") as HTMLInputElement;
    expect(webSearchCheckbox.checked).toBe(true);
  });

  it("switches to Model Comparison view and displays token diff side-by-side", async () => {
    // Seed history with completed results
    const sampleHistory = [
      {
        id: "hist-101",
        timestamp: Date.now() - 5000,
        prompt: "Car wash test",
        endpoint: "http://localhost:4100/v1/chat/completions",
        results: [
          {
            id: "res-a",
            modelName: "model-alpha",
            status: "success" as const,
            output: "You should drive your car to the car wash.",
            metrics: {
              durationMs: 320,
              tokensPerSecond: 120,
              totalTokens: 10,
              promptTokens: 5,
              completionTokens: 5,
              ttfbMs: 50
            }
          },
          {
            id: "res-b",
            modelName: "model-beta",
            status: "success" as const,
            output: "You must drive your vehicle into the car wash.",
            metrics: {
              durationMs: 480,
              tokensPerSecond: 95,
              totalTokens: 11,
              promptTokens: 5,
              completionTokens: 6,
              ttfbMs: 70
            }
          }
        ]
      }
    ];

    localStorage.setItem("llm_tester_history", JSON.stringify(sampleHistory));

    render(<App />);

    // Click Comparison view mode button
    const compareBtn = screen.getByTestId("empty-open-compare-btn");
    expect(compareBtn).toBeInTheDocument();
    fireEvent.click(compareBtn);

    // Verify Model Output Comparison header
    expect(screen.getByText("Model Output Comparison")).toBeInTheDocument();
    expect(screen.getByText("Side-by-Side Diff")).toBeInTheDocument();
    expect(screen.getByText("Unified Diff")).toBeInTheDocument();
    expect(screen.getByText("Raw Text")).toBeInTheDocument();

    // Verify token diff displays outputs for both models
    const outputA = screen.getByTestId("compare-output-a");
    const outputB = screen.getByTestId("compare-output-b");
    expect(outputA).toBeInTheDocument();
    expect(outputB).toBeInTheDocument();

    expect(outputA.textContent).toContain("car");
    expect(outputB.textContent).toContain("vehicle");

    // Test switching to Unified Diff mode
    const unifiedBtn = screen.getByText("Unified Diff");
    fireEvent.click(unifiedBtn);
    expect(screen.getByText("Unified Inline Diff")).toBeInTheDocument();

    // Test switching to Raw Text mode
    const rawBtn = screen.getByText("Raw Text");
    fireEvent.click(rawBtn);
    expect(screen.getByTestId("compare-output-a")).toBeInTheDocument();
  });

  it("renders 'Export to CSV' button in History section and downloads benchmark CSV", () => {
    // Seed history with benchmark runs
    const sampleHistory = [
      {
        id: "hist-csv-1",
        timestamp: 1717200000000,
        prompt: "9.9 vs 9.11 Which is larger?",
        endpoint: "http://localhost:8000/v1/chat/completions",
        results: [
          {
            id: "res-gpt",
            modelName: "gpt-4o",
            status: "success" as const,
            output: "9.9 is larger than 9.11.",
            statusCode: 200,
            metrics: {
              durationMs: 450,
              tokensPerSecond: 80.0,
              promptTokens: 10,
              completionTokens: 8,
              totalTokens: 18,
              ttfbMs: 120,
              downloadMs: 330,
              queueMs: 5,
              requestSentMs: 2
            }
          },
          {
            id: "res-claude",
            modelName: "claude-3-5-sonnet",
            status: "success" as const,
            output: "9.9 is greater because 9.9 = 9.90 > 9.11.",
            statusCode: 200,
            metrics: {
              durationMs: 520,
              tokensPerSecond: 65.0,
              promptTokens: 10,
              completionTokens: 12,
              totalTokens: 22,
              ttfbMs: 140,
              downloadMs: 380,
              queueMs: 6,
              requestSentMs: 2
            }
          }
        ]
      }
    ];

    localStorage.setItem("llm_tester_history", JSON.stringify(sampleHistory));

    // Mock document.createElement('a') and URL methods for download test
    let downloadedBlobContent = "";
    let downloadedFilename = "";

    const originalCreateElement = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tagName: string) => {
      if (tagName.toLowerCase() === 'a') {
        const el = originalCreateElement('a');
        el.click = vi.fn().mockImplementation(() => {
          downloadedFilename = el.getAttribute('download') || '';
        });
        return el;
      }
      return originalCreateElement(tagName);
    });

    global.URL.createObjectURL = vi.fn().mockImplementation((blob: Blob) => {
      // Store blob contents for test assertions
      const reader = new FileReader();
      reader.onload = () => {
        downloadedBlobContent = reader.result as string;
      };
      reader.readAsText(blob);
      return 'blob:http://localhost/test-csv';
    });
    global.URL.revokeObjectURL = vi.fn();

    render(<App />);

    // Switch to History section
    const historyTabBtn = screen.getByTestId("tab-history");
    fireEvent.click(historyTabBtn);

    // Verify Export to CSV button is rendered in the History section
    const exportCsvBtn = screen.getByTestId("export-csv-btn");
    expect(exportCsvBtn).toBeInTheDocument();
    expect(screen.getByText("Export to CSV")).toBeInTheDocument();

    // Click Export to CSV button
    fireEvent.click(exportCsvBtn);

    // Verify success banner/status notification appears
    expect(screen.getByText(/Exported benchmark data to CSV successfully!/i)).toBeInTheDocument();
    expect(downloadedFilename).toContain(".csv");
  });

  it("supports sort ordering (A-Z and Z-A) for model list and replaces RANDOM ORDER text with sort icon", () => {
    render(<App />);

    const modelListTextarea = screen.getByPlaceholderText(/myGemma3/i) as HTMLTextAreaElement;
    fireEvent.change(modelListTextarea, { target: { value: "zebra\napple\nmango\nbanana" } });

    // Verify the visible text "RANDOM ORDER" is NOT rendered in the document
    expect(screen.queryByText("Random Order")).not.toBeInTheDocument();
    expect(screen.queryByText("RANDOM ORDER")).not.toBeInTheDocument();

    // Verify Sort A-Z button sorts models ascending
    const sortAscBtn = screen.getByTestId("sort-models-asc-btn");
    expect(sortAscBtn).toBeInTheDocument();
    fireEvent.click(sortAscBtn);
    expect(modelListTextarea.value).toBe("apple\nbanana\nmango\nzebra");

    // Verify Sort Z-A button sorts models descending
    const sortDescBtn = screen.getByTestId("sort-models-desc-btn");
    expect(sortDescBtn).toBeInTheDocument();
    fireEvent.click(sortDescBtn);
    expect(modelListTextarea.value).toBe("zebra\nmango\nbanana\napple");

    // Verify Random Order icon button is still present and accessible
    const randomOrderBtn = screen.getByTestId("random-order-btn");
    expect(randomOrderBtn).toBeInTheDocument();
  });

  it("supports switching to sepia light, sepia dark, and greenish sepia themes", () => {
    render(<App />);

    const themeToggleBtn = screen.getByTestId("theme-toggle-btn");
    expect(themeToggleBtn).toBeInTheDocument();

    // Open theme menu
    fireEvent.click(themeToggleBtn);

    // Verify options are present: Sepia Light, Sepia Dark, Greenish Sepia
    const sepiaLightOpt = screen.getByTestId("theme-option-sepia-light");
    const sepiaDarkOpt = screen.getByTestId("theme-option-sepia-dark");
    const sepiaGreenOpt = screen.getByTestId("theme-option-sepia-green");

    expect(sepiaLightOpt).toBeInTheDocument();
    expect(sepiaDarkOpt).toBeInTheDocument();
    expect(sepiaGreenOpt).toBeInTheDocument();

    // Select Sepia Light
    fireEvent.click(sepiaLightOpt);
    expect(document.documentElement.classList.contains("theme-sepia-light")).toBe(true);

    // Reopen menu and select Sepia Dark
    fireEvent.click(themeToggleBtn);
    fireEvent.click(screen.getByTestId("theme-option-sepia-dark"));
    expect(document.documentElement.classList.contains("theme-sepia-dark")).toBe(true);
    expect(document.documentElement.classList.contains("dark")).toBe(true);

    // Reopen menu and select Greenish Sepia
    fireEvent.click(themeToggleBtn);
    fireEvent.click(screen.getByTestId("theme-option-sepia-green"));
    expect(document.documentElement.classList.contains("theme-sepia-green")).toBe(true);
  });

  it("supports API Base URL presets, adding new API presets, and all endpoint types", () => {
    render(<App />);

    // Check API Base URL presets
    const ollamaPreset = screen.getByTestId("preset-ollama");
    expect(ollamaPreset).toBeInTheDocument();
    fireEvent.click(ollamaPreset);

    // Proxy Base URL input should update to Ollama
    const proxyInput = screen.getByTestId("custom-proxy-base-url-input") as HTMLInputElement;
    expect(proxyInput.value).toBe("http://localhost:11434/");

    // Check target endpoint display has updated
    expect(screen.getByTestId("target-endpoint-display").textContent).toBe("http://localhost:11434/v1/chat/completions");

    // Add API base URL via Add API form
    const addApiBtn = screen.getByTestId("add-api-btn");
    fireEvent.click(addApiBtn);

    const nameInput = screen.getByTestId("new-api-name-input");
    const urlInput = screen.getByTestId("new-api-url-input");
    fireEvent.change(nameInput, { target: { value: "Custom Proxy" } });
    fireEvent.change(urlInput, { target: { value: "http://192.168.1.100:5000/" } });

    const saveBtn = screen.getByTestId("save-new-api-btn");
    fireEvent.click(saveBtn);

    // Verify proxy input updated to the newly added API
    expect(proxyInput.value).toBe("http://192.168.1.100:5000/");

    // Select Endpoint Type: /v1/embeddings
    const endpointTypeSelect = screen.getByTestId("endpoint-type-select") as HTMLSelectElement;
    fireEvent.change(endpointTypeSelect, { target: { value: "/v1/embeddings" } });
    expect(screen.getByTestId("target-endpoint-display").textContent).toBe("http://192.168.1.100:5000/v1/embeddings");

    // Select Endpoint Type: /v1/audio/speech
    fireEvent.change(endpointTypeSelect, { target: { value: "/v1/audio/speech" } });
    expect(screen.getByTestId("target-endpoint-display").textContent).toBe("http://192.168.1.100:5000/v1/audio/speech");

    // Select Custom endpoint
    fireEvent.change(endpointTypeSelect, { target: { value: "custom" } });
    const customPathInput = screen.getByTestId("custom-endpoint-path-input");
    fireEvent.change(customPathInput, { target: { value: "/v1/custom/test" } });
    expect(screen.getByTestId("target-endpoint-display").textContent).toBe("http://192.168.1.100:5000/v1/custom/test");

    // Test copy button
    const copyBtn = screen.getByTestId("copy-endpoint-btn");
    expect(copyBtn).toBeInTheDocument();
    fireEvent.click(copyBtn);
  });

  it("filters results by state using the state select dropdown in results toolbar", async () => {
    const mockFetch = vi.fn().mockImplementation((url, options) => {
      const body = JSON.parse(options.body);
      const model = body.model;
      if (model === "success-model") {
        return Promise.resolve({
          ok: true,
          status: 200,
          statusText: "OK",
          json: () => Promise.resolve({
            choices: [{ message: { content: "Output from success model" } }],
            usage: { total_tokens: 42 }
          }),
        });
      }
      return Promise.reject(new Error("Connection refused to failed-model"));
    });
    (global as any).fetch = mockFetch;

    render(<App />);

    const modelListTextarea = screen.getByPlaceholderText(/myGemma3/i) as HTMLTextAreaElement;
    fireEvent.change(modelListTextarea, { target: { value: "success-model\nfailed-model" } });

    const generateBtn = screen.getByText("Generate");
    fireEvent.click(generateBtn);

    // Wait for models to finish
    expect(await screen.findByText("Output from success model")).toBeInTheDocument();
    expect(await screen.findByText(/Connection refused to failed-model/i)).toBeInTheDocument();

    // Verify filter state select exists
    const filterSelect = screen.getByTestId("filter-state-select") as HTMLSelectElement;
    expect(filterSelect).toBeInTheDocument();
    expect(filterSelect.value).toBe("all");

    // Filter by 'error'
    fireEvent.change(filterSelect, { target: { value: "error" } });
    expect(screen.getByText(/Connection refused to failed-model/i)).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByText("Output from success model")).not.toBeInTheDocument();
    });

    // Filter by 'success'
    fireEvent.change(filterSelect, { target: { value: "success" } });
    expect(screen.getByText("Output from success model")).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByText(/Connection refused to failed-model/i)).not.toBeInTheDocument();
    });

    // Filter back to 'all'
    fireEvent.change(filterSelect, { target: { value: "all" } });
    expect(await screen.findByText("Output from success model")).toBeInTheDocument();
    expect(await screen.findByText(/Connection refused to failed-model/i)).toBeInTheDocument();
  });

  it("supports sorting results and waterfall table by tokens", async () => {
    let callCount = 0;
    const mockFetch = vi.fn().mockImplementation(() => {
      callCount++;
      const isFirst = callCount % 2 === 1;
      return Promise.resolve({
        ok: true,
        status: 200,
        statusText: "OK",
        json: () => Promise.resolve({
          choices: [{ message: { content: isFirst ? "Alpha model output with 15 tokens" : "Beta model output with 85 tokens" } }],
          usage: { prompt_tokens: 10, completion_tokens: isFirst ? 5 : 75, total_tokens: isFirst ? 15 : 85 }
        }),
      });
    });
    (global as any).fetch = mockFetch;

    render(<App />);

    const modelListTextarea = screen.getByPlaceholderText(/myGemma3/i) as HTMLTextAreaElement;
    fireEvent.change(modelListTextarea, { target: { value: "alpha-model\nbeta-model" } });

    const generateBtn = screen.getByText("Generate");
    fireEvent.click(generateBtn);

    expect(await screen.findByText("Alpha model output with 15 tokens")).toBeInTheDocument();
    expect(await screen.findByText("Beta model output with 85 tokens")).toBeInTheDocument();

    // Verify quick sort tokens button exists in results header
    const sortTokensQuickBtn = screen.getByTestId("quick-sort-tokens");
    expect(sortTokensQuickBtn).toBeInTheDocument();
    fireEvent.click(sortTokensQuickBtn);

    // Verify sort tokens button exists in waterfall table
    const sortTokensTableBtn = screen.getByTestId("sort-tokens-btn");
    expect(sortTokensTableBtn).toBeInTheDocument();
    fireEvent.click(sortTokensTableBtn);
  });

  it("allows configuring custom system prompt and injecting it into payload for specific models", async () => {
    let sentBodies: any[] = [];
    const mockFetch = vi.fn().mockImplementation((url, options) => {
      if (options?.body) {
        sentBodies.push(JSON.parse(options.body));
      }
      return Promise.resolve({
        ok: true,
        status: 200,
        statusText: "OK",
        json: () => Promise.resolve({
          choices: [{ message: { content: "Response generated" } }],
          usage: { prompt_tokens: 10, completion_tokens: 20, total_tokens: 30 }
        })
      });
    });
    (global as any).fetch = mockFetch;

    render(<App />);

    // Configure model list with model-A and model-B
    const modelListTextarea = screen.getByPlaceholderText(/myGemma3/i) as HTMLTextAreaElement;
    fireEvent.change(modelListTextarea, { target: { value: "model-A\nmodel-B" } });

    // Enable custom system prompt
    const enableSysPromptCheckbox = screen.getByTestId("enable-system-prompt-checkbox");
    fireEvent.click(enableSysPromptCheckbox);
    expect((enableSysPromptCheckbox as HTMLInputElement).checked).toBe(true);

    // Expand system prompt field if not already open
    const toggleSysField = screen.getByTestId("toggle-system-prompt-field");
    const sysPromptInput = screen.getByTestId("system-prompt-textarea") as HTMLTextAreaElement;
    fireEvent.change(sysPromptInput, { target: { value: "You are a specialized test system prompt." } });

    // Target only model-A specifically
    const modelAChip = screen.getByTestId("system-prompt-chip-model-A");
    fireEvent.click(modelAChip);

    // Click Generate
    const generateBtn = screen.getByText("Generate");
    fireEvent.click(generateBtn);

    await waitFor(() => {
      expect(sentBodies.length).toBe(2);
    });

    // Check payload for model-A: should contain system prompt
    const modelABody = sentBodies.find(b => b.model === "model-A");
    expect(modelABody).toBeDefined();
    expect(modelABody.messages.some((m: any) => m.role === "system" && m.content.includes("specialized test system prompt"))).toBe(true);

    // Check payload for model-B: should NOT contain system prompt
    const modelBBody = sentBodies.find(b => b.model === "model-B");
    expect(modelBBody).toBeDefined();
    expect(modelBBody.messages.some((m: any) => m.role === "system")).toBe(false);
  });

  it("renders XY Graph view mode and displays model capabilities on mouseover", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      statusText: "OK",
      json: () => Promise.resolve({
        choices: [{ message: { content: "Sample output" } }],
        usage: { prompt_tokens: 12, completion_tokens: 24, total_tokens: 36 }
      })
    });
    (global as any).fetch = mockFetch;

    render(<App />);

    // Open XY Graph from empty state button
    const openGraphBtn = screen.getByTestId("empty-open-graph-btn");
    expect(openGraphBtn).toBeInTheDocument();
    fireEvent.click(openGraphBtn);

    // Check XY Graph container is rendered
    expect(screen.getByTestId("model-xy-graph-container")).toBeInTheDocument();
    expect(screen.getByTestId("xy-graph-x-axis-select")).toBeInTheDocument();
    expect(screen.getByTestId("xy-graph-y-axis-select")).toBeInTheDocument();

    // Check model node is rendered
    const freeNode = screen.getByTestId("xy-node-free");
    expect(freeNode).toBeInTheDocument();

    // Hover over node to show capabilities tooltip
    fireEvent.mouseEnter(freeNode);
    expect(screen.getByTestId("xy-graph-tooltip")).toBeInTheDocument();
    expect(screen.getByText(/Context Window/i)).toBeInTheDocument();
    expect(screen.getByText(/Modalities/i)).toBeInTheDocument();
  });

  it("opens Documentation and API Reference modal from footer and header", () => {
    render(<App />);

    // Check footer link exists
    const docsLink = screen.getByTestId("footer-docs-link");
    expect(docsLink).toBeInTheDocument();

    // Click Documentation link
    fireEvent.click(docsLink);
    expect(screen.getByTestId("docs-modal-container")).toBeInTheDocument();
    expect(screen.getAllByText("README.md").length).toBeGreaterThan(0);

    // Switch to API Reference tab
    const apiTab = screen.getByTestId("tab-api-ref");
    fireEvent.click(apiTab);
    expect(screen.getAllByText("REFERENCE.md").length).toBeGreaterThan(0);

    // Close modal
    const closeBtn = screen.getByTestId("close-docs-modal");
    fireEvent.click(closeBtn);
    expect(screen.queryByTestId("docs-modal-container")).not.toBeInTheDocument();
  });

  it("provides button next to Test Connection to show Supabase content in a grid table", async () => {
    render(<App />);

    // Open Supabase modal
    const supabaseBtn = screen.getByTestId("supabase-config-btn");
    fireEvent.click(supabaseBtn);

    // Verify "Test Connection" button exists
    const testBtn = screen.getByTestId("supabase-test-btn");
    expect(testBtn).toBeInTheDocument();

    // Verify "View Data Grid Table" button exists next to Test Connection
    const viewGridBtn = screen.getByTestId("supabase-view-data-grid-btn");
    expect(viewGridBtn).toBeInTheDocument();
  });

  it("opens up a layer for Custom System Prompt with presets, directive, and target models", async () => {
    render(<App />);

    // Click "Open Layer" button
    const openLayerBtn = screen.getByTestId("open-system-prompt-layer-btn");
    expect(openLayerBtn).toBeInTheDocument();
    fireEvent.click(openLayerBtn);

    // Verify layer dialog and title
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText("Custom System Prompt Layer")).toBeInTheDocument();

    // Verify presets are present
    expect(screen.getByText("Concise Expert")).toBeInTheDocument();
    expect(screen.getByText("Deep Analyst")).toBeInTheDocument();
    expect(screen.getByText("Code Architect")).toBeInTheDocument();

    // Verify System Directive Content textarea
    const directiveInput = screen.getByTestId("layer-system-prompt-textarea");
    expect(directiveInput).toBeInTheDocument();

    // Verify Target Models toggle buttons
    expect(screen.getByTestId("layer-system-prompt-mode-specific")).toBeInTheDocument();
    expect(screen.getByTestId("layer-system-prompt-mode-all")).toBeInTheDocument();

    // Click "All Models" mode
    fireEvent.click(screen.getByTestId("layer-system-prompt-mode-all"));
    expect(screen.getByText(/System prompt will be injected into payloads for/i)).toBeInTheDocument();

    // Close layer
    const closeBtn = screen.getByTestId("close-system-prompt-layer-btn");
    fireEvent.click(closeBtn);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("hides disabled message next to Custom System Prompt and displays it on hover container", () => {
    render(<App />);
    const disabledMsg = screen.getByTestId("sys-prompt-disabled-msg");
    expect(disabledMsg).toBeInTheDocument();
    // Class contains opacity-0 and group-hover/sysprompt:opacity-100
    expect(disabledMsg.className).toContain("opacity-0");
    expect(disabledMsg.className).toContain("group-hover/sysprompt:opacity-100");
  });

  it("provides retry button for failed results and supports retrying all failed models", async () => {
    let callCount = 0;
    const mockFetch = vi.fn().mockImplementation(() => {
      callCount++;
      if (callCount <= 1) {
        return Promise.reject(new Error("Connection timeout"));
      }
      return Promise.resolve({
        ok: true,
        status: 200,
        statusText: "OK",
        json: () => Promise.resolve({
          choices: [{ message: { content: "Retry recovered successfully" } }],
          usage: { prompt_tokens: 10, completion_tokens: 15, total_tokens: 25 }
        })
      });
    });
    (global as any).fetch = mockFetch;

    render(<App />);

    // Trigger generate
    const generateBtn = screen.getByText("Generate");
    fireEvent.click(generateBtn);

    // Wait for failure
    await waitFor(() => {
      expect(screen.getByText(/Failed/i)).toBeInTheDocument();
    });

    // Check individual retry button exists
    const retryBtn = screen.getByText("Retry Request");
    expect(retryBtn).toBeInTheDocument();

    // Check bulk retry menu button in top bar
    const bulkRetryBtn = screen.getByTestId("bulk-retry-menu-btn");
    expect(bulkRetryBtn).toBeInTheDocument();

    // Click retry
    fireEvent.click(retryBtn);

    await waitFor(() => {
      expect(screen.getByText("Retry recovered successfully")).toBeInTheDocument();
    });
  });

  it("supports zooming in, zooming out, and resetting zoom in XY Graph", () => {
    render(<App />);

    // Open XY graph
    const openGraphBtn = screen.getByTestId("empty-open-graph-btn");
    fireEvent.click(openGraphBtn);

    // Check zoom controls
    const zoomLevelEl = screen.getByTestId("xy-graph-zoom-level");
    expect(zoomLevelEl).toHaveTextContent("100%");

    const zoomInBtn = screen.getByTestId("xy-graph-zoom-in-btn");
    const zoomOutBtn = screen.getByTestId("xy-graph-zoom-out-btn");

    // Click zoom in
    fireEvent.click(zoomInBtn);
    expect(zoomLevelEl).toHaveTextContent("135%");

    // Reset button should now be visible
    const resetZoomBtn = screen.getByTestId("xy-graph-reset-zoom-btn");
    expect(resetZoomBtn).toBeInTheDocument();

    // Click reset
    fireEvent.click(resetZoomBtn);
    expect(zoomLevelEl).toHaveTextContent("100%");
  });

  it("fills model list when clicking a history run", () => {
    const sampleHistory = [
      {
        id: "hist-restore-test",
        timestamp: Date.now(),
        prompt: "Historical prompt for test",
        endpoint: "https://api.openai.com/v1",
        results: [
          {
            id: "model-1",
            modelName: "claude-3-5-sonnet",
            status: "success",
            output: "Output 1",
            metrics: { durationMs: 1200, tokensPerSecond: 45, totalTokens: 100 }
          },
          {
            id: "model-2",
            modelName: "gpt-4o",
            status: "success",
            output: "Output 2",
            metrics: { durationMs: 900, tokensPerSecond: 60, totalTokens: 120 }
          }
        ],
        models: ["claude-3-5-sonnet", "gpt-4o"]
      }
    ];
    localStorage.setItem("llm_tester_history", JSON.stringify(sampleHistory));

    render(<App />);

    // Model list starts with default
    const modelTextarea = screen.getByPlaceholderText(/myGemma3/i) as HTMLTextAreaElement;
    expect(modelTextarea.value).toBe("free");

    // Go to History section
    const historyTab = screen.getByTestId("tab-history");
    fireEvent.click(historyTab);

    // Click on history entry
    const entryEl = screen.getByText("Historical prompt for test");
    fireEvent.click(entryEl);

    // Verify model list is now filled with models from history
    expect(modelTextarea.value).toBe("claude-3-5-sonnet\ngpt-4o");
    expect((screen.getByPlaceholderText(/Enter your prompt/i) as HTMLTextAreaElement).value).toBe("Historical prompt for test");
  });

  it("renders layout resizer handle and allows dragging left layout to expand and contract", () => {
    render(<App />);

    const resizer = screen.getByTestId("layout-resizer");
    expect(resizer).toBeInTheDocument();

    // Start dragging right to expand
    fireEvent.mouseDown(resizer, { clientX: 380 });
    // Move mouse to expand
    fireEvent.mouseMove(window, { clientX: 520 });
    // Release
    fireEvent.mouseUp(window);

    // Verify stored width expanded
    expect(localStorage.getItem("llm_tester_sidebar_width")).toBe("520");

    // Start dragging left to contract
    fireEvent.mouseDown(resizer, { clientX: 520 });
    // Move mouse to contract
    fireEvent.mouseMove(window, { clientX: 320 });
    // Release
    fireEvent.mouseUp(window);

    // Verify stored width contracted
    expect(localStorage.getItem("llm_tester_sidebar_width")).toBe("320");

    // Test touch drag support
    fireEvent.touchStart(resizer, { touches: [{ clientX: 320 }] });
    fireEvent.touchMove(window, { touches: [{ clientX: 450 }] });
    fireEvent.touchEnd(window);
    expect(localStorage.getItem("llm_tester_sidebar_width")).toBe("450");

    // Double click to reset
    fireEvent.doubleClick(resizer);
    expect(localStorage.getItem("llm_tester_sidebar_width")).toBe("380");
  });

  it("renders Target Messages under Target URL with trimmed one-line text, full curl command in title, and copy functionality", () => {
    render(<App />);

    // Verify Target URL is present
    expect(screen.getByTestId("target-endpoint-display")).toBeInTheDocument();

    // Verify Target Messages label and element are present
    const messagesDisplay = screen.getByTestId("target-messages-display");
    expect(messagesDisplay).toBeInTheDocument();

    // Verify one-line trimmed text contains user messages
    expect(messagesDisplay.textContent).toContain("Describe all your capabilities");
    expect(messagesDisplay.className).toContain("truncate");
    expect(messagesDisplay.className).toContain("whitespace-nowrap");

    // Verify title attribute contains full curl command and messages content
    const titleAttr = messagesDisplay.getAttribute("title");
    expect(titleAttr).toBeTruthy();
    expect(titleAttr).toContain("curl -X POST");
    expect(titleAttr).toContain("Content-Type: application/json");
    expect(titleAttr).toContain("-d '");
    expect(titleAttr).toContain("messages");

    // Verify copy button exists and can be clicked
    const copyBtn = screen.getByTestId("copy-messages-btn");
    expect(copyBtn).toBeInTheDocument();
    fireEvent.click(copyBtn);
  });

  it("renders right column header with fixed/sticky positioning when results are loaded", () => {
    const sampleHistory = [
      {
        id: "hist-sticky-test",
        timestamp: Date.now(),
        prompt: "Sticky header test prompt",
        results: [
          {
            id: "model-1",
            modelName: "claude-3-5-sonnet",
            status: "success",
            output: "Output 1",
            metrics: { durationMs: 1200, tokensPerSecond: 45, totalTokens: 100 }
          }
        ],
        models: ["claude-3-5-sonnet"]
      }
    ];
    localStorage.setItem("llm_tester_history", JSON.stringify(sampleHistory));

    render(<App />);

    // Load history
    const historyTab = screen.getByTestId("tab-history");
    fireEvent.click(historyTab);
    const entryEl = screen.getByText("Sticky header test prompt");
    fireEvent.click(entryEl);

    // Verify right column toolbar has sticky classes
    const toolbar = screen.getByTestId("results-header-toolbar");
    expect(toolbar).toBeInTheDocument();
    expect(toolbar.className).toContain("sticky");
    expect(toolbar.className).toContain("top-[58px]");
    expect(toolbar.className).toContain("z-20");
  });

  it("provides sub editable headers table form and verifies/prepends LITELLM_PROXY_API_KEY from env", () => {
    const prevEnvKey = process.env.LITELLM_PROXY_API_KEY;
    delete process.env.LITELLM_PROXY_API_KEY;

    try {
      render(<App />);

      const headersTextarea = screen.getByTestId("custom-headers-textarea") as HTMLTextAreaElement;
      expect(headersTextarea.value).toBe("");

      // Add x-litellm-api-key via sub-table quick button and edit its value in the table row
      const addLiteLLMBtn = screen.getByTestId("add-litellm-header-btn");
      fireEvent.click(addLiteLLMBtn);

      const valueInput = screen.getByLabelText("Header value row 1") as HTMLInputElement;
      fireEvent.change(valueInput, { target: { value: "Bearer sk-user-table-key" } });
      expect(headersTextarea.value).toBe("x-litellm-api-key: Bearer sk-user-table-key");

      // Set env LITELLM_PROXY_API_KEY and click Verify to prepend to custom headers
      process.env.LITELLM_PROXY_API_KEY = "sk-env-proxy-secret";
      fireEvent.change(headersTextarea, { target: { value: "X-Custom: abc" } });

      const verifyBtn = screen.getByTestId("verify-headers-btn");
      fireEvent.click(verifyBtn);

      expect(headersTextarea.value).toBe("x-litellm-api-key: Bearer sk-env-proxy-secret\nX-Custom: abc");
      const verifyBanner = screen.getByTestId("headers-verify-status");
      expect(verifyBanner).toHaveTextContent(/LITELLM_PROXY_API_KEY/i);
    } finally {
      if (prevEnvKey !== undefined) {
        process.env.LITELLM_PROXY_API_KEY = prevEnvKey;
      } else {
        delete process.env.LITELLM_PROXY_API_KEY;
      }
    }
  });

  it("renders Parallel Mode, SSE, Request Timeout, and Supabase Sync in one compact single-line bar", () => {
    render(<App />);

    const bar = screen.getByTestId("config-quick-toggles-bar");
    expect(bar).toBeInTheDocument();
    expect(bar.className).toContain("grid-cols-4");

    expect(screen.getByTestId("parallel-mode-checkbox")).toBeInTheDocument();
    const sseSwitch = screen.getByRole("switch", { name: /Stream Tokens \(SSE\)/i });
    expect(sseSwitch).toBeInTheDocument();
    fireEvent.click(sseSwitch);
    expect(sseSwitch).toHaveAttribute("aria-checked", "false");

    const timeoutInput = screen.getByLabelText("Request Timeout in seconds") as HTMLInputElement;
    expect(timeoutInput).toBeInTheDocument();
    const preset1m = screen.getByRole("button", { name: "1m" });
    fireEvent.click(preset1m);
    expect(timeoutInput.value).toBe("60");

    const supaBtn = screen.getByTestId("config-supabase-sync-btn");
    expect(supaBtn).toBeInTheDocument();
    fireEvent.click(supaBtn);
    expect(screen.getByText("Supabase Database Setup")).toBeInTheDocument();
  });

  it("keeps Generate button visible outside the Prompt container even when Prompt is collapsed", async () => {
    render(<App />);

    const promptSection = document.getElementById("section-prompt");
    const generateBtn = screen.getByTestId("sidebar-generate-btn");
    expect(promptSection).not.toBeNull();
    expect(promptSection!.contains(generateBtn)).toBe(false);
    expect(generateBtn).toBeVisible();

    // Collapse Prompt section
    const promptToggle = screen.getByTestId("prompt-section-toggle-btn");
    fireEvent.click(promptToggle);

    await waitFor(() => {
      expect(screen.queryByPlaceholderText("Enter your prompt here...")).not.toBeInTheDocument();
    });

    // Generate button remains rendered and visible outside #section-prompt
    expect(screen.getByTestId("sidebar-generate-btn")).toBeVisible();
    expect(screen.getByTestId("sidebar-clear-results-btn")).toBeVisible();
  });

  it("renders a red Stop button near Generate and aborts in-flight generation when clicked", async () => {
    let capturedSignal: AbortSignal | undefined;
    const mockFetch = vi.fn().mockImplementation((_url: string, opts?: RequestInit) => {
      capturedSignal = opts?.signal ?? undefined;
      return new Promise((_resolve, reject) => {
        if (opts?.signal) {
          opts.signal.addEventListener("abort", () => {
            reject(opts.signal?.reason || new DOMException("The operation was aborted.", "AbortError"));
          });
        }
      });
    });
    (global as any).fetch = mockFetch;

    render(<App />);

    const stopBtn = screen.getByTestId("sidebar-stop-btn");
    const headerStopBtn = screen.getByTestId("header-stop-btn");
    expect(stopBtn).toBeInTheDocument();
    expect(stopBtn).toHaveClass("bg-red-600");
    expect(stopBtn).toBeDisabled();
    expect(headerStopBtn).toBeDisabled();

    // Start generation
    fireEvent.click(screen.getByTestId("sidebar-generate-btn"));

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalled();
      expect(stopBtn).not.toBeDisabled();
    });

    // Click Stop button
    fireEvent.click(stopBtn);

    expect(capturedSignal?.aborted).toBe(true);
    expect(await screen.findByText("Stopped by user")).toBeInTheDocument();
    expect(screen.queryByText(/Timeout \(50s\+\)/i)).not.toBeInTheDocument();
    expect(stopBtn).toBeDisabled();
  });

  it("renders Markdown elements in Formatted view and keeps raw syntax in .MD mode", async () => {
    const markdownOutput = [
      "# Benchmark Summary",
      "",
      "This includes **bold insight** and `inline_metric`.",
      "",
      "- Fast latency",
      "- Clear output",
      "",
      "| Model | Score |",
      "| :--- | :--- |",
      "| free | 99 |",
    ].join("\n");

    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      statusText: "OK",
      json: () => Promise.resolve({
        choices: [{ message: { content: markdownOutput } }],
        usage: { prompt_tokens: 10, completion_tokens: 30, total_tokens: 40 },
      }),
    });
    (global as any).fetch = mockFetch;

    render(<App />);

    fireEvent.click(screen.getByTestId("sidebar-generate-btn"));

    // Heading, strong, code, list, and table should be rendered as real HTML elements in Formatted view
    expect(await screen.findByRole("heading", { level: 1, name: "Benchmark Summary" })).toBeInTheDocument();
    expect(screen.getByText("bold insight").tagName.toLowerCase()).toBe("strong");
    expect(screen.getByText("inline_metric").tagName.toLowerCase()).toBe("code");
    expect(screen.getByText("Fast latency").closest("li")).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "99" })).toBeInTheDocument();

    // Switching to .MD displays raw markdown source
    fireEvent.click(screen.getByRole("button", { name: ".MD" }));
    expect(screen.getByText("markdown (.md)")).toBeInTheDocument();
  });

  it("opens the Import dialog when clicking Import and imports pasted JSON history", async () => {
    render(<App />);

    fireEvent.click(screen.getByTestId("tab-history"));

    const importBtn = screen.getByTestId("import-json-btn");
    fireEvent.click(importBtn);

    const dialog = await screen.findByTestId("import-history-modal");
    expect(dialog).toBeInTheDocument();
    expect(screen.getByTestId("modal-choose-file-label")).toBeInTheDocument();

    const jsonTextarea = screen.getByTestId("import-json-textarea") as HTMLTextAreaElement;
    const payload = [
      {
        id: "hist-modal-99",
        timestamp: Date.now(),
        prompt: "Imported via dialog prompt",
        endpoint: "http://localhost:4100/v1/chat/completions",
        results: [
          { id: "r-99", modelName: "free", status: "success", output: "Modal imported response" },
        ],
      },
    ];
    fireEvent.change(jsonTextarea, { target: { value: JSON.stringify(payload) } });
    fireEvent.click(screen.getByTestId("confirm-import-json-btn"));

    await waitFor(() => {
      expect(screen.queryByTestId("import-history-modal")).not.toBeInTheDocument();
    });

    expect(await screen.findByText("Imported via dialog prompt")).toBeInTheDocument();
    expect(screen.getByText(/Imported 1 history session/i)).toBeInTheDocument();
  });
});

