import React, { createContext, useContext, useMemo, useReducer } from 'react';
import { AnnotationAction, AnnotationState, annotationReducer, emptyAnnotations } from './reducer';

type Value = { state: AnnotationState; dispatch: React.Dispatch<AnnotationAction> };
const Ctx = createContext<Value | null>(null);

export function AnnotationsProvider({ children, initial = emptyAnnotations }: { children: React.ReactNode; initial?: AnnotationState }) {
  const [state, dispatch] = useReducer(annotationReducer, initial);
  const value = useMemo(() => ({ state, dispatch }), [state]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAnnotations(): Value {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAnnotations must be used inside AnnotationsProvider');
  return v;
}
