"use client";

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { GripVertical, Trash2, Type, Image as ImageIcon, Map, Check, Edit2, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { BetaEditorCellRenderer } from './BetaEditorCellRenderer';
import { EditorHeader } from './editor/EditorHeader';
import { SortableBetaSection } from './editor/SortableBetaSection';
import { BetaItem, RouteDesc, RouteMedia, RouteScheme } from '@/types/betadocs';
import { useDebouncedCallback } from '@/lib/hooks';
import { useSaveState } from '@/hooks/useSaveState';
import { useDragAndDrop } from '@/hooks/useDragAndDrop';
import { updateBetaName, updateBetaText, addBetaSection, deleteBetaSection, reorderBetaSection, uploadBetaImage, updateBetaHolds, uploadBetaCanvas, uploadBetaMediaImage, updateBetaMediaVideo, deleteBeta } from '@/lib/api';
import { processImage } from '@/lib/image';
import { useToast } from '@/hooks/useToast';
import { useAuth } from '@/components/providers/AuthContext';
import { useRouter } from "@/i18n/routing";
import { useTranslations } from "next-intl";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

type SectionType = 'text' | 'media' | 'scheme';

interface BetaSection {
  id: string;
  type: SectionType;
  data: BetaItem;
}

const generateId = () => Math.random().toString(36).substring(2, 9);

export function BetaEditor({ 
  betaId, 
  initialName, 
  initialItems,
  authorId
}: { 
  betaId: string; 
  initialName: string; 
  initialItems: BetaItem[];
  authorId?: string;
}) {
  const toast = useToast();
  const { user, loading: userLoading } = useAuth();
  const router = useRouter();
  const t = useTranslations('BetaDocs');

  useEffect(() => {
    if (!userLoading) {
      if (!user) {
        toast.error(t('login_to_edit'));
        router.push(`/beta/${betaId}`);
      } else if (authorId && user.id !== authorId) {
        toast.error(t('no_edit_permission'));
        router.push(`/beta/${betaId}`);
      } else {
        setIsAuthorized(true);
      }
    }
  }, [user, userLoading, authorId, betaId, router, toast]);

  const [documentName, setDocumentName] = useState(initialName);
  const [isAuthorized, setIsAuthorized] = useState(false);

  const [sections, setSections] = useState<BetaSection[]>(
    initialItems.map(item => ({
      id: generateId(),
      type: item.item_type === 'desc' ? 'text' : item.item_type === 'media' ? 'media' : 'scheme',
      data: item
    }))
  );

  const { saveState, setSaveState, withSaveState, retryFailedTasks } = useSaveState();

  const lastSavedName = useRef(initialName);

  const debouncedNameSave = useDebouncedCallback(async (name: string) => {
    try {
      await withSaveState(() => updateBetaName(betaId, name));
      lastSavedName.current = name;
    } catch (err: any) {
      if (err.message && err.message.includes("exists")) {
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

  // Status mapping
  const [cellStatuses, setCellStatuses] = useState<Record<string, {title: string, hint: string} | null>>({});

  const handleStatusChange = useCallback((id: string, status: {title: string, hint: string} | null) => {
    setCellStatuses(prev => {
      if (prev[id]?.title === status?.title && prev[id]?.hint === status?.hint) return prev;
      return { ...prev, [id]: status };
    });
  }, []);

  const {
    draggedIndex,
    dragOverIndex,
    handleDragStart,
    handleDragOver,
    handleDrop,
    handleDragEnd
  } = useDragAndDrop(
    sections,
    setSections,
    async (oldIndex, newIndex) => {
      await withSaveState(() => reorderBetaSection(betaId, oldIndex, newIndex));
    }
  );

  const addSection = async (type: SectionType) => {
    let newData: BetaItem;
    if (type === 'text') newData = { item_type: 'desc', description: '' };
    else if (type === 'media') newData = { item_type: 'media', content: { media_type: 'image', url: '', width: 0, height: 0, alt_text: '' } };
    else newData = { item_type: 'scheme', image_url: '', height: 0, width: 0, holds: [], canvas_url: null };
    
    try {
      const addedItem = await withSaveState(() => addBetaSection(betaId, -1, newData));
      const newId = generateId();
      setSections([...sections, { id: newId, type, data: addedItem }]);
      setFocusedId(newId);
    } catch (err) {
      console.error("Failed to add section:", err);
      toast.error(t('section_add_failed'));
    }
  };

  const debouncedTextSave = useDebouncedCallback((id: string, description: string) => {
    const sectionIndex = sectionsRef.current.findIndex(s => s.id === id);
    if (sectionIndex !== -1) {
      withSaveState(() => updateBetaText(betaId, sectionIndex, description)).catch(console.error);
    }
  }, 1000);

  const debouncedHoldsSave = useDebouncedCallback((id: string, holds: any[]) => {
    const sectionIndex = sectionsRef.current.findIndex(s => s.id === id);
    if (sectionIndex !== -1) {
      withSaveState(() => updateBetaHolds(betaId, sectionIndex, holds)).catch(console.error);
    }
  }, 1000);

  const debouncedCanvasSave = useDebouncedCallback((id: string, blob: Blob | null) => {
    const sectionIndex = sectionsRef.current.findIndex(s => s.id === id);
    if (sectionIndex !== -1) {
      withSaveState(async () => {
        const response = await uploadBetaCanvas(betaId, sectionIndex, blob);
        if (response && response.canvas_url !== undefined) {
          setSections(prev => {
            const newSections = [...prev];
            const idx = newSections.findIndex(s => s.id === id);
            if (idx !== -1) {
              newSections[idx] = {
                ...newSections[idx],
                data: {
                  ...(newSections[idx].data as RouteScheme),
                  canvas_url: response.canvas_url
                }
              };
            }
            return newSections;
          });
        }
        return response;
      }).catch(console.error);
    }
  }, 1000);

  const updateSectionData = useCallback((id: string, data: BetaItem) => {
    setSections(prev => {
      const index = prev.findIndex(s => s.id === id);
      if (index === -1) return prev;
      
      const newSections = [...prev];
      
      // Preserve canvas_url to prevent stale closures from wiping it
      let finalData = { ...data };
      if (data.item_type === 'scheme' && newSections[index].data.item_type === 'scheme') {
        const oldCanvasUrl = (newSections[index].data as RouteScheme).canvas_url;
        const newCanvasUrl = (data as RouteScheme).canvas_url;
        if (!newCanvasUrl && oldCanvasUrl) {
          (finalData as RouteScheme).canvas_url = oldCanvasUrl;
        }
      }

      newSections[index] = { ...newSections[index], data: finalData };
      return newSections;
    });

    if (data.item_type === 'desc') {
      debouncedTextSave(id, data.description);
    } else if (data.item_type === 'scheme') {
      debouncedHoldsSave(id, data.holds);
    }
  }, [debouncedTextSave, debouncedHoldsSave]);

  const removeSection = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (window.confirm(t('section_delete_confirm'))) {
      const index = sections.findIndex(s => s.id === id);
      if (index === -1) return;
      try {
        await withSaveState(() => deleteBetaSection(betaId, index));
        setSections(sections.filter(s => s.id !== id));
        if (focusedId === id) setFocusedId(null);
      } catch (err) {
        console.error("Failed to delete section:", err);
        toast.error(t('section_delete_failed'));
      }
    }
  };



  // Close focus if clicked outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('.beta-cell') && !target.closest('.add-section-buttons') && !target.closest('.doc-title') && !target.closest('.scheme-menu')) {
        setFocusedId(null);
      }
    };
    window.addEventListener('click', handleClickOutside);
    return () => window.removeEventListener('click', handleClickOutside);
  }, []);

  const focusedSection = sections.find(s => s.id === focusedId);
  const isSchemeFocusedWithImage = focusedSection?.type === 'scheme' && !!(focusedSection.data as RouteScheme).image_url;

  const handleDeleteBeta = async () => {
    if (!window.confirm(t('beta_delete_confirm'))) return;
    try {
      await deleteBeta(betaId);
      toast.success(t('beta_deleted'));
      router.push("/profile");
    } catch (err) {
      toast.error(t('beta_delete_failed'));
    }
  };

  if (!isAuthorized) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center pt-24 bg-flash-bg text-white">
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
        documentName={documentName} 
        handleNameChange={handleNameChange}
        saveState={saveState}
        retryFailedTasks={retryFailedTasks}
        onDelete={handleDeleteBeta}
      />

      <div className="space-y-4 md:space-y-6">
        {sections.map((section, index) => {
          const isDragging = draggedIndex === index;
          const isOver = dragOverIndex === index;
          const isFocused = focusedId === section.id;

          return (
            <SortableBetaSection
              key={section.id}
              sectionId={section.id}
              sectionType={section.type}
              index={index}
              isFocused={isFocused}
              isDragging={isDragging}
              isOver={isOver}
              cellStatus={cellStatuses[section.id] || null}
              onFocus={() => setFocusedId(section.id)}
              onDragStart={(e, idx) => handleDragStart(e, idx, () => setFocusedId(section.id))}
              onDragEnd={handleDragEnd}
              onDragOver={handleDragOver}
              onDrop={handleDrop}
              onRemove={removeSection}
            >
                <BetaEditorCellRenderer
                  section={section}
                  index={index}
                  betaId={betaId}
                  isFocused={isFocused}
                  updateSectionData={updateSectionData}
                  handleStatusChange={handleStatusChange}
                  debouncedCanvasSave={debouncedCanvasSave}
                  sectionsRef={sectionsRef}
                  withSaveState={withSaveState}
                />
            </SortableBetaSection>
          );
        })}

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
    </div>
  );
}
