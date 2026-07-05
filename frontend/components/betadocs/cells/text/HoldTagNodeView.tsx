import { NodeViewWrapper, NodeViewContent } from '@tiptap/react';
import React, { useMemo, useState, useEffect } from 'react';

export const HoldTagNodeView = (props: any) => {
  const { node, editor } = props;
  const { holdId, displayName } = node.attrs;
  
  const [allSections, setAllSections] = useState(props.extension.options.getAllSections() || []);
  
  useEffect(() => {
    if (props.extension.options.subscribeToSections) {
      const unsubscribe = props.extension.options.subscribeToSections(setAllSections);
      return () => unsubscribe();
    }
  }, [props.extension.options]);
  
  const exists = useMemo(() => {
    return allSections.some((s: any) => {
      if (s.type === 'scheme') {
        if (s.data.holds) {
          return s.data.holds.some((h: any) => h.id === holdId);
        }
        if (s.data.lines) {
          return s.data.lines.some((l: any) => l.id === holdId);
        }
      }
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
