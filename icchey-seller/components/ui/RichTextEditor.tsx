"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Heading3,
  Highlighter,
  Italic,
  Link2,
  List,
  ListOrdered,
  Palette,
  Quote,
  Redo2,
  RemoveFormatting,
  Strikethrough,
  Underline,
  Undo2,
  Unlink,
} from "lucide-react";

const HIGHLIGHT_SWATCHES = [
  { label: "Gold Highlight", value: "#F5EEDB" },
  { label: "Soft Green", value: "#DCFCE7" },
  { label: "Soft Yellow", value: "#FEF3C7" },
  { label: "Soft Slate", value: "#E2E8F0" },
];

const TEXT_COLOR_SWATCHES = [
  { label: "Navy (Default)", value: "#0F172A" },
  { label: "Body Gray", value: "#4B5563" },
  { label: "Gold Accent", value: "#9A7420" },
  { label: "Sale Red", value: "#B91C1C" },
  { label: "Success Green", value: "#15803D" },
];

function isSafeLinkUrl(raw: string): boolean {
  const trimmed = raw.trim();
  return /^(https?:\/\/|mailto:|\/)/i.test(trimmed);
}

function normalizeEditorHtml(raw: string): string {
  const text = raw
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/gi, " ")
    .trim();
  if (!text) return "";
  return raw;
}

interface RichTextEditorProps {
  id?: string;
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
}

export function RichTextEditor({
  id,
  value,
  onChange,
  placeholder = "Write a clear description with highlights, bullet points, or links...",
}: RichTextEditorProps) {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const savedRangeRef = useRef<Range | null>(null);

  const [isFocused, setIsFocused] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("https://");
  const [linkError, setLinkError] = useState<string | null>(null);
  const [highlightOpen, setHighlightOpen] = useState(false);
  const [colorOpen, setColorOpen] = useState(false);
  const [isEmpty, setIsEmpty] = useState(() => !normalizeEditorHtml(value));

  // Keep DOM synchronized when value is cleared or replaced externally
  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    if (el.innerHTML !== value) {
      el.innerHTML = value;
    }
    setIsEmpty(!normalizeEditorHtml(value));
  }, [value]);

  const emitContent = () => {
    const el = editorRef.current;
    if (!el) return;
    const clean = normalizeEditorHtml(el.innerHTML);
    setIsEmpty(!clean);
    onChange(clean);
  };

  const saveSelection = () => {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    if (editorRef.current?.contains(range.commonAncestorContainer)) {
      savedRangeRef.current = range.cloneRange();
    }
  };

  const restoreSelection = () => {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    const range = savedRangeRef.current;
    if (!range) return;
    const sel = window.getSelection();
    if (!sel) return;
    sel.removeAllRanges();
    sel.addRange(range);
  };

  const runCommand = (command: string, commandValue?: string) => {
    restoreSelection();
    document.execCommand(command, false, commandValue);
    saveSelection();
    emitContent();
  };

  const toggleHeading = () => {
    restoreSelection();
    const current = document.queryCommandValue("formatBlock");
    const isH3 = typeof current === "string" && current.toLowerCase() === "h3";
    document.execCommand("formatBlock", false, isH3 ? "p" : "h3");
    saveSelection();
    emitContent();
  };

  const toggleBlockquote = () => {
    restoreSelection();
    const current = document.queryCommandValue("formatBlock");
    const isQuote =
      typeof current === "string" && current.toLowerCase() === "blockquote";
    document.execCommand("formatBlock", false, isQuote ? "p" : "blockquote");
    saveSelection();
    emitContent();
  };

  const handleOpenLink = () => {
    saveSelection();
    setHighlightOpen(false);
    setColorOpen(false);
    setLinkError(null);
    setLinkUrl("https://");
    setLinkOpen((prev) => !prev);
  };

  const handleApplyLink = () => {
    const trimmed = linkUrl.trim();
    if (!trimmed) {
      setLinkError("Enter a link URL.");
      return;
    }
    const candidate = /^(https?:\/\/|mailto:|\/)/i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;
    if (!isSafeLinkUrl(candidate)) {
      setLinkError("Only http, https, mailto, or relative links are allowed.");
      return;
    }

    restoreSelection();
    const sel = window.getSelection();
    if (sel && sel.isCollapsed) {
      const escaped = candidate
        .replace(/&/g, "&amp;")
        .replace(/"/g, "&quot;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
      document.execCommand(
        "insertHTML",
        false,
        `<a href="${escaped}" target="_blank" rel="noopener noreferrer">${escaped}</a>`
      );
    } else {
      document.execCommand("createLink", false, candidate);
      const anchor = sel?.anchorNode?.parentElement?.closest("a");
      if (anchor) {
        anchor.setAttribute("target", "_blank");
        anchor.setAttribute("rel", "noopener noreferrer");
      }
    }

    setLinkOpen(false);
    setLinkError(null);
    saveSelection();
    emitContent();
  };

  const toolbarBtnClass =
    "flex h-8 w-8 cursor-pointer items-center justify-center border border-transparent text-on-surface-muted transition-colors hover:border-border hover:bg-surface hover:text-primary";

  const plainTextLength = value
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/gi, " ")
    .trim().length;

  return (
    <div
      className={`flex flex-col border bg-surface transition-colors ${
        isFocused ? "border-primary" : "border-border-strong"
      }`}
    >
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-0.5 border-b border-border bg-surface-subtle/60 px-2 py-1.5">
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => runCommand("bold")}
          title="Bold"
          aria-label="Bold"
          className={toolbarBtnClass}
        >
          <Bold className="h-3.5 w-3.5" strokeWidth={2} />
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => runCommand("italic")}
          title="Italic"
          aria-label="Italic"
          className={toolbarBtnClass}
        >
          <Italic className="h-3.5 w-3.5" strokeWidth={2} />
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => runCommand("underline")}
          title="Underline"
          aria-label="Underline"
          className={toolbarBtnClass}
        >
          <Underline className="h-3.5 w-3.5" strokeWidth={2} />
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => runCommand("strikeThrough")}
          title="Strikethrough"
          aria-label="Strikethrough"
          className={toolbarBtnClass}
        >
          <Strikethrough className="h-3.5 w-3.5" strokeWidth={2} />
        </button>

        <span className="mx-1 h-4 w-px bg-border" aria-hidden="true" />

        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={toggleHeading}
          title="Heading"
          aria-label="Toggle heading"
          className={toolbarBtnClass}
        >
          <Heading3 className="h-3.5 w-3.5" strokeWidth={2} />
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => runCommand("insertUnorderedList")}
          title="Bullet list"
          aria-label="Bullet list"
          className={toolbarBtnClass}
        >
          <List className="h-3.5 w-3.5" strokeWidth={2} />
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => runCommand("insertOrderedList")}
          title="Numbered list"
          aria-label="Numbered list"
          className={toolbarBtnClass}
        >
          <ListOrdered className="h-3.5 w-3.5" strokeWidth={2} />
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={toggleBlockquote}
          title="Quote"
          aria-label="Toggle quote"
          className={toolbarBtnClass}
        >
          <Quote className="h-3.5 w-3.5" strokeWidth={2} />
        </button>

        <span className="mx-1 h-4 w-px bg-border" aria-hidden="true" />

        {/* Text Highlight Picker */}
        <div className="relative">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              saveSelection();
              setColorOpen(false);
              setLinkOpen(false);
              setHighlightOpen((prev) => !prev);
            }}
            title="Highlight text"
            aria-label="Highlight text"
            className={`${toolbarBtnClass} ${
              highlightOpen ? "border-border bg-surface text-primary" : ""
            }`}
          >
            <Highlighter className="h-3.5 w-3.5" strokeWidth={2} />
          </button>

          {highlightOpen && (
            <div className="absolute left-0 top-9 z-20 flex flex-col gap-2 border border-border bg-surface p-2.5 shadow-card-hover">
              <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                Highlight
              </span>
              <div className="flex items-center gap-1.5">
                {HIGHLIGHT_SWATCHES.map((swatch) => (
                  <button
                    key={swatch.value}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      runCommand("hiliteColor", swatch.value);
                      setHighlightOpen(false);
                    }}
                    title={swatch.label}
                    aria-label={swatch.label}
                    style={{ backgroundColor: swatch.value }}
                    className="h-6 w-6 cursor-pointer border border-border-strong hover:border-primary"
                  />
                ))}
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    runCommand("hiliteColor", "transparent");
                    setHighlightOpen(false);
                  }}
                  title="Clear highlight"
                  className="h-6 cursor-pointer border border-border px-1.5 text-[10px] font-semibold text-on-surface-muted hover:border-primary hover:text-primary"
                >
                  Off
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Text Color Picker */}
        <div className="relative">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              saveSelection();
              setHighlightOpen(false);
              setLinkOpen(false);
              setColorOpen((prev) => !prev);
            }}
            title="Text color"
            aria-label="Text color"
            className={`${toolbarBtnClass} ${
              colorOpen ? "border-border bg-surface text-primary" : ""
            }`}
          >
            <Palette className="h-3.5 w-3.5" strokeWidth={2} />
          </button>

          {colorOpen && (
            <div className="absolute left-0 top-9 z-20 flex flex-col gap-2 border border-border bg-surface p-2.5 shadow-card-hover">
              <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-on-surface-muted">
                Text Color
              </span>
              <div className="flex items-center gap-1.5">
                {TEXT_COLOR_SWATCHES.map((swatch) => (
                  <button
                    key={swatch.value}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      runCommand("foreColor", swatch.value);
                      setColorOpen(false);
                    }}
                    title={swatch.label}
                    aria-label={swatch.label}
                    style={{ backgroundColor: swatch.value }}
                    className="h-6 w-6 cursor-pointer border border-border-strong hover:border-primary"
                  />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Link Insert / Remove */}
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={handleOpenLink}
          title="Insert link"
          aria-label="Insert link"
          className={`${toolbarBtnClass} ${
            linkOpen ? "border-border bg-surface text-primary" : ""
          }`}
        >
          <Link2 className="h-3.5 w-3.5" strokeWidth={2} />
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => runCommand("unlink")}
          title="Remove link"
          aria-label="Remove link"
          className={toolbarBtnClass}
        >
          <Unlink className="h-3.5 w-3.5" strokeWidth={2} />
        </button>

        <span className="mx-1 h-4 w-px bg-border" aria-hidden="true" />

        {/* Alignment */}
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => runCommand("justifyLeft")}
          title="Align left"
          aria-label="Align left"
          className={toolbarBtnClass}
        >
          <AlignLeft className="h-3.5 w-3.5" strokeWidth={2} />
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => runCommand("justifyCenter")}
          title="Align center"
          aria-label="Align center"
          className={toolbarBtnClass}
        >
          <AlignCenter className="h-3.5 w-3.5" strokeWidth={2} />
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => runCommand("justifyRight")}
          title="Align right"
          aria-label="Align right"
          className={toolbarBtnClass}
        >
          <AlignRight className="h-3.5 w-3.5" strokeWidth={2} />
        </button>

        <span className="mx-1 h-4 w-px bg-border" aria-hidden="true" />

        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => runCommand("removeFormat")}
          title="Clear formatting"
          aria-label="Clear formatting"
          className={toolbarBtnClass}
        >
          <RemoveFormatting className="h-3.5 w-3.5" strokeWidth={2} />
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => runCommand("undo")}
          title="Undo"
          aria-label="Undo"
          className={toolbarBtnClass}
        >
          <Undo2 className="h-3.5 w-3.5" strokeWidth={2} />
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => runCommand("redo")}
          title="Redo"
          aria-label="Redo"
          className={toolbarBtnClass}
        >
          <Redo2 className="h-3.5 w-3.5" strokeWidth={2} />
        </button>
      </div>

      {/* Inline Link Bar */}
      {linkOpen && (
        <div className="flex flex-col gap-1.5 border-b border-border bg-surface-subtle/35 px-3 py-2.5 sm:flex-row sm:items-center">
          <input
            type="url"
            value={linkUrl}
            onChange={(e) => {
              setLinkUrl(e.target.value);
              if (linkError) setLinkError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleApplyLink();
              } else if (e.key === "Escape") {
                setLinkOpen(false);
              }
            }}
            placeholder="https://example.com"
            className="h-9 flex-1 border border-border-strong bg-surface px-3 text-[13px] focus:border-primary focus:outline-none"
          />
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleApplyLink}
              className="h-9 cursor-pointer bg-primary px-3.5 text-[12px] font-semibold text-on-primary hover:bg-primary-hover"
            >
              Add Link
            </button>
            <button
              type="button"
              onClick={() => setLinkOpen(false)}
              className="h-9 cursor-pointer border border-border-strong bg-surface px-3 text-[12px] font-medium text-on-surface-muted hover:border-primary hover:text-primary"
            >
              Cancel
            </button>
          </div>
          {linkError && (
            <p className="text-[12px] font-medium text-error-text">{linkError}</p>
          )}
        </div>
      )}

      {/* Editable Content Area */}
      <div className="relative">
        {isEmpty && (
          <p
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-3 text-[14px] text-on-surface-muted"
          >
            {placeholder}
          </p>
        )}
        <div
          id={id}
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          onFocus={() => setIsFocused(true)}
          onBlur={() => {
            setIsFocused(false);
            saveSelection();
            emitContent();
          }}
          onMouseUp={saveSelection}
          onKeyUp={saveSelection}
          onInput={emitContent}
          className="min-h-[190px] w-full px-3.5 py-3 text-[14px] leading-6 text-on-surface focus:outline-none [&_a]:font-medium [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-2 [&_blockquote]:my-2 [&_blockquote]:border-l-2 [&_blockquote]:border-accent [&_blockquote]:pl-3 [&_blockquote]:italic [&_blockquote]:text-on-surface-muted [&_h3]:my-2 [&_h3]:text-[16px] [&_h3]:font-semibold [&_h3]:text-primary [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:my-1 [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-5"
        />
      </div>

      {/* Footer Info */}
      <div className="flex items-center justify-between border-t border-border bg-surface-subtle/30 px-3 py-1.5 text-[11px] text-on-surface-muted">
        <span>Supports bold, lists, highlights, colors, headings &amp; links</span>
        <span className="tabular-nums">{plainTextLength} chars</span>
      </div>
    </div>
  );
}
