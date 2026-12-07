"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { TopoScheme, TopoLine } from "@/types/topo";
import { Route, TagOut } from "@/types/api";
import { routebaseApi } from "@/lib/api/routebaseApi";
import { topoApi } from "@/lib/api/topoApi";
import { useTranslations, useLocale } from "next-intl";
import { Plus, Trash2, PenTool, Layers, Search, X, Loader2 } from "lucide-react";
import { showToast } from "@/components/ui/Toast";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { CLIMBING_GRADES } from "@/lib/utils/grades";
import { metadataApi } from "@/lib/api/metadataApi";

type TopoRouteTableProps = {
  topoId: string;
  itemId: string;
  cragId: string;
  scheme: TopoScheme;
  activeRouteId: string | null;
  onSelectRoute: (id: string | null) => void;
  onSchemeUpdated: (scheme: TopoScheme) => void;
  /** The document's save queue: every write must go through it, so this table's saves are
   * ordered with the rest of the editor's and carry the right document version. */
  saveField: <T>(key: string, run: (signal: AbortSignal) => Promise<T>) => Promise<T>;
};



export function TopoRouteTable({ 
  topoId, 
  itemId, 
  cragId, 
  scheme, 
  activeRouteId, 
  onSelectRoute,
  onSchemeUpdated,
  saveField,
}: TopoRouteTableProps) {
  const t = useTranslations("Topo");
  const locale = useLocale();
  const [cragRoutes, setCragRoutes] = useState<Route[]>([]);
  const [formations, setFormations] = useState<TagOut[]>([]);
  const [styles, setStyles] = useState<TagOut[]>([]);

  // Fast Add state
  const [isFastAdding, setIsFastAdding] = useState(false);
  const [fastAddName, setFastAddName] = useState("");
  const [fastAddGrade, setFastAddGrade] = useState("6a");
  const [fastAddType, setFastAddType] = useState<"lead" | "boulder">("lead");

  // Selection state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [routeSearchQuery, setRouteSearchQuery] = useState("");
  const [isMounted, setIsMounted] = useState(false);
  const [openTagsPopover, setOpenTagsPopover] = useState<{lineId: string, type: "formations" | "styles", top: number, left: number} | null>(null);
  const [pendingRemoveLineId, setPendingRemoveLineId] = useState<string | null>(null);

  // The whole line list shares the canvas's queue key, so a line added or removed here and
  // a point edit on the canvas coalesce into one latest list instead of racing.
  const saveLines = (newLines: TopoLine[]) =>
    saveField(`lines:${itemId}`, signal => topoApi.updateSchemeLines(topoId, itemId, newLines, signal));
  const saveLineMetadata = (lineId: string, metadata: TopoLine["metadata"]) =>
    saveField(`line-meta:${itemId}:${lineId}`, signal => topoApi.updateSchemeLineMetadata(topoId, itemId, lineId, metadata, signal));

  const handleOpenTags = (e: React.MouseEvent, lineId: string, type: "formations" | "styles") => {
    if (openTagsPopover?.lineId === lineId && openTagsPopover?.type === type) {
      setOpenTagsPopover(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    let left = rect.left;
    let top = rect.bottom + 8;
    
    // basic collision detection
    if (left + 250 > window.innerWidth) left = window.innerWidth - 260;
    if (top + 150 > window.innerHeight) top = rect.top - 160;

    setOpenTagsPopover({ lineId, type, top, left });
  };

  useEffect(() => {
    setIsMounted(true);
  }, []);

  useEffect(() => {
    routebaseApi.getRoutesByCrag(cragId)
      .then(setCragRoutes)
      .catch(console.error)
;
      
    metadataApi.getTags(locale).then((data) => {
      setFormations(data.filter(t => t.category === "formation"));
      setStyles(data.filter(t => t.category === "style"));
    });
  }, [cragId, locale]);

  const addLine = async (routeId: string) => {
    // Check if route is already in the scheme
    if (scheme.lines.some(l => l.route_id === routeId)) {
      showToast(t("scheme_err_already_added"), "error");
      return;
    }

    const newLine: TopoLine = {
      id: crypto.randomUUID(),
      route_id: routeId,
      number: scheme.lines.length + 1,
      points: [],
      metadata: {
        length: null,
        safety: null,
        formations: [],
        styles: [],
        bolts_count: null
      }
    };

    const newLines = [...scheme.lines, newLine];
    const updatedScheme = { ...scheme, lines: newLines };
    onSchemeUpdated(updatedScheme);
    
    try {
      await saveLines(newLines);
    } catch {
      showToast(t("scheme_err_save_line"), "error");
      onSchemeUpdated(scheme); // revert
    }
  };

  const handleFastAdd = async () => {
    if (fastAddName.length < 2) {
      showToast(t("scheme_err_name_short"), "error");
      return;
    }

    const existingRoute = cragRoutes.find(r => r.name.toLowerCase() === fastAddName.trim().toLowerCase());
    if (existingRoute) {
      showToast(t("scheme_err_route_exists"), "error");
      if (!scheme.lines.some(l => l.route_id === existingRoute.id)) {
        await addLine(existingRoute.id);
      }
      setIsAddModalOpen(false);
      setFastAddName("");
      return;
    }

    setIsFastAdding(true);
    
    const finalGrade = fastAddType === "boulder" ? fastAddGrade.toUpperCase() : fastAddGrade.toLowerCase();

    try {
      const result = await routebaseApi.createRoute({
        name: fastAddName.trim(),
        grade: finalGrade,
        type: fastAddType,
        crag_id: cragId
      });
      
      if (!result.success || !result.id) {
        throw new Error(result.error || "Failed to create route");
      }

      // Optimistic: createRoute answers with an id, not the whole route. Every entry in
      // this list belongs to the crag being edited, so the name can come from its peers.
      const newRouteItem: Route = {
        id: result.id,
        name: fastAddName.trim(),
        grade: finalGrade,
        type: fastAddType,
        crag_id: cragId,
        crag_name: cragRoutes[0]?.crag_name ?? "",
      };

      setCragRoutes(prev => [...prev, newRouteItem]);
      setFastAddName("");
      await addLine(result.id);
      showToast(t("scheme_success_added"), "success");
      setIsAddModalOpen(false);
    } catch (err: unknown) {
      if (err instanceof Error && err.message === "ROUTE_ALREADY_EXISTS") {
        showToast(t("scheme_err_route_exists"), "error");
      } else {
        showToast(t("scheme_err_add"), "error");
      }
    } finally {
      setIsFastAdding(false);
    }
  };

  const removeLine = async (lineId: string) => {
    setPendingRemoveLineId(null);
    // New objects, not in-place renumbering — the lines are shared with `scheme`, which
    // is what the catch below reverts to.
    const newLines = scheme.lines
      .filter(l => l.id !== lineId)
      .map((l, idx) => ({ ...l, number: idx + 1 }));
    
    const updatedScheme = { ...scheme, lines: newLines };
    onSchemeUpdated(updatedScheme);
    
    if (activeRouteId === lineId) {
      onSelectRoute(null);
    }

    try {
      await saveLines(newLines);
    } catch {
      showToast(t("scheme_err_delete"), "error");
      onSchemeUpdated(scheme);
    }
  };

  const toggleMetadata = async (lineId: string, type: "formations" | "styles", value: string) => {
    const lineIndex = scheme.lines.findIndex(l => l.id === lineId);
    if (lineIndex === -1) return;

    const line = scheme.lines[lineIndex];
    const array = line.metadata[type] as string[];
    
    const newArray = array.includes(value) 
      ? array.filter(v => v !== value)
      : [...array, value];
    
    const newLines = [...scheme.lines];
    newLines[lineIndex] = {
      ...line,
      metadata: {
        ...line.metadata,
        [type]: newArray
      }
    };

    onSchemeUpdated({ ...scheme, lines: newLines });
    
    try {
      await saveLineMetadata(lineId, newLines[lineIndex].metadata);
    } catch {
      onSchemeUpdated(scheme); // revert
      showToast(t("scheme_err_metadata"), "error");
    }
  };

  const handleUpdateNumber = async (lineId: string, field: "length" | "bolts_count", value: string) => {
    const parsed = value === "" ? null : parseInt(value, 10);
    if (value !== "" && isNaN(parsed as number)) return;
    if (parsed !== null && parsed < 0) return; // Frontend validation for negative values

    const lineIndex = scheme.lines.findIndex(l => l.id === lineId);
    if (lineIndex === -1) return;

    const line = scheme.lines[lineIndex];
    const newLines = [...scheme.lines];
    newLines[lineIndex] = {
      ...line,
      metadata: {
        ...line.metadata,
        [field]: parsed
      }
    };

    onSchemeUpdated({ ...scheme, lines: newLines });

    try {
      await saveLineMetadata(lineId, newLines[lineIndex].metadata);
    } catch {
      onSchemeUpdated(scheme); // revert
      showToast(t("scheme_err_metadata"), "error");
    }
  };

  // Compute available crag routes not yet added
  const availableRoutes = cragRoutes.filter(cr => !scheme.lines.some(l => l.route_id === cr.id));
  const filteredRoutes = availableRoutes.filter(r => 
    r.name.toLowerCase().includes(routeSearchQuery.toLowerCase()) || 
    r.grade.toLowerCase().includes(routeSearchQuery.toLowerCase())
  );

  return (
    <div className="bg-flash-bg rounded-2xl border border-flash-border/50 overflow-hidden shadow-xl w-full flex flex-col">
      <div className="p-4 border-b border-flash-border/50 bg-black/20 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h3 className="font-bold text-lg flex items-center gap-2">
            <Layers className="w-5 h-5 text-flash-primary" />
            {t("scheme_routes")}
          </h3>
          <span className="text-sm font-bold text-flash-text-muted px-3 py-1 bg-flash-border/30 rounded-full">
            {scheme.lines.length}
          </span>
        </div>
        <button 
          onClick={() => setIsAddModalOpen(true)}
          className="btn-primary flex items-center gap-2 px-4 py-2 rounded-xl text-sm"
        >
          <Plus className="w-4 h-4" /> {t("scheme_btn_create")}
        </button>
      </div>

      <div className="w-full overflow-x-auto">
        <table className="w-full text-left text-sm whitespace-nowrap">
          <thead className="text-xs uppercase bg-black/40 text-flash-text-muted border-b border-flash-border/50">
            <tr>
              <th className="px-4 py-3 w-12 text-center">#</th>
              <th className="px-4 py-3">{t("scheme_route")}</th>
              <th className="px-4 py-3">{t("scheme_draw")}</th>
              <th className="px-4 py-3 min-w-[200px]">{t("scheme_formations")}</th>
              <th className="px-4 py-3 min-w-[200px]">{t("scheme_style")}</th>
              <th className="px-4 py-3 w-20 text-center">{t("scheme_length")}</th>
              <th className="px-4 py-3 w-20 text-center">{t("scheme_bolts")}</th>
              <th className="px-4 py-3 text-right">{t("scheme_actions")}</th>
            </tr>
          </thead>
          <tbody>
            {[...scheme.lines].sort((a,b) => (a.number||0) - (b.number||0)).map((line) => {
              const route = cragRoutes.find(r => r.id === line.route_id);
              const isActive = activeRouteId === line.id;
              
              return (
                <tr key={line.id} className={`border-b border-flash-border/20 transition-colors ${isActive ? 'bg-flash-primary/10' : 'hover:bg-white/5'}`}>
                  <td className="px-4 py-3 text-center align-middle">
                    <div 
                      className="inline-flex items-center justify-center w-6 h-6 rounded-md font-black text-xs text-flash-bg shadow-md bg-flash-primary"
                    >
                      {line.number}
                    </div>
                  </td>
                  <td className="px-4 py-3 align-middle">
                    {route ? (
                      <div className="flex flex-col">
                        <span className="font-bold text-white">{route.name}</span>
                        <span className="text-xs text-flash-text-muted uppercase font-bold tracking-widest">{route.grade} • {route.type}</span>
                      </div>
                    ) : (
                      <span className="text-flash-text-muted italic">{t("scheme_unknown_route")}</span>
                    )}
                  </td>
                  <td className="px-4 py-3 align-middle">
                    <button
                      onClick={() => onSelectRoute(isActive ? null : line.id)}
                      className={`flex items-center justify-center gap-2 px-3 py-1.5 rounded-full text-xs border w-full max-w-[120px] ${
                        isActive
                          ? 'btn-primary border-flash-primary'
                          : 'btn-ghost border-flash-border hover:border-flash-primary'
                      }`}
                    >
                      <PenTool className="w-3.5 h-3.5 flex-shrink-0" />
                      <span className="truncate">{isActive ? t("scheme_active") : t("scheme_btn_draw")}</span>
                    </button>
                  </td>
                  <td className="px-4 py-3 whitespace-normal align-middle">
                    <div className="flex flex-wrap items-center gap-1">
                      {line.metadata.formations.map(f => {
                        const tag = formations.find(t => t.id === f);
                        return (
                        <span key={f} className="text-[10px] px-2 py-0.5 rounded-md font-bold uppercase bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 whitespace-nowrap">
                          {tag?.name || f}
                        </span>
                      )})}
                      <button 
                        onClick={(e) => handleOpenTags(e, line.id, "formations")}
                        className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-flash-border/30 hover:bg-emerald-500/50 text-flash-text-muted hover:text-white transition-colors flex-shrink-0"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  </td>
                  <td className="px-4 py-3 whitespace-normal align-middle">
                    <div className="flex flex-wrap items-center gap-1">
                      {line.metadata.styles.map(s => {
                        const tag = styles.find(t => t.id === s);
                        return (
                        <span key={s} className="text-[10px] px-2 py-0.5 rounded-md font-bold uppercase bg-purple-500/20 text-purple-400 border border-purple-500/30 whitespace-nowrap">
                          {tag?.name || s}
                        </span>
                      )})}
                      <button 
                        onClick={(e) => handleOpenTags(e, line.id, "styles")}
                        className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-flash-border/30 hover:bg-purple-500/50 text-flash-text-muted hover:text-white transition-colors flex-shrink-0"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  </td>
                  <td className="px-2 py-3 align-middle text-center">
                    <input 
                      type="number" 
                      min={0}
                      className="w-14 bg-black/30 focus:bg-black border border-flash-border/50 focus:border-flash-primary rounded-lg px-2 py-1.5 text-sm text-center transition-colors outline-none text-white font-bold"
                      placeholder="-"
                      defaultValue={line.metadata?.length || ""}
                      onBlur={(e) => {
                        const val = e.target.value === "" ? "" : Math.max(0, parseInt(e.target.value) || 0).toString();
                        e.target.value = val;
                        if (String(line.metadata?.length || "") !== val) {
                           handleUpdateNumber(line.id, "length", val)
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') e.currentTarget.blur();
                      }}
                    />
                  </td>
                  <td className="px-2 py-3 align-middle text-center">
                    <input 
                      type="number" 
                      min={0}
                      className="w-14 bg-black/30 focus:bg-black border border-flash-border/50 focus:border-flash-primary rounded-lg px-2 py-1.5 text-sm text-center transition-colors outline-none text-white font-bold"
                      placeholder="-"
                      defaultValue={line.metadata?.bolts_count || ""}
                      onBlur={(e) => {
                        const val = e.target.value === "" ? "" : Math.max(0, parseInt(e.target.value) || 0).toString();
                        e.target.value = val;
                        if (String(line.metadata?.bolts_count || "") !== val) {
                           handleUpdateNumber(line.id, "bolts_count", val)
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') e.currentTarget.blur();
                      }}
                    />
                  </td>
                  <td className="px-4 py-3 text-right align-middle">
                    <button
                      onClick={() => setPendingRemoveLineId(line.id)}
                      className="p-1.5 text-flash-text-muted hover:text-red-400 hover:bg-red-400/10 rounded-lg transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              )
            })}
            
            {scheme.lines.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-flash-text-muted italic">
                  {t("scheme_no_routes")}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {isMounted && isAddModalOpen && createPortal(
        <div className="fixed inset-0 z-[var(--z-modal)] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-flash-bg border border-flash-border rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden flex flex-col">
            
            <div className="p-4 border-b border-flash-border/50 flex items-center justify-between bg-black/20">
              <h3 className="font-bold text-lg flex items-center gap-2">
                <Plus className="w-5 h-5 text-flash-primary" />
                {t("scheme_add_route_title")}
              </h3>
              <button 
                onClick={() => setIsAddModalOpen(false)}
                className="p-2 text-flash-text-muted hover:text-white rounded-lg transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="flex flex-col h-full max-h-[70vh]">
              
              <div className="p-4 border-b border-flash-border/50">
                <label className="text-xs font-bold text-flash-text-muted uppercase tracking-wider mb-2 block">{t("scheme_add_existing")}</label>
                <div className="relative">
                  <Search className="w-4 h-4 text-flash-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
                  <input 
                    type="text" 
                    placeholder={t("scheme_search_route")}
                    value={routeSearchQuery}
                    onChange={e => setRouteSearchQuery(e.target.value)}
                    className="w-full bg-black border border-flash-border rounded-xl pl-9 pr-4 py-2 text-sm text-white focus:outline-none focus:border-flash-primary"
                    autoFocus
                  />
                </div>
              </div>

              <div className="overflow-y-auto flex-1 min-h-[150px] max-h-[300px] p-2 bg-black/20">
                {filteredRoutes.length === 0 ? (
                  <div className="p-6 text-center flex flex-col items-center justify-center gap-2">
                    <p className="text-sm text-flash-text-muted italic">{t("scheme_no_routes_to_select")}</p>
                  </div>
                ) : (
                  <div className="flex flex-col gap-1">
                    {filteredRoutes.map(r => (
                      <button
                        key={r.id}
                        onClick={() => {
                          addLine(r.id);
                          setIsAddModalOpen(false);
                          setRouteSearchQuery("");
                        }}
                        className="w-full text-left px-4 py-3 rounded-xl text-sm transition-colors flex items-center justify-between text-white hover:bg-flash-primary/10 hover:text-flash-primary group"
                      >
                        <span className="font-bold">{r.name}</span>
                        <div className="flex items-center gap-3">
                          <span className="font-mono text-xs text-flash-text-muted font-semibold group-hover:text-flash-primary/70">{r.grade}</span>
                          <Plus className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity" />
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="p-4 bg-black/40 border-t border-flash-border/50">
                <label className="text-xs font-bold text-flash-text-muted uppercase tracking-wider mb-3 flex items-center gap-2">
                  <Plus className="w-4 h-4 text-flash-primary" /> {t("scheme_fast_add")}
                </label>
                <div className="flex flex-col gap-3">
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input 
                      type="text" 
                      placeholder={t("scheme_route_name")} 
                      value={fastAddName}
                      onChange={e => setFastAddName(e.target.value)}
                      className="flex-[2] bg-black border border-flash-border/60 hover:border-flash-border rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-flash-primary transition-colors"
                    />
                    <div className="flex gap-2 flex-1">
                      <select
                        value={fastAddGrade}
                        onChange={e => setFastAddGrade(e.target.value)}
                        className="w-1/2 sm:w-20 bg-black border border-flash-border/60 hover:border-flash-border rounded-xl px-2 py-2.5 text-sm text-white focus:outline-none focus:border-flash-primary text-center transition-colors cursor-pointer"
                      >
                        {CLIMBING_GRADES.map(grade => (
                          <option key={grade} value={grade}>
                            {fastAddType === "boulder" ? grade.toUpperCase() : grade}
                          </option>
                        ))}
                      </select>
                      <select
                        value={fastAddType}
                        onChange={(e) => setFastAddType(e.target.value === "boulder" ? "boulder" : "lead")}
                        className="w-1/2 sm:w-28 bg-black border border-flash-border/60 hover:border-flash-border rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-flash-primary transition-colors cursor-pointer"
                      >
                        <option value="lead">{t("scheme_type_lead")}</option>
                        <option value="boulder">{t("scheme_type_boulder")}</option>
                      </select>
                    </div>
                  </div>
                  <button 
                    onClick={handleFastAdd}
                    disabled={isFastAdding || fastAddName.length < 2}
                    className="w-full py-2.5 bg-flash-primary/10 border border-flash-primary/50 text-flash-primary hover:bg-flash-primary hover:text-black hover:border-flash-primary disabled:opacity-50 disabled:bg-transparent disabled:border-flash-border disabled:text-flash-text-muted disabled:hover:bg-transparent disabled:hover:text-flash-text-muted disabled:cursor-not-allowed rounded-xl font-bold transition-all text-sm flex items-center justify-center gap-2"
                  >
                    {isFastAdding ? <Loader2 className="w-5 h-5 animate-spin" /> : <><Plus className="w-4 h-4" /> {t("scheme_btn_create")}</>}
                  </button>
                </div>
              </div>

            </div>
          </div>
        </div>,
        document.body
      )}

      {isMounted && openTagsPopover && createPortal(
        <>
          <div className="fixed inset-0 z-[var(--z-modal)]" onClick={() => setOpenTagsPopover(null)} />
          <div
            className="fixed z-[calc(var(--z-modal)+1)] p-3 bg-[#111] border border-flash-border rounded-xl shadow-2xl min-w-[200px] max-w-[250px] animate-in fade-in duration-100"
            style={{ top: openTagsPopover.top, left: openTagsPopover.left, boxShadow: '0 10px 40px rgba(0,0,0,0.8)' }}
          >
            <div className="flex justify-between items-center mb-2">
              <span className="text-[10px] font-bold text-flash-text-muted uppercase tracking-wider">
                {openTagsPopover.type === "formations" ? t("scheme_formations") : t("scheme_style")}
              </span>
              <button onClick={() => setOpenTagsPopover(null)} className="text-flash-text-muted hover:text-white">
                <X className="w-3 h-3" />
              </button>
            </div>
            <div className="flex flex-wrap gap-1">
              {(openTagsPopover.type === "formations" ? formations : styles).map(item => {
                const line = scheme.lines.find(l => l.id === openTagsPopover.lineId);
                if (!line) return null;
                const hasItem = (line.metadata[openTagsPopover.type] as string[]).includes(item.id);
                const isFormations = openTagsPopover.type === "formations";
                
                return (
                  <button
                    key={item.id}
                    onClick={() => toggleMetadata(line.id, openTagsPopover.type, item.id)}
                    className={`text-[10px] px-2 py-0.5 rounded-md font-bold uppercase transition-colors border ${
                      hasItem 
                        ? (isFormations ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' : 'bg-purple-500/20 text-purple-400 border-purple-500/30') 
                        : 'bg-transparent text-flash-text-muted border-flash-border/50 hover:border-flash-border'
                    }`}
                  >
                    {item.name}
                  </button>
                )
              })}
            </div>
          </div>
        </>,
        document.body
      )}

      <ConfirmModal
        isOpen={pendingRemoveLineId !== null}
        title={t("scheme_confirm_delete_title")}
        message={t("scheme_confirm_delete")}
        confirmLabel={t("confirm_delete")}
        cancelLabel={t("confirm_cancel")}
        onConfirm={() => pendingRemoveLineId && removeLine(pendingRemoveLineId)}
        onCancel={() => setPendingRemoveLineId(null)}
      />
    </div>
  );
}
