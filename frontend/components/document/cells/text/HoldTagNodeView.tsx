import { NodeViewWrapper, type NodeViewProps } from '@tiptap/react';
import React, { useMemo, useState, useEffect } from 'react';
import type { HoldTagOptions } from './HoldTagExtension';
import { isSchemeSection, schemeHolds, schemeLines } from './suggestion';

export const HoldTagNodeView = (props: NodeViewProps) => {
  const { node } = props;
  const { holdId, displayName } = node.attrs;

  // Tiptap types an extension's option bag as `any` once it reaches a node view, so
  // this is where the shape declared on HoldTagExtension has to be re-stated.
  const options = props.extension.options as HoldTagOptions;

  const [allSections, setAllSections] = useState(options.getAllSections() || []);

  useEffect(() => {
    if (options.subscribeToSections) {
      // The cell publishes its `allSections` prop as-is, and that prop is optional —
      // handing undefined straight to setState would blow up the next render.
      const unsubscribe = options.subscribeToSections((sections) => setAllSections(sections ?? []));
      return () => unsubscribe();
    }
  }, [options]);

  const exists = useMemo(() => {
    return allSections.filter(isSchemeSection).some((s) => {
      const holds = schemeHolds(s.data);
      if (holds) return holds.some((h) => h.id === holdId);
      const lines = schemeLines(s.data);
      if (lines) return lines.some((l) => l.id === holdId);
      return false;
    });
  }, [allSections, holdId]);

  const baseClasses = "inline-flex items-center gap-1 mx-1 rounded whitespace-nowrap overflow-hidden leading-none relative group/holdtag align-middle";

  const activeClasses = "bg-flash-primary/10 border border-flash-primary/30";
  const inactiveClasses = "bg-white/5 border border-white/10 opacity-50 grayscale line-through";

  const prefixBg = exists ? "bg-flash-primary text-black" : "bg-white/20 text-white/70";
  return (
    <NodeViewWrapper as="span" className={`${baseClasses} ${exists ? activeClasses : inactiveClasses}`}>
      <span className={`px-1.5 py-0.5 text-xs font-bold uppercase ${prefixBg} select-none`} contentEditable={false}>
        {displayName}
      </span>
    </NodeViewWrapper>
  );
};
