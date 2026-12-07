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
import { useSaveState, isDroppedError, isConflictError } from '@/hooks/useSaveState';
import { setDocumentVersion, clearDocumentVersion } from '@/lib/api/documentVersion';
import { useDragAndDrop } from '@/hooks/useDragAndDrop';
import { useToast } from '@/hooks/useToast';
import { useAuth } from '@/components/providers/AuthContext';
import { useRouter } from "@/i18n/routing";
import { useTranslations } from "next-intl";
import { computeSectionLabel } from '@/lib/utils/itemLabels';
import { AllSectionsProvider } from './AllSectionsContext';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const generateId = () => crypto.randomUUID();

// Plain `Omit` over a discriminated union collapses to the union's common keys, which
// would make every variant-specific field (e.g. `description`, `content`) look invalid
// on `defaultItemFor`'s return type. Distributing over each member first keeps them intact.
export type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

// Mirrors MAX_SECTIONS_PER_DOCUMENT in the backend's betadocs/topos services — checked up
// front so an optimistic add never has to be rolled back for hitting the limit.
const MAX_SECTIONS = 100;

export interface FieldSaver<Item> {
  key: string;
  matches: (partial: Partial<Item>) => boolean;
  save: (documentId: string, itemId: string, partial: Partial<Item>, signal?: AbortSignal) => Promise<unknown>;
}

export interface DocumentEditorConfig<Item extends { id: string; item_type: string }> extends DocumentCellRendererConfig<Item> {
  namespace: string;
  viewHref: string;
  unauthorizedRedirect: string;
  deletedRedirect: string;
  authorId?: string;
  api: {
    updateName: (documentId: string, name: string, signal?: AbortSignal) => Promise<unknown>;
    addSection: (documentId: string, insertAt: number, data: Item) => Promise<Item>;
    deleteSection: (documentId: string, itemId: string) => Promise<unknown>;
    reorderSection: (documentId: string, orderedIds: string[]) => Promise<unknown>;
    updateText: (documentId: string, itemId: string, description: string, signal?: AbortSignal) => Promise<unknown>;
    deleteDocument: (documentId: string) => Promise<unknown>;
  };
  /** The id is minted by the editor (a real UUID, sent to the server as-is) so an
   * optimistically-added section is addressable — for autosave, delete, reorder —
   * before the create request has even landed. */
  defaultItemFor: (type: SectionType) => DistributiveOmit<Item, 'id'>;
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

interface DocumentEditorProps<Item extends { id: string; item_type: string }> {
  documentId: string;
  initialName: string;
  initialItems: Item[];
  /** The loaded document's version, sent back with every write (see documentVersion.ts). */
  initialVersion?: number;
  config: DocumentEditorConfig<Item>;
}

export function DocumentEditor<Item extends { id: string; item_type: string }>({
  documentId,
  initialName,
  initialItems,
  initialVersion,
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
      id: item.id,
      type: (item.item_type === 'desc' ? 'text' : item.item_type === 'media' ? 'media' : 'scheme') as SectionType,
      data: item
    }))
  );

  const { saveState, saveField, saveStructural, saveUpload, retryNow } = useSaveState();

  // Seeded once per loaded document: from here on every write's response carries the next
  // version. Effects run before any user interaction, so no write can go out unversioned.
  useEffect(() => {
    setDocumentVersion(documentId, initialVersion);
    return () => clearDocumentVersion(documentId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [documentId]);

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
      } else if (isConflictError(err)) {
        // Already surfaced by the conflict toast; the document needs a reload either way.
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

  // One failure policy for every structural op (add/delete/reorder). saveStructural keeps
  // retrying transient failures until they land and only rejects once an op is settled
  // for good: a 400/404/422 means it was dropped — undo its optimistic change and say so; a
  // 409 froze the queue and is surfaced by the conflict toast above (the document needs
  // a reload either way), so the UI is left as is. Returns undefined when it didn't land.
  const runStructural = async <T,>(run: () => Promise<T>, onDropped: () => void, failKey: string): Promise<T | undefined> => {
    try {
      return await saveStructural(run);
    } catch (err) {
      console.error(`Structural save failed (${failKey}):`, err);
      if (isDroppedError(err)) {
        onDropped();
        toast.error(t(failKey));
      }
      return undefined;
    }
  };

  const moveSection = (list: DocumentSection<Item>[], from: number, to: number) => {
    const next = [...list];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    return next;
  };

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
      // useDragAndDrop applies the move to `sections` after this fires, so `sectionsRef`
      // here is still the pre-move order — mirror the same splice to get the ids in
      // their new order, since the backend addresses sections by id, not by position.
      const orderedIds = sectionsRef.current.map(s => s.data.id);
      const [movedId] = orderedIds.splice(oldIndex, 1);
      orderedIds.splice(newIndex, 0, movedId);
      // useDragAndDrop already applied the move; runStructural never rejects, so its own
      // revert stays unused and a dropped reorder is undone here instead.
      await runStructural(
        () => config.api.reorderSection(documentId, orderedIds),
        () => setSections(prev => moveSection(prev, newIndex, oldIndex)),
        'section_reorder_failed',
      );
    }
  );

  const addSection = async (type: SectionType) => {
    if (sectionsRef.current.length >= MAX_SECTIONS) return;
    const newId = generateId();
    // Minted here, not by the server: a real UUID sent as-is in the create request, so
    // the section is addressable (autosave, delete, reorder) from the moment it's
    // optimistically rendered, without waiting on the round trip to learn its id.
    const data = { ...config.defaultItemFor(type), id: newId } as Item;
    // Optimistic, like delete/reorder. It's appended at the end, and the queue holds every
    // later save until the add lands, so edits made in the new section right away already
    // target the right item. Its display label is computed from `sections` itself (see
    // `sectionLabel` below), so there's nothing left to patch in once the add lands.
    setSections(prev => [...prev, { id: newId, type, data }]);
    setFocusedId(newId);

    await runStructural(
      () => config.api.addSection(documentId, -1, data),
      () => {
        setSections(prev => prev.filter(s => s.id !== newId));
        setFocusedId(prev => (prev === newId ? null : prev));
      },
      'section_add_failed',
    );
  };

  // Per-section, per-field debounce (text, and extraFieldSavers such as beta's holds). A
  // single shared timer would drop the pending save of section A as soon as section B is
  // edited. Timers are keyed by section id; since that id addresses the section directly
  // on the backend (not a position), a reorder or another section's delete happening
  // inside the debounce window can never make this save land on the wrong section.
  // `new globalThis.Map()`, not `new Map()` — the `Map` identifier in this file is the
  // lucide-react icon imported above, which shadows the built-in Map constructor.
  const fieldTimersRef = useRef<globalThis.Map<string, ReturnType<typeof setTimeout>>>(new globalThis.Map());
  const scheduleFieldSave = useCallback((
    field: string,
    sectionId: string,
    save: (itemId: string, signal: AbortSignal) => Promise<unknown>,
  ) => {
    const timers = fieldTimersRef.current;
    const debounceKey = `${field}:${sectionId}`;
    const existing = timers.get(debounceKey);
    if (existing) clearTimeout(existing);
    timers.set(debounceKey, setTimeout(() => {
      timers.delete(debounceKey);
      const stillExists = sectionsRef.current.some(s => s.id === sectionId);
      if (!stillExists) return; // section deleted meanwhile
      saveField(debounceKey, signal => save(sectionId, signal)).catch(console.error);
    }, 1000));
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
      const description = descPatch.description as string;
      scheduleFieldSave('text', id, (itemId, signal) => config.api.updateText(documentId, itemId, description, signal));
      return;
    }

    for (const saver of config.extraFieldSavers ?? []) {
      if (saver.matches(partialData)) {
        scheduleFieldSave(saver.key, id, (itemId, signal) => saver.save(documentId, itemId, partialData, signal));
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scheduleFieldSave]);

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
    const removed = sectionsRef.current[index];
    // Optimistic, like reorder: while the delete is queued or retrying, every later save
    // must already compute its section index without this section.
    setSections(prev => prev.filter(s => s.id !== id));
    if (focusedId === id) setFocusedId(null);
    await runStructural(
      () => config.api.deleteSection(documentId, removed.data.id),
      () => setSections(prev => [...prev.slice(0, index), removed, ...prev.slice(index)]),
      'section_delete_failed',
    );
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

  const isAtSectionLimit = sections.length >= MAX_SECTIONS;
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
        <AllSectionsProvider value={sections}>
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
              refId={computeSectionLabel(sections.map(s => ({ id: s.id, type: s.type })), section.id)}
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
        </AllSectionsProvider>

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
            disabled={isAtSectionLimit}
            title={isAtSectionLimit ? t('section_limit_reached') : undefined}
            className="disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-flash-text-muted bg-flash-bg-secondary border border-flash-border hover:border-emerald-500/50 hover:text-emerald-500 hover:bg-emerald-500/10 rounded-full transition-all shadow-sm"
          >
            <Type className="w-4 h-4" /> {t('btn_text')}
          </button>
          <button
            onClick={() => addSection('media')}
            disabled={isAtSectionLimit}
            title={isAtSectionLimit ? t('section_limit_reached') : undefined}
            className="disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-flash-text-muted bg-flash-bg-secondary border border-flash-border hover:border-purple-500/50 hover:text-purple-500 hover:bg-purple-500/10 rounded-full transition-all shadow-sm"
          >
            <ImageIcon className="w-4 h-4" /> {t('btn_media')}
          </button>
          <button
            onClick={() => addSection('scheme')}
            disabled={isAtSectionLimit}
            title={isAtSectionLimit ? t('section_limit_reached') : undefined}
            className="disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-flash-text-muted bg-flash-bg-secondary border border-flash-border hover:border-flash-primary/50 hover:text-flash-primary hover:bg-flash-primary-muted rounded-full transition-all shadow-sm"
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
