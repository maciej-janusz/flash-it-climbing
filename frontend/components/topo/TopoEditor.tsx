"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { TopoDocument, TopoItem } from "@/types/topo";
import { useAuth } from "@/components/providers/AuthContext";
import { topoApi } from "@/lib/api/topoApi";
import { useTranslations } from "next-intl";
import { Type, Image as ImageIcon, Map as MapIcon, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/useToast";
import { EditorHeader } from "@/components/betadocs/editor/EditorHeader";
import { SortableBetaSection } from "@/components/betadocs/editor/SortableBetaSection";
import { TopoEditorCellRenderer } from "./TopoEditorCellRenderer";
import { useDragAndDrop } from "@/hooks/useDragAndDrop";
import { useSaveState } from "@/hooks/useSaveState";
import { useDebouncedCallback } from "@/hooks/useDebouncedCallback";
import { cn } from "@/lib/utils/utils";
import { useRouter } from "@/i18n/routing";

type TopoEditorProps = {
  initialData: TopoDocument;
};

type SectionType = "text" | "media" | "scheme";

interface TopoSection {
  id: string;
  type: SectionType;
  data: TopoItem;
}

const generateId = () => Math.random().toString(36).substring(2, 9);

export function TopoEditor({ initialData }: TopoEditorProps) {
  const { user, loading: userLoading } = useAuth();
  const t = useTranslations("Topo");
  const router = useRouter();
  const toast = useToast();
  
  const [documentName, setDocumentName] = useState(initialData.name);
  const [isAuthorized, setIsAuthorized] = useState(false);

  const [sections, setSections] = useState<TopoSection[]>(
    initialData.items.map(item => ({
      id: generateId(),
      type: item.item_type === "desc" ? "text" : item.item_type as SectionType,
      data: item
    }))
  );

  const { saveState, setSaveState, withSaveState, retryFailedTasks } = useSaveState();
  const lastSavedName = useRef(initialData.name);

  useEffect(() => {
    if (!userLoading) {
      if (!user) {
        toast.error(t('login_to_edit'));
        router.push(`/crag/${initialData.crag_id}`);
      } else if (!user.is_verified) {
        router.push('/verify-required');
      } else if (initialData.author_id && user.id !== initialData.author_id && !user.is_superuser) {
        toast.error(t('no_edit_permission'));
        router.push(`/crag/${initialData.crag_id}`);
      } else {
        setIsAuthorized(true);
      }
    }
  }, [user, userLoading, initialData.author_id, initialData.crag_id, router, t, toast]);

  const debouncedNameSave = useDebouncedCallback(async (name: string) => {
    try {
      await withSaveState(() => topoApi.updateTopoName(initialData.id, name));
      lastSavedName.current = name;
    } catch (err: any) {
      toast.error(t("name_update_failed"));
      setDocumentName(lastSavedName.current);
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
      await withSaveState(() => topoApi.reorderTopoSection(initialData.id, oldIndex, newIndex));
    }
  );

  const addSection = async (type: SectionType) => {
    let newData: any = { item_type: type === "text" ? "desc" : type, ref_id: "" };
    if (type === "text") newData.description = "";
    if (type === "media") newData.content = { media_type: "image", url: "", thumbnail_url: null, width: 0, height: 0, alt_text: "" };
    if (type === "scheme") newData = { item_type: "scheme", ref_id: "", image_url: "", thumbnail_url: null, width: 0, height: 0, lines: [] };

    try {
      const addedItem = await withSaveState(() => topoApi.addTopoSection(initialData.id, -1, newData));
      const newId = generateId();
      setSections([...sections, { id: newId, type, data: addedItem }]);
      setFocusedId(newId);
    } catch {
      toast.error(t("section_add_failed"));
    }
  };

  const debouncedTextSave = useDebouncedCallback((id: string, description: string) => {
    const sectionIndex = sectionsRef.current.findIndex(s => s.id === id);
    if (sectionIndex !== -1) {
      withSaveState(() => topoApi.updateTopoText(initialData.id, sectionIndex, description)).catch(console.error);
    }
  }, 1000);

  const updateSectionData = useCallback((id: string, partialData: any) => {
    setSections(prev => {
      const index = prev.findIndex(s => s.id === id);
      if (index === -1) return prev;
      
      const newSections = [...prev];
      newSections[index] = { 
        ...newSections[index], 
        data: { ...newSections[index].data, ...partialData } 
      };
      return newSections;
    });

    if (partialData.description !== undefined) {
      debouncedTextSave(id, partialData.description);
    }
  }, [debouncedTextSave]);

  const removeSection = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (!confirm(t("section_delete_confirm"))) return;
    
    const index = sections.findIndex(s => s.id === id);
    if (index === -1) return;
    
    try {
      await withSaveState(() => topoApi.deleteTopoSection(initialData.id, index));
      setSections(sections.filter(s => s.id !== id));
      if (focusedId === id) setFocusedId(null);
    } catch {
      toast.error(t("section_delete_failed"));
    }
  };

  const handleDeleteTopo = async () => {
    if (!confirm(t('topo_delete_confirm'))) return;
    try {
      await topoApi.deleteTopo(initialData.id);
      toast.success(t('topo_deleted'));
      router.push(`/crag/${initialData.crag_id}`);
    } catch (err) {
      toast.error(t('topo_delete_failed'));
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
  const isSchemeFocusedWithImage = focusedSection?.type === 'scheme' && !!(focusedSection.data as any).image_url;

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
      <EditorHeader namespace="Topo" 
        documentName={documentName} 
        handleNameChange={handleNameChange}
        saveState={saveState}
        retryFailedTasks={retryFailedTasks}
        onDelete={handleDeleteTopo}
      />

      <div className="space-y-4 md:space-y-6">
        {sections.map((section, index) => {
          const isDragging = draggedIndex === index;
          const isOver = dragOverIndex === index;
          const isFocused = focusedId === section.id;

          return (
            <SortableBetaSection namespace="Topo"
              key={section.id}
              sectionId={section.id}
              sectionType={section.type as any}
              index={index}
              refId={section.data.ref_id}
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
              <TopoEditorCellRenderer
                section={section}
                index={index}
                topoId={initialData.id}
                cragId={initialData.crag_id}
                isFocused={isFocused}
                updateSectionData={updateSectionData}
                handleStatusChange={handleStatusChange}
                withSaveState={withSaveState}
                allSections={sections as any}
              />
            </SortableBetaSection>
          );
        })}

        {sections.length === 0 && (
          <div className="text-center py-16 text-flash-text-muted border-2 border-dashed border-flash-border/30 rounded-2xl">
            {t("no_sections")}
          </div>
        )}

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
            <MapIcon className="w-4 h-4" /> {t('btn_scheme')}
          </button>

          <div className="h-px bg-gradient-to-r from-flash-border via-flash-border to-transparent flex-grow"></div>
        </div>
      </div>
    </div>
  );
}
