import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { MarkdownRenderer } from "./MarkdownRenderer";

describe("MarkdownRenderer", () => {
  it("renders headings, bold, italic, strikethrough, and inline code", () => {
    render(
      <MarkdownRenderer
        content={`# Title Heading\n\n## Subtitle\n\nThis has **bold**, *italic*, ~~deleted~~, and \`inlineCode()\`.`}
      />
    );

    expect(screen.getByRole("heading", { level: 1, name: "Title Heading" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Subtitle" })).toBeInTheDocument();
    expect(screen.getByText("bold").tagName.toLowerCase()).toBe("strong");
    expect(screen.getByText("italic").tagName.toLowerCase()).toBe("em");
    expect(screen.getByText("deleted").tagName.toLowerCase()).toBe("del");
    expect(screen.getByText("inlineCode()").tagName.toLowerCase()).toBe("code");
  });

  it("renders unordered, ordered, and task lists", () => {
    render(
      <MarkdownRenderer
        content={`- First bullet\n- Second bullet\n\n1. Step one\n2. Step two\n\n- [x] Done task\n- [ ] Open task`}
      />
    );

    expect(screen.getByText("First bullet").closest("li")).toBeInTheDocument();
    expect(screen.getByText("Step one").closest("ol")).toBeInTheDocument();
    const checkboxes = screen.getAllByRole("checkbox");
    expect(checkboxes).toHaveLength(2);
    expect(checkboxes[0]).toBeChecked();
    expect(checkboxes[1]).not.toBeChecked();
  });

  it("renders fenced code blocks with language badge and GFM tables", () => {
    render(
      <MarkdownRenderer
        content={`\`\`\`typescript\nconst x: number = 42;\n\`\`\`\n\n| Model | Speed |\n| :--- | ---: |\n| gpt-4o | 85 |`}
      />
    );

    expect(screen.getByText("typescript")).toBeInTheDocument();
    expect(screen.getByText("const x: number = 42;")).toBeInTheDocument();
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Model" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "gpt-4o" })).toBeInTheDocument();
  });

  it("sanitizes unsafe javascript links while keeping https links clickable", () => {
    render(
      <MarkdownRenderer
        content={`[Safe](https://example.com) and [Unsafe](javascript:alert(1))`}
      />
    );

    const safeLink = screen.getByRole("link", { name: "Safe" });
    expect(safeLink).toHaveAttribute("href", "https://example.com");
    expect(screen.queryByRole("link", { name: "Unsafe" })).not.toBeInTheDocument();
    expect(screen.getByText("Unsafe")).toBeInTheDocument();
  });
});
