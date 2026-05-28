import React, { useState, useMemo } from "react";
import PropTypes from "prop-types";
import { Loader2 } from "lucide-react";
import { URL } from "../../../../utils/constants";
import { postService } from "../../../../Services";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { oneDark } from "react-syntax-highlighter/dist/esm/styles/prism";

// Helper: detect whether a URL is already a presigned S3 URL
const isPresignedS3Url = (url) => {
  try {
    const u = new globalThis.URL(url);
    return (
      u.searchParams.has("AWSAccessKeyId") ||
      u.searchParams.has("X-Amz-Credential") ||
      u.searchParams.has("X-Amz-Signature") ||
      u.searchParams.has("Signature")
    );
  } catch {
    return (
      url.includes("AWSAccessKeyId=") ||
      url.includes("X-Amz-Credential=") ||
      url.includes("X-Amz-Signature=") ||
      url.includes("Signature=")
    );
  }
};

// Helper to extract S3 key from URL
const extractS3Key = (s3Url) => {
  try {
    const urlWithoutParams = s3Url.split("?")[0];
    try {
      const urlObj = new globalThis.URL(s3Url);
      const pathname = urlObj.pathname;
      if (urlObj.hostname.includes(".s3.")) return decodeURIComponent(pathname.slice(1));
      if (urlObj.hostname.startsWith("s3.")) {
        const parts = pathname.slice(1).split("/");
        parts.shift();
        return decodeURIComponent(parts.join("/"));
      }
      return decodeURIComponent(pathname.slice(1));
    } catch {
      const match = s3Url.match(/\.s3\.[^/]+\/(.+?)(\?|$)/);
      if (match) return decodeURIComponent(match[1]);
      const comMatch = urlWithoutParams.match(/\.com\/(.+)$/);
      if (comMatch) return decodeURIComponent(comMatch[1]);
    }
    return null;
  } catch (error) {
    console.error("Error extracting S3 key:", error);
    return null;
  }
};

// Get presigned URL for download
const getPresignedUrl = async (key) => {
  if (!key || typeof key !== "string") {
    console.warn("Invalid key provided to getPresignedUrl:", key);
    return null;
  }

  try {
    const response = await postService(`${URL}/generate-s3-presigned-urls`, {
      action: "download",
      documents: [{ key }],
    });

    const data = response.data;
    const presignedUrl = data?.data?.documents?.[0]?.url;

    if (!presignedUrl) {
      console.warn("No URL found in response:", data);
      return null;
    }

    return presignedUrl;
  } catch (error) {
    console.error("Presigned URL error:", error);
    return null;
  }
};

// S3 Download Link Component
const S3DownloadLink = ({ href, children }) => {
  const [loading, setLoading] = useState(false);

  const handleDownload = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const s3Key = extractS3Key(href);
      if (!s3Key) {
        console.error("Could not extract S3 key from URL");
        globalThis.open(href, "_blank");
        return;
      }

      const presignedUrl = await getPresignedUrl(s3Key);
      if (presignedUrl) {
        const link = document.createElement("a");
        link.href = presignedUrl;
        link.download = "";
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        document.body.appendChild(link);
        link.click();
        link.remove();
      } else {
        globalThis.open(href, "_blank");
      }
    } catch (error) {
      console.error("Download error:", error);
      globalThis.open(href, "_blank");
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={handleDownload}
      disabled={loading}
      className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-800 hover:underline disabled:opacity-50"
    >
      {loading && <Loader2 className="w-3 h-3 animate-spin" />}
      {children}
    </button>
  );
};

S3DownloadLink.propTypes = {
  href: PropTypes.string.isRequired,
  children: PropTypes.node,
};

const ScrollableCode = ({ language, code }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy:", err);
    }
  };

  return (
    <div className="my-3 border border-gray-700 rounded-lg bg-gray-900 shadow-sm relative w-full overflow-hidden">
      <div className="flex justify-between items-center px-4 py-2 bg-gray-800 border-b border-gray-700">
        <span className="text-xs font-semibold text-gray-400 uppercase tracking-wide">{language || "text"}</span>
        <button
          onClick={handleCopy}
          className="text-gray-400 hover:text-white transition-colors text-xs flex items-center gap-1 focus:outline-none"
          title="Copy code"
        >
          {copied ? (
            <>
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
              Copied!
            </>
          ) : (
            <>
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>
              Copy
            </>
          )}
        </button>
      </div>
      <div className="w-full max-w-full overflow-x-auto custom-scrollbar">
        <SyntaxHighlighter
          language={language || "text"}
          style={oneDark}
          customStyle={{
            margin: 0,
            padding: "16px",
            fontSize: "14px",
            background: "transparent",
            whiteSpace: "pre-wrap",
            wordBreak: "break-word",
            overflowWrap: "break-word"
          }}
          wrapLongLines={true}
          codeTagProps={{
            style: {
              backgroundColor: "transparent"
            }
          }}
          lineProps={{
            style: {
              whiteSpace: "pre-wrap",
              wordBreak: "break-word"
            }
          }}
        >
          {code.replaceAll(/\n\s*\n/g, "\n")}
        </SyntaxHighlighter>
      </div>
    </div>
  );
};

ScrollableCode.propTypes = {
  language: PropTypes.string,
  code: PropTypes.string.isRequired,
};

// Shorten long filenames for display: first 15 chars + ... + extension
function shortenFileName(fileName) {
  if (fileName.length <= 25) return fileName;
  const dotIdx = fileName.lastIndexOf(".");
  const ext = dotIdx > -1 ? fileName.slice(dotIdx) : "";
  const name = dotIdx > -1 ? fileName.slice(0, dotIdx) : fileName;
  return name.slice(0, 15) + "..." + ext;
}

// Remove trailing formatting artifacts from auto-linked URLs
function cleanTrailing(trailing = "") {
  let clean = trailing;
  if (clean.includes("%22")) {
    clean = clean.replaceAll("%22", "");
  }
  if (/^(?:\\"|"|\\|\\",)$/.test(clean)) {
    clean = "";
  }
  return clean;
}

function autoLinkText(input) {
  if (!input) return "";

  // Step 0: Process URLs inside backticks and convert to markdown links
  input = input.replaceAll(
    /`([^`]+)`/g,
    (fullMatch, content) => {
      if (/^https?:\/\//.test(content) && content.includes("s3")) {
        try {
          const urlPath = content.split("?")[0];
          const fileName = shortenFileName(decodeURIComponent(urlPath.split("/").pop()) || "Download");
          return `[${fileName}](${content})`;
        } catch {
          return `[Download](${content})`;
        }
      }
      return fullMatch;
    }
  );

  // Step 1: Process existing markdown links and shorten their text if it's a URL
  input = input.replaceAll(
    /\[([^\]]{1,500})\]\((https?:\/\/[^\s)]{1,2000})\)/g,
    (fullMatch, linkText, linkUrl) => {
      if (linkText.startsWith("http") && linkText.includes("s3")) {
        try {
          const urlPath = linkText.split("?")[0];
          const fileName = shortenFileName(decodeURIComponent(urlPath.split("/").pop()) || "Download");
          return `[${fileName}](${linkUrl})`;
        } catch {
          return `[Download](${linkUrl})`;
        }
      }
      return fullMatch;
    }
  );

  // Step 1.5: Handle standalone URLs in square brackets [https://...]
  input = input.replaceAll(
    /\[(https?:\/\/[^\s\]]+)\]((?:[.,;:!?"'\\]|%22)+)?/g,
    (fullMatch, url, trailingNoise) => {
      if (url.includes("s3")) {
        try {
          const urlPath = url.split("?")[0];
          const fileName = shortenFileName(decodeURIComponent(urlPath.split("/").pop()) || "Download");
          const trailing = cleanTrailing(trailingNoise);
          return `[${fileName}](${url})${trailing}`;
        } catch {
          return `[Download](${url})`;
        }
      }
      return fullMatch;
    }
  );

  // Step 2: Find positions to exclude from auto-linking
  const backtickRegex = /`([^`]{1,10000})`/g;
  const markdownLinkRegex = /\[([^\]]{1,500})\]\((https?:\/\/[^\s)]{1,2000})\)/g;
  const squareBracketRegex = /\[([^\]]{1,500})\]/g;

  const excludedPositions = [];
  let match;

  while ((match = markdownLinkRegex.exec(input)) !== null) {
    excludedPositions.push({ start: match.index, end: match.index + match[0].length });
  }

  while ((match = backtickRegex.exec(input)) !== null) {
    excludedPositions.push({ start: match.index + 1, end: match.index + 1 + match[1].length });
  }

  while ((match = squareBracketRegex.exec(input)) !== null) {
    const nextChar = input[match.index + match[0].length];
    if (nextChar !== "(") {
      excludedPositions.push({ start: match.index + 1, end: match.index + 1 + match[1].length });
    }
  }

  // Step 3: Auto-link standalone URLs (not in excluded positions)
  input = input.replaceAll(
    /(https?:\/\/[^\s<>"'`)\]}\\]+(?:\?[^\s<>"'`)\]}\\]*)?)([ .,;:!?"'\\]+)?/g,
    (fullMatch, url, trailingNoise, offset) => {
      if (!url) return fullMatch;

      const isExcluded = excludedPositions.some(
        pos => offset >= pos.start && offset < pos.end
      );

      if (isExcluded) return fullMatch;

      const trailing = cleanTrailing(trailingNoise);

      if (url.includes("s3")) {
        try {
          const urlPath = url.split("?")[0];
          const fileName = shortenFileName(decodeURIComponent(urlPath.split("/").pop()) || "Download");
          return `\n[${fileName}](${url})${trailing}`;
        } catch {
          return `[Download](${url})${trailing}`;
        }
      }
      return `[${url}](${url})${trailing}`;
    }
  );

  // Auto-link loose email addresses not already in links
  const emailRegex = /([\w.-]{1,64}@[\w.-]{1,255}\.[\w.-]{1,63})/gi;
  input = input.replaceAll(emailRegex, (m, _p1, offset, str) => {
    const preceding = str.slice(Math.max(0, offset - 2), offset);
    if (/[[(]/.test(preceding)) return m;
    return `[${m}](mailto:${m})`;
  });

  return input;
}

// ─── PARSER UTILITIES ────────────────────────────────────────────────────────

// Build a single inline React node for a matched pattern
function buildInlineNode(type, match, styles, nodeKey, inLink) {
  switch (type) {
    case "img": {
      const [, alt, src, title] = match;
      return (
        <img
          key={nodeKey}
          src={src}
          alt={alt}
          title={title}
          style={styles.img}
          className="md-img max-w-full h-auto rounded-md shadow-sm border border-gray-200 dark:border-gray-700"
        />
      );
    }
    case "a": {
      const [, linkText, href, title] = match;
      const isS3Link = href && (
        href.includes(".s3.") ||
        href.includes("s3.amazonaws.com") ||
        href.includes("s3-") ||
        /s3[.-]/.test(href)
      );
      if (isS3Link) {
        return (
          <S3DownloadLink key={nodeKey} href={href}>
            {parseInline(linkText, styles, nodeKey, true)}
          </S3DownloadLink>
        );
      }
      return (
        <a
          key={nodeKey}
          href={href}
          title={title}
          target="_blank"
          rel="noopener noreferrer"
          style={styles.a}
          className="md-a text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 font-normal transition-colors no-underline hover:no-underline"
        >
          {parseInline(linkText, styles, nodeKey, true)}
        </a>
      );
    }
    case "bolditalic": {
      const content = match[1] || match[2];
      return (
        <strong key={nodeKey} style={{ ...styles.strong, ...styles.em }} className={`md-bolditalic ${inLink ? "font-normal" : "font-bold"}`}>
          <em className="not-italic font-normal">{parseInline(content, styles, nodeKey, inLink)}</em>
        </strong>
      );
    }
    case "strong": {
      const content = match[1] || match[2];
      return (
        <strong key={nodeKey} style={styles.strong} className={inLink ? "font-normal" : "font-bold"}>
          {parseInline(content, styles, nodeKey, inLink)}
        </strong>
      );
    }
    case "em": {
      const content = match[1] || match[2];
      return (
        <em key={nodeKey} style={styles.em} className="not-italic font-normal">
          {parseInline(content, styles, nodeKey, inLink)}
        </em>
      );
    }
    case "code":
      return (
        <code key={nodeKey} style={styles.inlineCode} className="bg-gray-100 dark:bg-gray-800 text-pink-600 dark:text-pink-400 px-1.5 py-0.5 rounded-md text-sm font-mono break-words border border-gray-200 dark:border-gray-700 shadow-sm">
          {match[1]}
        </code>
      );
    case "del":
      return (
        <del key={nodeKey} style={styles.del} className="md-del line-through text-gray-500 dark:text-gray-400">
          {parseInline(match[1], styles, nodeKey, inLink)}
        </del>
      );
    case "mark":
      return (
        <mark key={nodeKey} style={styles.mark} className="md-mark bg-yellow-100 dark:bg-yellow-900/50 text-gray-900 dark:text-yellow-100 px-1 rounded-sm">
          {parseInline(match[1], styles, nodeKey, inLink)}
        </mark>
      );
    case "sup":
      return (
        <sup key={nodeKey} style={styles.sup} className="md-sup text-xs text-gray-600 dark:text-gray-400">
          {match[1]}
        </sup>
      );
    case "sub":
      return (
        <sub key={nodeKey} style={styles.sub} className="md-sub text-xs text-gray-600 dark:text-gray-400">
          {match[1]}
        </sub>
      );
    default:
      return match[0];
  }
}

// Parse inline markdown: bold, italic, code, strikethrough, links, images
function parseInline(text, styles = {}, key = 0, inLink = false) {
  if (!text) return null;

  const patterns = [
    { re: /!\[([^\]]{0,500})\]\(([^)"]{1,2000})(?:\s+"([^"]{0,500})")?\)/, type: "img" },
    { re: /\[([^\]]{1,500})\]\(([^)"]{1,2000})(?:\s+"([^"]{0,500})")?\)/, type: "a" },
    { re: /\*\*\*(.+?)\*\*\*|___(.+?)___/, type: "bolditalic" },
    { re: /\*\*(.+?)\*\*|__(.+?)__/, type: "strong" },
    { re: /\*(.+?)\*|_(.+?)_/, type: "em" },
    { re: /`([^`]{1,10000})`/, type: "code" },
    { re: /~~(.+?)~~/, type: "del" },
    { re: /==(.+?)==/, type: "mark" },
    { re: /\^(.+?)\^/, type: "sup" },
    { re: /~(.+?)~/, type: "sub" },
  ];

  const nodes = [];
  let remaining = text;
  let nodeKey = key * 1000;

  while (remaining.length > 0) {
    let earliest = null;
    let earliestIndex = Infinity;
    let matchedPattern = null;

    for (const pattern of patterns) {
      const m = pattern.re.exec(remaining);
      if (m && m.index < earliestIndex) {
        earliest = m;
        earliestIndex = m.index;
        matchedPattern = pattern;
      }
    }

    if (!earliest) {
      nodes.push(remaining);
      break;
    }

    if (earliestIndex > 0) {
      nodes.push(remaining.slice(0, earliestIndex));
    }

    const { type } = matchedPattern;
    nodeKey++;
    nodes.push(buildInlineNode(type, earliest, styles, nodeKey, inLink));
    remaining = remaining.slice(earliestIndex + earliest[0].length);
  }

  return nodes.length === 1 && typeof nodes[0] === "string" ? nodes[0] : nodes;
}


const decodeCodeBlock = (code) => {
  if (!code || typeof code !== "string") return code;

  let prev;
  let current = code;

  try {
    for (let i = 0; i < 3; i++) {
      prev = current;
      const escapedQuote = String.raw`\"`;
      current = JSON.parse(`"${current.replaceAll('"', escapedQuote)}"`);
      if (current === prev) break;
    }
    return current;
  } catch {
    return code
      .replaceAll(String.raw`\\n`, "\n")
      .replaceAll(String.raw`\n`, "\n")
      .replaceAll(String.raw`\\"`, '"')
      .replaceAll(String.raw`\"`, '"')
      .replaceAll(String.raw`\\`, "\\");
  }
};

// ─── BLOCK TOKENIZER HELPERS ─────────────────────────────────────────────────

function tokenizeFencedBlock(lines, i) {
  const opener = lines[i];
  const endPattern = opener.startsWith("~~~") ? /^~~~$/ : /^```$/;
  const lang = opener.slice(3).trim();
  const codeLines = [];
  i++;
  while (i < lines.length && !endPattern.test(lines[i])) {
    codeLines.push(lines[i]);
    i++;
  }
  return { token: { type: "codeblock", lang, content: decodeCodeBlock(codeLines.join("\n")) }, newI: i + 1 };
}

function tokenizeBlockquote(lines, i) {
  const quoteLines = [];
  while (i < lines.length && /^>\s?/.test(lines[i])) {
    quoteLines.push(lines[i].replace(/^>\s?/, ""));
    i++;
  }
  return { token: { type: "blockquote", content: quoteLines.join("\n") }, newI: i };
}

function tokenizeTable(lines, i) {
  const line = lines[i];
  const headers = line
    .split("|")
    .filter((_, idx, arr) => idx > 0 && idx < arr.length - 1 || (!line.startsWith("|") && !line.endsWith("|")))
    .map((h) => h.trim());

  const alignLine = lines[i + 1];
  const aligns = alignLine
    .split("|")
    .filter((c) => c.trim())
    .map((c) => {
      if (/^:-+:$/.test(c.trim())) return "center";
      if (/^-+:$/.test(c.trim())) return "right";
      return "left";
    });

  const rows = [];
  i += 2;
  while (i < lines.length && lines[i].includes("|")) {
    const cells = lines[i]
      .split("|")
      .filter((_, idx, arr) => idx > 0 && idx < arr.length - 1 || (!lines[i].startsWith("|") && !lines[i].endsWith("|")))
      .map((c) => c.trim());
    rows.push(cells);
    i++;
  }
  return { token: { type: "table", headers, aligns, rows }, newI: i };
}

function findNextNonEmpty(lines, i) {
  let j = i + 1;
  while (j < lines.length && lines[j].trim() === "") { j++; }
  return j;
}

function isListLine(line) {
  return /^(\s*)([-*+]|\d+\.)\s/.test(line) || /^\s+/.test(line);
}

function tokenizeList(lines, i) {
  const listLines = [];
  while (i < lines.length) {
    if (isListLine(lines[i])) {
      listLines.push(lines[i]);
      i++;
    } else if (lines[i].trim() === "") {
      const nextNonEmpty = findNextNonEmpty(lines, i);
      if (nextNonEmpty < lines.length && isListLine(lines[nextNonEmpty])) {
        while (i < nextNonEmpty) { listLines.push(lines[i]); i++; }
      } else {
        break;
      }
    } else {
      break;
    }
  }
  return { token: { type: "list", lines: listLines }, newI: i };
}

function tokenizeTaskList(lines, i) {
  const taskLines = [];
  while (i < lines.length && /^\s*[-*+]\s+\[[ xX]\]/.test(lines[i])) {
    taskLines.push(lines[i]);
    i++;
  }
  return { token: { type: "tasklist", lines: taskLines }, newI: i };
}

function tokenizeParagraph(lines, i) {
  const paraLines = [];
  while (
    i < lines.length &&
    lines[i].trim() !== "" &&
    !/^#{1,6}\s/.test(lines[i]) &&
    !lines[i].startsWith("```") &&
    !lines[i].startsWith("~~~") &&
    !/^>\s?/.test(lines[i]) &&
    !/^[-*_]{3,}\s*$/.test(lines[i]) &&
    !/^(\s*)([-*+]|\d+\.)\s/.test(lines[i]) &&
    !lines[i].includes("|")
  ) {
    paraLines.push(lines[i]);
    i++;
  }
  return paraLines.length > 0
    ? { token: { type: "paragraph", content: paraLines.join("\n") }, newI: i }
    : { token: null, newI: i + 1 };
}

// ─── BLOCK TOKENIZER ─────────────────────────────────────────────────────────

function detectHeadingToken(lines, i) {
  const line = lines[i];
  const hMatch = line.match(/^(#{1,6})\s+(.{1,2000})$/);
  if (hMatch) return { token: { type: `h${hMatch[1].length}`, content: hMatch[2] }, newI: i + 1 };
  if (line.trim() && i + 1 < lines.length) {
    if (/^=+$/.test(lines[i + 1])) return { token: { type: "h1", content: line }, newI: i + 2 };
    if (/^-+$/.test(lines[i + 1])) return { token: { type: "h2", content: line }, newI: i + 2 };
  }
  return null;
}

function isTableStart(lines, i) {
  return lines[i].includes("|") && i + 1 < lines.length && /^\|?[-:| ]+\|?$/.test(lines[i + 1]);
}

function tokenizeLineSequence(lines, i) {
  const line = lines[i];
  if (/^(\s*)([-*+]|\d+\.)\s/.test(line)) return tokenizeList(lines, i);
  if (/^\s*[-*+]\s+\[[ xX]\]/.test(line)) return tokenizeTaskList(lines, i);
  return tokenizeParagraph(lines, i);
}

function tokenize(markdown) {
  const lines = markdown.split("\n");
  const tokens = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (/^```(.*)$/.test(line) || /^~~~(.*)$/.test(line)) {
      const { token, newI } = tokenizeFencedBlock(lines, i);
      tokens.push(token); i = newI; continue;
    }

    const heading = detectHeadingToken(lines, i);
    if (heading) { tokens.push(heading.token); i = heading.newI; continue; }

    if (/^[-*_]{3,}\s*$/.test(line)) { tokens.push({ type: "hr" }); i++; continue; }

    if (/^>\s?/.test(line)) {
      const { token, newI } = tokenizeBlockquote(lines, i);
      tokens.push(token); i = newI; continue;
    }

    if (isTableStart(lines, i)) {
      const { token, newI } = tokenizeTable(lines, i);
      tokens.push(token); i = newI; continue;
    }

    if (line.trim() === "") { i++; continue; }

    const { token, newI } = tokenizeLineSequence(lines, i);
    if (token) tokens.push(token);
    i = newI;
  }

  return tokens;
}

// ─── LIST PARSER HELPER ───────────────────────────────────────────────────────

function collectSubLines(lines, i, indent) {
  const subLines = [];
  let j = i + 1;
  while (j < lines.length) {
    const nextMatch = lines[j].match(/^(\s*)([-*+]|\d+\.)\s/);
    if (nextMatch && nextMatch[1].length <= indent) break;
    if (!nextMatch && lines[j].trim() === "" && j + 1 < lines.length) {
      const nextLine = lines[j + 1];
      if (!/^(\s*)([-*+]|\d+\.)\s/.test(nextLine) && !/^\s+/.test(nextLine)) break;
    }
    subLines.push(lines[j]);
    j++;
  }
  return { subLines, j };
}

// ─── LIST PARSER (recursive, handles nesting) ────────────────────────────────

function parseListLines(lines, styles, keyPrefix = "list") {
  const items = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const match = line.match(/^(\s{0,100})([-*+]|\d+\.)\s+(.{0,10000})$/);
    if (!match) { i++; continue; }

    const indent = match[1].length;
    const ordered = /^\d+\./.test(match[2]);
    const content = match[3];
    const isTask = /^\[[ xX]\]/.test(content);
    const taskChecked = /^\[[xX]\]/.test(content);
    const taskContent = isTask ? content.slice(4) : content;

    const { subLines, j } = collectSubLines(lines, i, indent);

    let children = null;
    if (subLines.length > 0) {
      const strippedSubLines = subLines.map(l => {
        const regex = new RegExp(String.raw`^\s{0,${indent}}`);
        return l.replace(regex, "");
      });
      const subTokens = tokenize(strippedSubLines.join("\n"));
      children = renderTokens(subTokens, styles);
    }

    items.push({ indent, ordered, content: taskContent, isTask, taskChecked, children, key: `${keyPrefix}-${i}` });
    i = j;
  }

  return buildListGroups(items, styles, keyPrefix);
}

function buildListGroups(items, styles, keyPrefix) {
  const result = [];
  let k = 0;
  while (k < items.length) {
    const item = items[k];
    const isOl = item.ordered;
    const groupItems = [];
    while (k < items.length && items[k].ordered === isOl) {
      groupItems.push(items[k]);
      k++;
    }
    const ListTag = isOl ? "ol" : "ul";
    const listClassName = isOl
      ? "list-decimal ml-4 mb-3 mt-2 space-y-1.5 text-gray-800 dark:text-gray-200 marker:text-gray-500 last:mb-0"
      : "list-disc ml-4 mb-3 mt-2 space-y-1.5 text-gray-800 dark:text-gray-200 marker:text-gray-400 last:mb-0";
    result.push(
      <ListTag
        key={`${keyPrefix}-group-${k}`}
        style={isOl ? styles.ol : styles.ul}
        className={listClassName}
      >
        {groupItems.map((gi) => (
          <li key={gi.key} style={styles.li} className="pl-1 leading-relaxed">
            {gi.isTask && (
              <input
                type="checkbox"
                defaultChecked={gi.taskChecked}
                readOnly
                style={styles.checkbox}
                className="mr-2 rounded border-gray-300 dark:border-gray-600 text-blue-600 focus:ring-blue-500 dark:bg-gray-800"
              />
            )}
            {parseInline(gi.content, styles, gi.key)}
            {gi.children}
          </li>
        ))}
      </ListTag>
    );
  }
  return result;
}

// ─── MAIN RENDERER ───────────────────────────────────────────────────────────

function renderTokens(tokens, styles) {
  return tokens.map((token, idx) => {
    const tokenKey = `${token.type}-${idx}`;
    switch (token.type) {
      case "h1":
        return <h1 key={tokenKey} style={styles.h1} className="text-2xl font-bold mt-8 mb-4 text-gray-900 border-b border-gray-200 pb-2 dark:text-white dark:border-gray-700 tracking-tight">{parseInline(token.content, styles, idx)}</h1>;
      case "h2":
        return <h2 key={tokenKey} style={styles.h2} className="text-xl font-bold mt-7 mb-3 text-gray-900 dark:text-gray-100 tracking-tight">{parseInline(token.content, styles, idx)}</h2>;
      case "h3":
        return <h3 key={tokenKey} style={styles.h3} className="text-lg font-semibold mt-6 mb-3 text-gray-800 dark:text-gray-200">{parseInline(token.content, styles, idx)}</h3>;
      case "h4":
        return <h4 key={tokenKey} style={styles.h4} className="text-base font-semibold mt-5 mb-2 text-gray-800 dark:text-gray-200">{parseInline(token.content, styles, idx)}</h4>;
      case "h5":
        return <h5 key={tokenKey} style={styles.h5} className="text-sm font-semibold uppercase text-gray-700 dark:text-gray-300">{parseInline(token.content, styles, idx)}</h5>;
      case "h6":
        return <h6 key={tokenKey} style={styles.h6} className="text-sm font-medium italic text-gray-600 dark:text-gray-400">{parseInline(token.content, styles, idx)}</h6>;
      case "paragraph":
        return <p key={tokenKey} style={styles.p} className="mb-3 last:mb-0 leading-relaxed text-gray-800 dark:text-gray-200 whitespace-pre-wrap">{parseInline(token.content, styles, idx)}</p>;
      case "hr":
        return <hr key={tokenKey} style={styles.hr} className="my-8 border-gray-200 dark:border-gray-700" />;
      case "codeblock":
        return <ScrollableCode key={tokenKey} language={token.lang} code={token.content} />;
      case "blockquote":
        return (
          <blockquote key={tokenKey} style={styles.blockquote} className="border-l-4 border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-800/60 pl-4 py-3 my-5 italic text-gray-700 dark:text-gray-300 rounded-r-lg shadow-sm">
            {renderTokens(tokenize(token.content), styles)}
          </blockquote>
        );
      case "list":
        return (
          <div key={tokenKey} className="md-list-wrapper" style={styles.listWrapper}>
            {parseListLines(token.lines, styles, `list-${idx}`)}
          </div>
        );
      case "tasklist":
        return (
          <div key={tokenKey} className="md-tasklist-wrapper" style={styles.listWrapper}>
            {parseListLines(token.lines, styles, `tasklist-${idx}`)}
          </div>
        );
      case "table":
        return (
          <div key={tokenKey} className="overflow-x-auto my-3 w-full shadow-sm rounded-md border border-gray-300 dark:border-gray-700 custom-scrollbar">
            <table className="w-full text-sm text-center text-gray-700 dark:text-gray-300" style={styles.table}>
              <thead className="bg-gray-100 dark:bg-gray-800 text-gray-800 dark:text-gray-200 font-bold border-b border-gray-300 dark:border-gray-700" style={styles.thead}>
                <tr>
                  {token.headers.map((h, hi) => (
                    <th
                      key={`h-${hi}-${h}`}
                      className="px-2 py-1 border-r last:border-r-0 border-gray-300 dark:border-gray-700 max-w-fit break-words font-semibold text-center"
                      style={{ ...styles.th, textAlign: token.aligns[hi] || "center" }}
                    >
                      {parseInline(h, styles, idx * 100 + hi)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody style={styles.tbody}>
                {token.rows.map((row, ri) => (
                  <tr
                    key={`r-${row.join('\x00')}`}
                    className="bg-white dark:bg-[#1f2937] hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors border-b border-gray-300 dark:border-gray-700 last:border-0"
                  >
                    {row.map((cell, ci) => (
                      <td
                        key={`c-${ri}-${ci}`}
                        className="px-2 py-1 border-r last:border-r-0 border-gray-300 dark:border-gray-700 max-w-fit break-words font-normal"
                        style={{ ...styles.td, textAlign: token.aligns[ci] || "center" }}
                      >
                        {parseInline(cell, styles, ri * 100 + ci)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      default:
        return null;
    }
  });
}

// ─── DEFAULT STYLES ───────────────────────────────────────────────────────────

const defaultStyles = {
  wrapper: { maxWidth: "100%" },
  h1: {},
  h2: {},
  h3: {},
  h4: {},
  h5: {},
  h6: {},
  p: {},
  strong: {},
  em: {},
  del: {},
  mark: {},
  sup: {},
  sub: {},
  a: {},
  img: {},
  ul: {},
  ol: {},
  li: {},
  listWrapper: {},
  checkbox: {},
  blockquote: {},
  hr: {},
  pre: {},
  codeBlock: {},
  inlineCode: {},
  tableWrapper: {},
  table: {},
  thead: {},
  tbody: {},
  th: {},
  tr: {},
  trAlt: {},
  td: {},
};

// ─── MARKDOWN RENDERER COMPONENT ─────────────────────────────────────────────

export default function MarkdownRenderer({ text = "", styles: customStyles = {} }) {
  const mergedStyles = useMemo(() => {
    const merged = { ...defaultStyles };
    for (const key of Object.keys(customStyles)) {
      merged[key] = { ...defaultStyles[key], ...customStyles[key] };
    }
    return merged;
  }, [customStyles]);

  let rawText = text == null ? "" : String(text);

  rawText = rawText
    .replaceAll(String.raw`\n`, "\n")
    .replaceAll("\r\n", "\n")
    .replaceAll("\r", "\n");

  let parsed = null;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    parsed = null;
  }

  let finalMarkdown = rawText;
  if (parsed && typeof parsed === "object") {
    if (parsed.test_cases) {
      finalMarkdown = (parsed.explanations ? parsed.explanations.replaceAll(/\n{2,}/g, "\n") + "\n\n" : "") +
        "```python\n" + parsed.test_cases.replaceAll(/\n{2,}/g, "\n") + "\n```";
    } else {
      finalMarkdown = "```json\n" + JSON.stringify(parsed, null, 2) + "\n```";
    }
  }

  const useDemo = false;
  const demoText = "";
  if (useDemo) {
    finalMarkdown = demoText;
  }

  const processedText = useMemo(() => autoLinkText(finalMarkdown), [finalMarkdown]);
  const tokens = useMemo(() => tokenize(processedText), [processedText]);
  const rendered = useMemo(() => renderTokens(tokens, mergedStyles), [tokens, mergedStyles]);

  return (
    <div style={mergedStyles.wrapper} className="w-full min-w-0 break-words text-[14px] leading-relaxed text-gray-800 dark:text-gray-200">
      {rendered}
    </div>
  );
}

MarkdownRenderer.propTypes = {
  text: PropTypes.string,
  styles: PropTypes.object,
};
