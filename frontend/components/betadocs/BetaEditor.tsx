"use client";

import React, { useState, useEffect, useCallback } from 'react';
import { GripVertical, Trash2, Type, Image as ImageIcon, Map, Check, Edit2 } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { TextCell } from './cells/TextCell';
import { SchemeCell } from './cells/SchemeCell';
import { MediaCell } from './cells/MediaCell';
import { BetaItem, RouteDesc, RouteMedia, RouteScheme } from '@/types/betadocs';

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

export function BetaEditor() {
  const [documentName, setDocumentName] = useState("Nowy Dokument Beta");
  const [isEditingName, setIsEditingName] = useState(false);
  
  const [sections, setSections] = useState<BetaSection[]>([
    { id: generateId(), type: 'text', data: { item_type: 'desc', description: '' } },
    { id: generateId(), type: 'scheme', data: { item_type: 'scheme', image_url: '', height: 0, width: 0, holds: [], canvas_url: null } },
  ]);

  const [focusedId, setFocusedId] = useState<string | null>(null);

  // Status mapping
  const [cellStatuses, setCellStatuses] = useState<Record<string, {title: string, hint: string} | null>>({});

  const handleStatusChange = useCallback((id: string, status: {title: string, hint: string} | null) => {
    setCellStatuses(prev => {
      if (prev[id]?.title === status?.title && prev[id]?.hint === status?.hint) return prev;
      return { ...prev, [id]: status };
    });
  }, []);

  // Drag and Drop State
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  const addSection = (type: SectionType) => {
    const newId = generateId();
    let newData: BetaItem;
    if (type === 'text') newData = { item_type: 'desc', description: '' };
    else if (type === 'media') newData = { item_type: 'media', content: { media_type: 'image', url: '', width: 0, height: 0, alt_text: '' } };
    else newData = { item_type: 'scheme', image_url: '', height: 0, width: 0, holds: [], canvas_url: null };
    
    setSections([...sections, { id: newId, type, data: newData }]);
    setFocusedId(newId);
  };

  const updateSectionData = useCallback((id: string, data: BetaItem) => {
    setSections(prev => prev.map(s => s.id === id ? { ...s, data } : s));
  }, []);

  const removeSection = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (window.confirm("Czy na pewno chcesz usunąć tę sekcję? Tej operacji nie można cofnąć.")) {
      setSections(sections.filter(s => s.id !== id));
      if (focusedId === id) setFocusedId(null);
    }
  };

  const handleDragStart = (e: React.DragEvent, index: number) => {
    setDraggedIndex(index);
    setFocusedId(sections[index].id);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', index.toString());
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (draggedIndex === null) return;
    if (draggedIndex !== index) {
      setDragOverIndex(index);
    }
  };

  const handleDrop = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    if (draggedIndex === null) return;

    const newSections = [...sections];
    const [draggedItem] = newSections.splice(draggedIndex, 1);
    newSections.splice(index, 0, draggedItem);

    setSections(newSections);
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  const handleDragEnd = () => {
    setDraggedIndex(null);
    setDragOverIndex(null);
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

  return (
    <div className={cn(
      "max-w-4xl mx-auto md:p-12 bg-flash-bg min-h-screen text-flash-text font-sans transition-all duration-300",
      isSchemeFocusedWithImage ? "pt-20 pb-28" : "pt-4 pb-12"
    )}>
      <div className="doc-title mb-8 md:mb-12 border-b border-flash-border pb-6 px-4 md:px-0">
        <div className="flex items-center group">
          {isEditingName ? (
            <div className="flex items-center gap-3 w-full">
              <input 
                type="text" 
                value={documentName}
                onChange={(e) => setDocumentName(e.target.value)}
                onBlur={() => setIsEditingName(false)}
                onKeyDown={(e) => e.key === 'Enter' && setIsEditingName(false)}
                className="text-4xl font-light tracking-tight bg-flash-bg-secondary border border-flash-primary rounded-md px-3 py-1 outline-none focus:border-flash-primary text-flash-text w-full max-w-md shadow-flash-glow transition-all"
                autoFocus
              />
              <button onClick={() => setIsEditingName(false)} className="p-2 bg-flash-primary hover:bg-flash-primary-hover rounded-md transition-colors">
                <Check className="w-5 h-5 text-flash-text" />
              </button>
            </div>
          ) : (
            <div 
              className="flex items-center gap-3 cursor-text"
              onClick={() => setIsEditingName(true)}
            >
              <h1 className="text-4xl font-light tracking-tight text-flash-text">{documentName}</h1>
              <button className="opacity-0 group-hover:opacity-100 p-1.5 text-flash-text-muted hover:text-flash-text transition-opacity" title="Edytuj nazwę">
                <Edit2 className="w-5 h-5" />
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="space-y-4 md:space-y-6">
        {sections.map((section, index) => {
          const isDragging = draggedIndex === index;
          const isOver = dragOverIndex === index;
          const isFocused = focusedId === section.id;

          return (
            <div
              key={section.id}
              onClick={() => setFocusedId(section.id)}
              onDragOver={(e) => handleDragOver(e, index)}
              onDrop={(e) => handleDrop(e, index)}
              className={cn(
                "beta-cell relative md:rounded-2xl border-y md:border-x md:border-y transition-all duration-300 flex flex-col overflow-hidden",
                isFocused ? "border-flash-primary bg-flash-bg-secondary shadow-flash-glow z-10" : "border-flash-border/50 bg-flash-bg-secondary/30 hover:border-flash-border",
                isDragging && "opacity-40 scale-[0.98] shadow-2xl",
                isOver && "border-flash-primary -translate-y-1 shadow-[0_-4px_0_0_rgba(242,92,5,0.5)]"
              )}
            >
              {/* Unified Toolbar (Always visible) */}
              <div className="flex justify-between items-center px-4 py-2.5 bg-flash-bg-secondary border-b border-flash-border/50">
                <div className="flex items-center gap-3">
                  <div 
                    draggable
                    onDragStart={(e) => handleDragStart(e, index)}
                    onDragEnd={handleDragEnd}
                    className="cursor-grab active:cursor-grabbing text-flash-text-muted hover:text-white p-1 -ml-1 rounded transition-colors"
                    title="Przenieś sekcję"
                  >
                    <GripVertical size={18} />
                  </div>
                  
                  {/* DYNAMIC STATUS HERE */}
                  {isFocused && cellStatuses[section.id] ? (
                    <div className="flex items-center gap-3 animate-fade-in pl-1">
                       <div className="flex items-center gap-2">
                         <div className="w-2 h-2 rounded-full bg-flash-primary animate-pulse shadow-[0_0_8px_rgba(242,92,5,0.8)]"></div>
                         <span className="text-[11px] font-bold text-flash-text uppercase tracking-wider whitespace-nowrap">{cellStatuses[section.id]!.title}</span>
                       </div>
                       <span className="text-[10px] font-medium text-flash-text-muted mt-0.5 hidden min-[400px]:block truncate max-w-[150px] md:max-w-none">
                         {cellStatuses[section.id]!.hint}
                       </span>
                    </div>
                  ) : (
                    <span className="text-[11px] font-bold text-flash-text-muted uppercase tracking-wider flex items-center gap-2 opacity-50 pl-1">
                      {section.type === 'text' && <Type size={14} className="text-emerald-500" />}
                      {section.type === 'scheme' && <Map size={14} className="text-flash-primary" />}
                      {section.type === 'media' && <ImageIcon size={14} className="text-purple-500" />}
                    </span>
                  )}
                </div>
                <button 
                  onClick={(e) => removeSection(e, section.id)} 
                  className="text-flash-text-muted hover:text-red-500 hover:bg-red-500/10 p-1.5 -mr-1 rounded transition-colors"
                  title="Usuń sekcję"
                >
                  <Trash2 size={16} />
                </button>
              </div>

              {/* Cell Content */}
              <div className="w-full flex-1 flex flex-col bg-flash-bg-secondary/20">
                {section.type === 'text' && (
                  <div className="p-5 md:p-8 w-full flex flex-col min-h-[140px] cursor-text">
                    <TextCell 
                      initialContent={(section.data as RouteDesc).description} 
                      onChange={(description) => updateSectionData(section.id, { ...section.data, description } as RouteDesc)}
                      isFocused={isFocused} 
                      onStatusChange={(status) => handleStatusChange(section.id, status)} 
                    />
                  </div>
                )}
                
                {section.type === 'media' && (
                  <div className="w-full">
                    <MediaCell 
                      initialData={section.data as RouteMedia}
                      onChange={(data) => updateSectionData(section.id, data)}
                      isFocused={isFocused} 
                      onStatusChange={(status) => handleStatusChange(section.id, status)} 
                    />
                  </div>
                )}
                
                {section.type === 'scheme' && (
                  <div className="w-full">
                    <SchemeCell 
                      initialData={section.data as RouteScheme}
                      onChange={(data) => updateSectionData(section.id, data)}
                      isFocused={isFocused} 
                      onStatusChange={(status) => handleStatusChange(section.id, status)} 
                    />
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {/* Add Section Buttons */}
        <div className="add-section-buttons pt-8 flex items-center justify-center gap-4 opacity-100 transition-opacity duration-300">
          <div className="h-px bg-gradient-to-r from-transparent via-flash-border to-transparent flex-grow"></div>
          
          <button 
            onClick={() => addSection('text')}
            className="flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-flash-text-muted bg-flash-bg-secondary border border-flash-border hover:border-emerald-500/50 hover:text-emerald-500 hover:bg-emerald-500/10 rounded-full transition-all shadow-sm"
          >
            <Type className="w-4 h-4" /> Text
          </button>
          <button 
            onClick={() => addSection('media')}
            className="flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-flash-text-muted bg-flash-bg-secondary border border-flash-border hover:border-purple-500/50 hover:text-purple-500 hover:bg-purple-500/10 rounded-full transition-all shadow-sm"
          >
            <ImageIcon className="w-4 h-4" /> Media
          </button>
          <button 
            onClick={() => addSection('scheme')}
            className="flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-flash-text-muted bg-flash-bg-secondary border border-flash-border hover:border-flash-primary/50 hover:text-flash-primary hover:bg-flash-primary-muted rounded-full transition-all shadow-sm"
          >
            <Map className="w-4 h-4" /> Scheme
          </button>

          <div className="h-px bg-gradient-to-r from-flash-border via-flash-border to-transparent flex-grow"></div>
        </div>
      </div>
    </div>
  );
}
