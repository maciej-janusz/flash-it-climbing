"use client";

import React, { useEffect, useRef } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import { Bold, Italic, Strikethrough, List, ListOrdered, Quote, Undo, Redo, AtSign, Hash } from 'lucide-react';
import { useTranslations, useLocale } from "next-intl";
import { useDebouncedCallback } from "@/hooks/useDebouncedCallback";
import Mention, { type MentionOptions } from '@tiptap/extension-mention';
import getSuggestion from './text/mentionSuggestion';
import getHashtagSuggestion from './text/hashtagSuggestion';
import { HoldTagExtension, type SectionsListener } from './text/HoldTagExtension';
import type {
  HoldMentionItem,
  HoldMentionSelection,
  TagMentionItem,
} from './text/suggestion';
import { useAllSections } from '../editor/AllSectionsContext';
import { TagOut } from '@/types/api';
import { metadataApi } from "@/lib/api/metadataApi";

const HoldMention = Mention.extend<MentionOptions<HoldMentionItem, HoldMentionSelection>>();

const Hashtag = Mention.extend<MentionOptions<TagMentionItem, TagMentionItem>>({
  name: 'hashtag',
});

interface TextCellProps {
  namespace?: string;
  initialContent?: string;
  onChange?: (content: string) => void;
  isFocused: boolean;
  onStatusChange?: (status: {title: string, hint: string} | null) => void;
}

export function TextCell({ namespace = "BetaDocs", initialContent = "", onChange, isFocused, onStatusChange }: TextCellProps) {
  const t = useTranslations(namespace);
  const locale = useLocale();
  // Read from context, not a prop: SortableSection is memoized against its own props and
  // deliberately ignores `children`, so a prop carrying the live sections list would never
  // reach this component when this cell's own props (isFocused, index, ...) haven't
  // changed — exactly the case where some *other* section reorders and this cell's mention
  // needs to relabel. Context bypasses that memo bailout.
  const allSections = useAllSections();
  
  const debouncedOnChange = useDebouncedCallback((html: string) => {
    onChange?.(html);
  }, 400);

  const allSectionsRef = useRef(allSections);
  const listenersRef = useRef<Set<SectionsListener>>(new Set());
  const tagsRef = useRef<TagOut[]>([]);

  useEffect(() => {
    metadataApi.getTags(locale).then((data) => {
      tagsRef.current = data;
    });
  }, [locale]);

  useEffect(() => {
    allSectionsRef.current = allSections;
    listenersRef.current.forEach(cb => cb(allSections));
  }, [allSections]);

  const lastStatusRef = useRef<{ title: string; hint: string } | null>(null);

  useEffect(() => {
    if (onStatusChange) {
      const newStatus = isFocused 
        ? { title: t('text_edit_title'), hint: t('text_edit_hint') } 
        : null;

      // Only trigger if status actually changed
      if (
        (lastStatusRef.current === null && newStatus !== null) ||
        (lastStatusRef.current !== null && newStatus === null) ||
        (lastStatusRef.current && newStatus && 
          (lastStatusRef.current.title !== newStatus.title || lastStatusRef.current.hint !== newStatus.hint))
      ) {
        lastStatusRef.current = newStatus;
        onStatusChange(newStatus);
      }
    }
  }, [isFocused, onStatusChange, t]);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        // StarterKit bundles the Link mark with autolink/linkOnPaste on by default, which
        // silently turns any typed or pasted URL into a live hyperlink — not something beta
        // text is meant to carry, so the mark is dropped entirely rather than reconfigured.
        link: false,
      }),
      Placeholder.configure({
        placeholder: t('text_placeholder'),
        emptyEditorClass: 'is-editor-empty',
      }),
      HoldTagExtension.configure({
        getAllSections: () => allSectionsRef.current || [],
        subscribeToSections: (cb: SectionsListener) => {
          listenersRef.current.add(cb);
          return () => listenersRef.current.delete(cb);
        }
      }),
      HoldMention.configure({
        HTMLAttributes: {
          class: 'mention font-bold text-flash-primary bg-flash-primary/10 px-1.5 py-0.5 rounded cursor-pointer hover:bg-flash-primary/20 transition-colors',
        },
        suggestion: getSuggestion(
          () => allSectionsRef.current || [],
          t('mention_no_holds'),
          t('mention_hand'),
          t('mention_foot'),
          t('mention_line'),
          t('mention_no_items')
        ),
      }),
      Hashtag.configure({
        HTMLAttributes: {
          class: 'hashtag font-bold text-flash-primary bg-flash-primary/10 px-1.5 py-0.5 rounded cursor-pointer hover:bg-flash-primary/20 transition-colors',
        },
        suggestion: getHashtagSuggestion(() => tagsRef.current),
      }),
    ],
    content: initialContent,
    onUpdate: ({ editor }) => {
      debouncedOnChange(editor.getHTML());
    },
    editorProps: {
      attributes: {
        class: 'prose prose-invert prose-sm max-w-none focus:outline-none min-h-[40px] text-flash-text/90 cursor-text',
      },
    },
  });

  if (!editor) return null;

  return (
    <div className={`w-full flex flex-col relative group/editor transition-all duration-300 ${isFocused ? 'pb-8 md:pb-4' : 'pb-0'}`}>
      {/* Formatting Toolbar - Only visible when cell is focused */}
      {isFocused && (
        <div className="flex flex-wrap items-center gap-1 p-1.5 bg-flash-bg border border-flash-border rounded-lg shadow-flash-card animate-fade-in mb-4 w-fit transition-all">
          <ToolbarButton
            onClick={() => editor.chain().focus().insertContent('@').run()}
            icon={<AtSign className="w-4 h-4" />}
            title={t('insert_mention')}
          />
          <ToolbarButton
            onClick={() => editor.chain().focus().insertContent('#').run()}
            icon={<Hash className="w-4 h-4" />}
            title={t('insert_hashtag')}
          />
          <div className="w-px h-5 bg-flash-border mx-1"></div>
          <ToolbarButton 
            onClick={() => editor.chain().focus().toggleBold().run()} 
            isActive={editor.isActive('bold')} 
            icon={<Bold className="w-4 h-4" />} 
            title={t('format_bold')}
          />
          <ToolbarButton 
            onClick={() => editor.chain().focus().toggleItalic().run()} 
            isActive={editor.isActive('italic')} 
            icon={<Italic className="w-4 h-4" />} 
            title={t('format_italic')}
          />
          <ToolbarButton 
            onClick={() => editor.chain().focus().toggleStrike().run()} 
            isActive={editor.isActive('strike')} 
            icon={<Strikethrough className="w-4 h-4" />} 
            title={t('format_strike')}
          />
          <div className="w-px h-5 bg-flash-border mx-1"></div>
          <ToolbarButton 
            onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} 
            isActive={editor.isActive('heading', { level: 2 })} 
            label="H1" 
            title={t('format_h1')}
          />
          <ToolbarButton 
            onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()} 
            isActive={editor.isActive('heading', { level: 3 })} 
            label="H2" 
            title={t('format_h2')}
          />
          <div className="w-px h-5 bg-flash-border mx-1"></div>
          <ToolbarButton 
            onClick={() => editor.chain().focus().toggleBulletList().run()} 
            isActive={editor.isActive('bulletList')} 
            icon={<List className="w-4 h-4" />} 
            title={t('format_bullet')}
          />
          <ToolbarButton 
            onClick={() => editor.chain().focus().toggleOrderedList().run()} 
            isActive={editor.isActive('orderedList')} 
            icon={<ListOrdered className="w-4 h-4" />} 
            title={t('format_ordered')}
          />
          <ToolbarButton
            onClick={() => editor.chain().focus().toggleBlockquote().run()}
            isActive={editor.isActive('blockquote')}
            icon={<Quote className="w-4 h-4" />}
            title={t('format_quote')}
          />
          <div className="w-px h-5 bg-flash-border mx-1"></div>
          <ToolbarButton
            onClick={() => editor.chain().focus().undo().run()}
            disabled={!editor.can().undo()}
            icon={<Undo className="w-4 h-4" />} 
            title={t('format_undo')}
          />
          <ToolbarButton 
            onClick={() => editor.chain().focus().redo().run()} 
            disabled={!editor.can().redo()}
            icon={<Redo className="w-4 h-4" />} 
            title={t('format_redo')}
          />
        </div>
      )}

      {/* Editor Content */}
      <div className="w-full" onClick={() => editor.commands.focus()}>
        <EditorContent editor={editor} className="w-full" />
      </div>

      {/* TipTap Styles */}
      <style jsx global>{`
        .is-editor-empty:first-child::before {
          color: var(--flash-text-disabled, #525252);
          content: attr(data-placeholder);
          float: left;
          height: 0;
          pointer-events: none;
        }
        
        .ProseMirror {
          outline: none;
          min-height: 24px;
        }
        .ProseMirror p { margin-top: 0.25rem; margin-bottom: 0.25rem; }
        .ProseMirror h2 { font-size: 1.5rem; font-weight: 600; margin-top: 1rem; margin-bottom: 0.5rem; color: white; }
        .ProseMirror h3 { font-size: 1.25rem; font-weight: 500; margin-top: 1rem; margin-bottom: 0.5rem; color: white; }
        .ProseMirror ul { list-style-type: disc; padding-left: 1.5rem; margin-bottom: 0.5rem; }
        .ProseMirror ol { list-style-type: decimal; padding-left: 1.5rem; margin-bottom: 0.5rem; }
        .ProseMirror blockquote { border-left: 3px solid var(--flash-primary, #F25C05); padding-left: 1rem; font-style: italic; color: #A3A3A3; }
      `}</style>
    </div>
  );
}

function ToolbarButton({ 
  onClick, 
  isActive = false, 
  disabled = false,
  icon, 
  label,
  title
}: { 
  onClick: () => void, 
  isActive?: boolean, 
  disabled?: boolean,
  icon?: React.ReactNode, 
  label?: string,
  title?: string
}) {
  return (
    <button
      onClick={(e) => { e.preventDefault(); onClick(); }}
      disabled={disabled}
      title={title}
      className={`p-1.5 rounded-md text-sm font-medium transition-colors flex items-center justify-center min-w-[28px] h-[28px] ${
        disabled 
          ? 'opacity-40 cursor-not-allowed text-flash-text-muted' 
          : isActive 
            ? 'bg-flash-primary/20 text-flash-primary' 
            : 'text-flash-text-muted hover:text-white hover:bg-flash-border/60'
      }`}
    >
      {icon}
      {label && <span>{label}</span>}
    </button>
  );
}
