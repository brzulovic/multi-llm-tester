import React, { useState } from "react";
import { Check, Copy } from "lucide-react";

interface MarkdownRendererProps {
  content: string;
  className?: string;
}

function isSafeUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/") || trimmed.startsWith("#")) return true;
  try {
    const parsed = new URL(trimmed);
    return ["http:", "https:", "mailto:"].includes(parsed.protocol);
  } catch {
    return false;
  }
}

const CodeBlock: React.FC<{ language: string; code: string }> = ({ language, code }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(code).catch(() => {});
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="my-2.5 rounded-xl overflow-hidden border border-gray-200 dark:border-gray-700/80 bg-gray-950 text-gray-100">
      <div className="flex items-center justify-between px-3 py-1.5 bg-gray-900 border-b border-gray-800 text-[11px] font-mono text-gray-400">
        <span className="uppercase tracking-wider font-semibold text-gray-300">
          {language || "code"}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md hover:bg-gray-800 text-gray-300 hover:text-white transition-colors cursor-pointer"
          title="Copy code snippet"
        >
          {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
          <span>{copied ? "Copied" : "Copy"}</span>
        </button>
      </div>
      <pre className="p-3.5 overflow-x-auto text-xs font-mono leading-relaxed text-gray-100">
        <code>{code}</code>
      </pre>
    </div>
  );
};

function renderInline(text: string, keyPrefix = "inline"): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  let remaining = text;
  let idx = 0;

  // Pattern matches escaped chars, inline code, links, bold+italic, bold, italic, strikethrough
  const tokenRegex =
    /\\([\\`*_{}[\]()#+\-.!~])|`([^`]+)`|\[([^\]]+)\]\(([^)\s]+(?:\s+"[^"]*")?)\)|\*\*\*([\s\S]+?)\*\*\*|___([\s\S]+?)___|\*\*([\s\S]+?)\*\*|__([\s\S]+?)__|\*([^*\n]+?)\*|_([^_\n]+?)_|~~([\s\S]+?)~~/;

  while (remaining.length > 0) {
    const match = tokenRegex.exec(remaining);
    if (!match) {
      nodes.push(remaining);
      break;
    }

    if (match.index > 0) {
      nodes.push(remaining.slice(0, match.index));
    }

    const key = `${keyPrefix}-${idx++}`;

    if (match[1] !== undefined) {
      // Escaped character
      nodes.push(match[1]);
    } else if (match[2] !== undefined) {
      // Inline code
      nodes.push(
        <code
          key={key}
          className="px-1.5 py-0.5 mx-0.5 rounded-md bg-gray-100 dark:bg-gray-800 text-indigo-700 dark:text-indigo-300 font-mono text-[0.85em] border border-gray-200/70 dark:border-gray-700/70"
        >
          {match[2]}
        </code>
      );
    } else if (match[3] !== undefined && match[4] !== undefined) {
      // Markdown link
      const label = match[3];
      const rawUrl = match[4].replace(/\s+"[^"]*"$/, "");
      if (isSafeUrl(rawUrl)) {
        nodes.push(
          <a
            key={key}
            href={rawUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-indigo-600 dark:text-indigo-400 underline decoration-indigo-400/60 underline-offset-2 hover:text-indigo-700 dark:hover:text-indigo-300 font-medium"
          >
            {renderInline(label, `${key}-lnk`)}
          </a>
        );
      } else {
        nodes.push(
          <span key={key} className="underline text-gray-500">
            {label}
          </span>
        );
      }
    } else if (match[5] !== undefined || match[6] !== undefined) {
      // Bold + Italic
      const inner = match[5] ?? match[6] ?? "";
      nodes.push(
        <strong key={key} className="font-bold italic text-gray-900 dark:text-white">
          {renderInline(inner, `${key}-bi`)}
        </strong>
      );
    } else if (match[7] !== undefined || match[8] !== undefined) {
      // Bold
      const inner = match[7] ?? match[8] ?? "";
      nodes.push(
        <strong key={key} className="font-bold text-gray-900 dark:text-white">
          {renderInline(inner, `${key}-b`)}
        </strong>
      );
    } else if (match[9] !== undefined || match[10] !== undefined) {
      // Italic
      const inner = match[9] ?? match[10] ?? "";
      nodes.push(
        <em key={key} className="italic">
          {renderInline(inner, `${key}-i`)}
        </em>
      );
    } else if (match[11] !== undefined) {
      // Strikethrough
      nodes.push(
        <del key={key} className="line-through text-gray-500 dark:text-gray-400">
          {renderInline(match[11], `${key}-del`)}
        </del>
      );
    }

    remaining = remaining.slice(match.index + match[0].length);
  }

  return nodes;
}

function splitTableRow(row: string): string[] {
  const trimmed = row.trim().replace(/^\|/, "").replace(/\|$/, "");
  return trimmed.split("|").map((cell) => cell.trim());
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes("|")) return false;
  const cells = splitTableRow(trimmed);
  return cells.length > 0 && cells.every((c) => /^:?-{3,}:?$/.test(c));
}

function parseTableAlignments(line: string): Array<"left" | "center" | "right"> {
  return splitTableRow(line).map((cell) => {
    if (cell.startsWith(":") && cell.endsWith(":")) return "center";
    if (cell.endsWith(":")) return "right";
    return "left";
  });
}

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({ content, className = "" }) => {
  const lines = content.replace(/\r\n?/g, "\n").split("\n");
  const elements: React.ReactNode[] = [];
  let i = 0;
  let blockKey = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    // Skip blank lines
    if (!trimmed) {
      i++;
      continue;
    }

    // Fenced code blocks (``` or ~~~)
    const fenceMatch = line.match(/^\s*(```|~~~)\s*([^\s`~]*)?/);
    if (fenceMatch) {
      const fenceMarker = fenceMatch[1];
      const language = fenceMatch[2] || "";
      const codeLines: string[] = [];
      i++;
      while (i < lines.length) {
        if (lines[i].trim().startsWith(fenceMarker)) {
          i++;
          break;
        }
        codeLines.push(lines[i]);
        i++;
      }
      elements.push(
        <CodeBlock key={`blk-${blockKey++}`} language={language} code={codeLines.join("\n")} />
      );
      continue;
    }

    // Horizontal rule
    if (/^(\*{3,}|-{3,}|_{3,})$/.test(trimmed)) {
      elements.push(
        <hr key={`blk-${blockKey++}`} className="my-4 border-gray-200 dark:border-gray-700/80" />
      );
      i++;
      continue;
    }

    // Headings (# to ######)
    const headingMatch = line.match(/^\s*(#{1,6})\s+(.+?)(?:\s+#+\s*)?$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2];
      const headingClasses: Record<number, string> = {
        1: "text-xl font-bold text-gray-900 dark:text-white mt-4 mb-2 pb-1.5 border-b border-gray-200 dark:border-gray-800",
        2: "text-lg font-bold text-gray-900 dark:text-white mt-3.5 mb-1.5",
        3: "text-base font-bold text-gray-900 dark:text-white mt-3 mb-1",
        4: "text-sm font-bold text-gray-900 dark:text-white mt-2.5 mb-1",
        5: "text-xs font-bold uppercase tracking-wide text-gray-800 dark:text-gray-200 mt-2 mb-1",
        6: "text-xs font-semibold uppercase tracking-wide text-gray-600 dark:text-gray-400 mt-2 mb-1",
      };
      const Tag = (`h${level}` as unknown) as React.ElementType;
      elements.push(
        <Tag key={`blk-${blockKey++}`} className={headingClasses[level]}>
          {renderInline(text, `h-${blockKey}`)}
        </Tag>
      );
      i++;
      continue;
    }

    // GFM Table
    if (
      line.includes("|") &&
      i + 1 < lines.length &&
      isTableSeparator(lines[i + 1])
    ) {
      const headers = splitTableRow(line);
      const alignments = parseTableAlignments(lines[i + 1]);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim() && lines[i].includes("|")) {
        rows.push(splitTableRow(lines[i]));
        i++;
      }

      elements.push(
        <div
          key={`blk-${blockKey++}`}
          className="my-3 overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-700/80"
        >
          <table className="min-w-full border-collapse text-xs sm:text-sm text-left">
            <thead className="bg-gray-50 dark:bg-gray-800/80 border-b border-gray-200 dark:border-gray-700">
              <tr>
                {headers.map((h, colIdx) => (
                  <th
                    key={colIdx}
                    style={{ textAlign: alignments[colIdx] || "left" }}
                    className="px-3 py-2 font-bold text-gray-900 dark:text-white whitespace-nowrap"
                  >
                    {renderInline(h, `th-${blockKey}-${colIdx}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800 bg-white dark:bg-[#111622]">
              {rows.map((row, rowIdx) => (
                <tr key={rowIdx} className="hover:bg-gray-50/70 dark:hover:bg-gray-800/30">
                  {headers.map((_, colIdx) => (
                    <td
                      key={colIdx}
                      style={{ textAlign: alignments[colIdx] || "left" }}
                      className="px-3 py-2 text-gray-700 dark:text-gray-300"
                    >
                      {renderInline(row[colIdx] ?? "", `td-${blockKey}-${rowIdx}-${colIdx}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Blockquote
    if (/^\s*>\s?/.test(line)) {
      const quoteLines: string[] = [];
      while (i < lines.length && (/^\s*>\s?/.test(lines[i]) || (lines[i].trim() !== "" && !/^\s*(#{1,6}\s|```|~~~|[-*+]\s|\d+\.\s)/.test(lines[i])))) {
        if (!/^\s*>\s?/.test(lines[i]) && lines[i - 1]?.trim() === "") break;
        quoteLines.push(lines[i].replace(/^\s*>\s?/, ""));
        i++;
      }
      elements.push(
        <blockquote
          key={`blk-${blockKey++}`}
          className="my-2.5 px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700/80 bg-gray-50/80 dark:bg-gray-800/40 text-gray-700 dark:text-gray-300 italic"
        >
          <MarkdownRenderer content={quoteLines.join("\n")} />
        </blockquote>
      );
      continue;
    }

    // Unordered or Ordered List
    const isUl = /^\s*[-*+]\s+/.test(line);
    const isOl = /^\s*\d+\.\s+/.test(line);
    if (isUl || isOl) {
      const listItems: Array<{ text: string; checked?: boolean }> = [];
      while (i < lines.length) {
        const current = lines[i];
        const ulMatch = current.match(/^\s*[-*+]\s+(.*)$/);
        const olMatch = current.match(/^\s*\d+\.\s+(.*)$/);
        if (isUl && ulMatch) {
          const itemText = ulMatch[1];
          const taskMatch = itemText.match(/^\[([ xX])\]\s+(.*)$/);
          if (taskMatch) {
            listItems.push({
              checked: taskMatch[1].toLowerCase() === "x",
              text: taskMatch[2],
            });
          } else {
            listItems.push({ text: itemText });
          }
          i++;
        } else if (isOl && olMatch) {
          listItems.push({ text: olMatch[1] });
          i++;
        } else if (/^\s{2,}\S/.test(current) && listItems.length > 0) {
          // Indented continuation line
          listItems[listItems.length - 1].text += " " + current.trim();
          i++;
        } else {
          break;
        }
      }

      if (isUl) {
        elements.push(
          <ul
            key={`blk-${blockKey++}`}
            className="my-2 pl-5 list-disc space-y-1 text-gray-700 dark:text-gray-200"
          >
            {listItems.map((item, idx) => (
              <li key={idx} className={item.checked !== undefined ? "list-none -ml-4 flex items-start gap-2" : "leading-relaxed"}>
                {item.checked !== undefined && (
                  <input
                    type="checkbox"
                    checked={item.checked}
                    readOnly
                    className="mt-1 rounded border-gray-300 dark:border-gray-600 text-indigo-600"
                    aria-label="Task list item"
                  />
                )}
                <span>{renderInline(item.text, `ul-${blockKey}-${idx}`)}</span>
              </li>
            ))}
          </ul>
        );
      } else {
        elements.push(
          <ol
            key={`blk-${blockKey++}`}
            className="my-2 pl-5 list-decimal space-y-1 text-gray-700 dark:text-gray-200"
          >
            {listItems.map((item, idx) => (
              <li key={idx} className="leading-relaxed">
                {renderInline(item.text, `ol-${blockKey}-${idx}`)}
              </li>
            ))}
          </ol>
        );
      }
      continue;
    }

    // Paragraph (collect contiguous lines until blank line or block syntax)
    const paraLines: string[] = [];
    while (i < lines.length) {
      const curr = lines[i];
      const currTrim = curr.trim();
      if (!currTrim) break;
      if (
        paraLines.length > 0 &&
        (/^\s*(```|~~~|#{1,6}\s|>\s?|[-*+]\s+|\d+\.\s+)/.test(curr) ||
          /^(\*{3,}|-{3,}|_{3,})$/.test(currTrim) ||
          (curr.includes("|") && i + 1 < lines.length && isTableSeparator(lines[i + 1])))
      ) {
        break;
      }
      paraLines.push(curr);
      i++;
    }

    elements.push(
      <p key={`blk-${blockKey++}`} className="my-1.5 leading-relaxed text-gray-700 dark:text-gray-200">
        {paraLines.map((pLine, pIdx) => (
          <React.Fragment key={pIdx}>
            {pIdx > 0 && <br />}
            {renderInline(pLine, `p-${blockKey}-${pIdx}`)}
          </React.Fragment>
        ))}
      </p>
    );
  }

  return (
    <div className={`text-sm font-normal space-y-1 break-words ${className}`}>
      {elements}
    </div>
  );
};

export default MarkdownRenderer;
