"use client";

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Type, Image as ImageIcon, Map, Loader2 } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { DocumentCellRenderer, type DocumentCellRendererConfig, type DocumentSection } from './DocumentCellRenderer';
import { EditorHeader } from './EditorHeader';
import { SortableSection } from './SortableSection';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import type { SectionType, DescItemLike } from '../types';
import { useDebouncedCallback } from "@/hooks/useDebouncedCallback";
import { useSaveState } from '@/hooks/useSaveState';
import { useDragAndDrop } from '@/hooks/useDragAndDrop';
import { useToast } from '@/hooks/useToast';
import { useAuth } from '@/components/providers/AuthContext';
import { useRouter } from "@/i18n/routing";
import { useTranslations } from "next-intl";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const generateId = () => Math.random().toString(36).substring(2, 9);

export interface FieldSaver<Item> {
  key: string;
  matches: (partial: Partial<Item>) => boolean;
  save: (documentId: string, sectionIndex: number, partial: Partial<Item>, signal?: AbortSignal) => Promise<unknown>;
}

export interface DocumentEditorConfig<Item extends { item_type: string; ref_id?: string }> extends DocumentCellRendererConfig<Item> {
  namespace: string;
  viewHref: string;
  unauthorizedRedirect: string;
  deletedRedirect: string;
  authorId?: string;
  api: {
    updateName: (documentId: string, name: string, signal?: AbortSignal) => Promise<unknown>;
    addSection: (documentId: string, order: number, data: Item) => Promise<Item>;
    deleteSection: (documentId: string, index: number) => Promise<unknown>;
    reorderSection: (documentId: string, oldIndex: number, newIndex: number) => Promise<unknown>;
    updateText: (documentId: string, sectionIndex: number, description: string, signal?: AbortSignal) => Promise<unknown>;
    deleteDocument: (documentId: string) => Promise<unknown>;
  };
  defaultItemFor: (type: SectionType) => Item;
  /** Beyond 'description' (handled generically) — e.g. beta's 'holds' autosave. */
  extraFieldSavers?: FieldSaver<Item>[];
  /** Translation keys for the whole-document delete flow — 'BetaDocs'/'Topo' name these differently. */
  deleteDialog: {
    titleKey: string;
    messageKey: string;
    successKey: string;
    failKey: string;
  };
}

interface DocumentEditorProps<Item extends { item_type: string; ref_id?: string }> {
  documentId: string;
  initialName: string;
  initialItems: Item[];
  config: DocumentEditorConfig<Item>;
}

export function DocumentEditor<Item extends { item_type: string; ref_id?: string }>({
  documentId,
  initialName,
  initialItems,
  config,
}: DocumentEditorProps<Item>) {
  const toast = useToast();
  const { user, loading: userLoading, refreshUser, openAuthModal } = useAuth();
  const router = useRouter();
  const t = useTranslations(config.namespace);

  const [isAuthorized, setIsAuthorized] = useState(false);

  useEffect(() => {
    if (!userLoading) {
      if (!user) {
        toast.error(t('login_to_edit'));
        router.push(config.unauthorizedRedirect);
      } else if (!user.is_verified) {
        router.push('/verify-required');
      } else if (config.authorId && user.id !== config.authorId && !user.is_superuser) {
        toast.error(t('no_edit_permission'));
        router.push(config.unauthorizedRedirect);
      } else {
        setIsAuthorized(true);
      }
    }
    // config.unauthorizedRedirect/authorId are stable for the lifetime of a given document
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, userLoading, config.authorId, config.unauthorizedRedirect, router, toast, t]);

  const [documentName, setDocumentName] = useState(initialName);

  const [sections, setSections] = useState<DocumentSection<Item>[]>(
    initialItems.map(item => ({
      id: generateId(),
      type: (item.item_type === 'desc' ? 'text' : item.item_type === 'media' ? 'media' : 'scheme') as SectionType,
      data: item
    }))
  );

  const { saveState, saveField, saveStructural, saveUpload, retryNow } = useSaveState();

  // Content autosave only surfaces failures through the small header badge — toast once
  // per outage so a dead session (401) isn't silent while the user keeps typing. Latched
  // on saveState rather than edge-triggered off the previous render: under a flaky
  // connection, every autosave attempt cycles error -> saving -> error, and an edge check
  // would re-fire on each of those cycles. The latch only clears once a save actually
  // succeeds (saved/idle), so a whole outage produces exactly one toast.
  const hasNotifiedSaveErrorRef = useRef(false);
  const hasNotifiedConflictRef = useRef(false);
  useEffect(() => {
    if (saveState === 'conflict') {
      if (!hasNotifiedConflictRef.current) {
        hasNotifiedConflictRef.current = true;
        toast.error(t('content_save_conflict'));
      }
      return;
    }
    if (saveState === 'error') {
      if (!hasNotifiedSaveErrorRef.current) {
        hasNotifiedSaveErrorRef.current = true;
        refreshUser().then((currentUser) => {
          if (!currentUser) {
            toast.error(t('content_save_failed_logged_out'), () => openAuthModal('login'));
          } else {
            toast.error(t('content_save_failed'));
          }
        });
      }
    } else if (saveState === 'saved' || saveState === 'idle') {
      hasNotifiedSaveErrorRef.current = false;
    }
  }, [saveState, t, toast, refreshUser, openAuthModal]);

  const lastSavedName = useRef(initialName);

  const debouncedNameSave = useDebouncedCallback(async (name: string) => {
    try {
      await saveField('name', signal => config.api.updateName(documentId, name, signal));
      lastSavedName.current = name;
    } catch (err: unknown) {
      if (err instanceof Error && err.message.includes("NAME_ALREADY_EXISTS")) {
        toast.error(t('name_exists'));
        setDocumentName(lastSavedName.current);
      } else {
        toast.error(t('name_update_failed'));
      }
    }
  }, 1000);

  const handleNameChange = (name: string) => {
    setDocumentName(name);
    debouncedNameSave(name);
  };

  const sectionsRef = useRef(sections);
  useEffect(() => {
    sectionsRef.current = sections;
  }, [sections]);

  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [cellStatuses, setCellStatuses] = useState<Record<string, { title: string; hint: string } | null>>({});

  const handleStatusChange = useCallback((id: string, status: { title: string; hint: string } | null) => {
    setCellStatuses(prev => {
      if (prev[id]?.title === status?.title && prev[id]?.hint === status?.hint) return prev;
      return { ...prev, [id]: status };
    });
  }, []);

  const {
    draggedIndex,
    dragOverIndex,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    handlePointerCancel
  } = useDragAndDrop(
    sections,
    setSections,
    async (oldIndex, newIndex) => {
      await saveStructural(() => config.api.reorderSection(documentId, oldIndex, newIndex));
    }
  );

  const addSection = async (type: SectionType) => {
    const newData = config.defaultItemFor(type);
    try {
      const addedItem = await saveStructural(() => config.api.addSection(documentId, -1, newData));
      const newId = generateId();
      setSections(prev => [...prev, { id: newId, type, data: addedItem }]);
      setFocusedId(newId);
    } catch (err) {
      console.error("Failed to add section:", err);
      toast.error(t('section_add_failed'));
    }
  };

  const debouncedTextSave = useDebouncedCallback((id: string, description: string) => {
    const sectionIndex = sectionsRef.current.findIndex(s => s.id === id);
    if (sectionIndex !== -1) {
      saveField(`text:${sectionIndex}`, signal => config.api.updateText(documentId, sectionIndex, description, signal)).catch(console.error);
    }
  }, 1000);

  // Per-key debounce for extraFieldSavers (e.g. beta's holds) — useDebouncedCallback only
  // tracks one timer per hook instance, but different sections/savers need independent
  // timers so dragging a hold in section 2 doesn't reset the pending save for section 5.
  // `new globalThis.Map()`, not `new Map()` — the `Map` identifier in this file is the
  // lucide-react icon imported above, which shadows the built-in Map constructor.
  const extraFieldTimersRef = useRef<globalThis.Map<string, ReturnType<typeof setTimeout>>>(new globalThis.Map());
  const scheduleExtraFieldSave = useCallback((debounceKey: string, run: () => void) => {
    const timers = extraFieldTimersRef.current;
    const existing = timers.get(debounceKey);
    if (existing) clearTimeout(existing);
    timers.set(debounceKey, setTimeout(() => {
      timers.delete(debounceKey);
      run();
    }, 1000));
  }, []);

  const updateSectionData = useCallback((id: string, partialData: Partial<Item>) => {
    setSections(prev => {
      const index = prev.findIndex(s => s.id === id);
      if (index === -1) return prev;

      const newSections = [...prev];
      newSections[index] = {
        ...newSections[index],
        // Only ever called by the cell rendering this section, so the patch always
        // belongs to the section's own variant; the spread can't prove that.
        data: { ...newSections[index].data, ...partialData } as Item,
      };
      return newSections;
    });

    const descPatch = partialData as Partial<DescItemLike>;
    if ('description' in partialData && descPatch.description !== undefined) {
      debouncedTextSave(id, descPatch.description as string);
      return;
    }

    if (config.extraFieldSavers?.length) {
      const sectionIndex = sectionsRef.current.findIndex(s => s.id === id);
      if (sectionIndex === -1) return;
      for (const saver of config.extraFieldSavers) {
        if (saver.matches(partialData)) {
          const key = `${saver.key}:${sectionIndex}`;
          scheduleExtraFieldSave(key, () => {
            saveField(key, signal => saver.save(documentId, sectionIndex, partialData, signal)).catch(console.error);
          });
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedTextSave, scheduleExtraFieldSave]);

  const [pendingDeleteSectionId, setPendingDeleteSectionId] = useState<string | null>(null);

  const removeSection = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setPendingDeleteSectionId(id);
  };

  const confirmRemoveSection = async () => {
    const id = pendingDeleteSectionId;
    setPendingDeleteSectionId(null);
    if (!id) return;
    const index = sectionsRef.current.findIndex(s => s.id === id);
    if (index === -1) return;
    try {
      await saveStructural(() => config.api.deleteSection(documentId, index));
      setSections(prev => prev.filter(s => s.id !== id));
      if (focusedId === id) setFocusedId(null);
    } catch (err) {
      console.error("Failed to delete section:", err);
      toast.error(t('section_delete_failed'));
    }
  };

  // Close focus if clicked outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.isConnected) return;
      if (!target.closest('.beta-cell') && !target.closest('.add-section-buttons') && !target.closest('.doc-title') && !target.closest('.scheme-menu') && !target.closest('.tippy-box')) {
        setFocusedId(null);
      }
    };
    window.addEventListener('click', handleClickOutside);
    return () => window.removeEventListener('click', handleClickOutside);
  }, []);

  const focusedSection = sections.find(s => s.id === focusedId);
  const isSchemeFocusedWithImage = focusedSection?.type === 'scheme' && !!(focusedSection.data as unknown as { image_url?: string }).image_url;

  const [documentDeletePending, setDocumentDeletePending] = useState(false);

  const confirmDeleteDocument = async () => {
    setDocumentDeletePending(false);
    try {
      await config.api.deleteDocument(documentId);
      toast.success(t(config.deleteDialog.successKey));
      router.push(config.deletedRedirect);
    } catch {
      toast.error(t(config.deleteDialog.failKey));
    }
  };

  if (!isAuthorized) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center pt-8 bg-flash-bg text-white">
        <Loader2 className="w-10 h-10 animate-spin text-flash-primary" />
      </div>
    );
  }

  return (
    <div className={cn(
      "max-w-4xl mx-auto md:p-12 bg-flash-bg min-h-screen text-flash-text font-sans transition-all duration-300",
      isSchemeFocusedWithImage ? "pt-20 pb-28" : "pt-4 pb-12"
    )}>
      <EditorHeader
        namespace={config.namespace}
        viewHref={config.viewHref}
        documentName={documentName}
        handleNameChange={handleNameChange}
        saveState={saveState}
        retryNow={retryNow}
        onDelete={() => setDocumentDeletePending(true)}
      />

      <div className="space-y-4 md:space-y-6">
        {sections.map((section, index) => {
          const isDragging = draggedIndex === index;
          const isOver = dragOverIndex === index;
          const isFocused = focusedId === section.id;

          return (
            <SortableSection
              namespace={config.namespace}
              key={section.id}
              sectionId={section.id}
              sectionType={section.type}
              index={index}
              refId={section.data.ref_id}
              isFocused={isFocused}
              isDragging={isDragging}
              isOver={isOver}
              cellStatus={cellStatuses[section.id] || null}
              onFocus={() => setFocusedId(section.id)}
              onPointerDown={(e, idx) => handlePointerDown(e, idx, () => setFocusedId(section.id))}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerCancel}
              onRemove={removeSection}
            >
              <DocumentCellRenderer
                documentId={documentId}
                section={section}
                index={index}
                isFocused={isFocused}
                onExitEdit={() => setFocusedId(null)}
                updateSectionData={updateSectionData}
                handleStatusChange={handleStatusChange}
                saveField={saveField}
                saveUpload={saveUpload}
                allSections={sections}
                config={config}
              />
            </SortableSection>
          );
        })}

        {sections.length === 0 && (
          <div className="text-center py-16 text-flash-text-muted border-2 border-dashed border-flash-border/30 rounded-2xl">
            {t("no_sections")}
          </div>
        )}

        {/* Add Section Buttons */}
        <div className="add-section-buttons pt-8 flex items-center justify-center gap-4 opacity-100 transition-opacity duration-300">
          <div className="h-px bg-gradient-to-r from-transparent via-flash-border to-transparent flex-grow"></div>

          <button
            onClick={() => addSection('text')}
            className="flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-flash-text-muted bg-flash-bg-secondary border border-flash-border hover:border-emerald-500/50 hover:text-emerald-500 hover:bg-emerald-500/10 rounded-full transition-all shadow-sm"
          >
            <Type className="w-4 h-4" /> {t('btn_text')}
          </button>
          <button
            onClick={() => addSection('media')}
            className="flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-flash-text-muted bg-flash-bg-secondary border border-flash-border hover:border-purple-500/50 hover:text-purple-500 hover:bg-purple-500/10 rounded-full transition-all shadow-sm"
          >
            <ImageIcon className="w-4 h-4" /> {t('btn_media')}
          </button>
          <button
            onClick={() => addSection('scheme')}
            className="flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-flash-text-muted bg-flash-bg-secondary border border-flash-border hover:border-flash-primary/50 hover:text-flash-primary hover:bg-flash-primary-muted rounded-full transition-all shadow-sm"
          >
            <Map className="w-4 h-4" /> {t('btn_scheme')}
          </button>

          <div className="h-px bg-gradient-to-r from-flash-border via-flash-border to-transparent flex-grow"></div>
        </div>
      </div>

      <ConfirmModal
        isOpen={pendingDeleteSectionId !== null}
        title={t('section_delete_title')}
        message={t('section_delete_confirm')}
        confirmLabel={t('confirm_delete')}
        cancelLabel={t('confirm_cancel')}
        onConfirm={confirmRemoveSection}
        onCancel={() => setPendingDeleteSectionId(null)}
      />
      <ConfirmModal
        isOpen={documentDeletePending}
        title={t(config.deleteDialog.titleKey)}
        message={t(config.deleteDialog.messageKey)}
        confirmLabel={t('confirm_delete')}
        cancelLabel={t('confirm_cancel')}
        onConfirm={confirmDeleteDocument}
        onCancel={() => setDocumentDeletePending(false)}
      />
    </div>
  );
}
