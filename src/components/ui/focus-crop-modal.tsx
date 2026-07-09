"use client";

import React from 'react';

type FocusCropModalProps = {
  isOpen: boolean;
  imageUrl: string;
  initialFocalX?: number; // 0..1
  initialFocalY?: number; // 0..1
  targetAspect?: number;  // width / height ratio of the viewport box
  onClose: () => void;
  onSave: (focalX: number, focalY: number) => void;
  overlayAlpha?: number; // optional readability overlay (0..1)
  gradientClassName?: string; // optional gradient overlay class
  overlayChildren?: React.ReactNode; // optional overlay content (e.g., names/date) rendered above image
  toolbar?: React.ReactNode; // optional controls rendered in header (e.g., device toggle)
  previewFrames?: Array<{ label: string; aspect: number; focalX: number; focalY: number }>; // read-only previews
  showAnchors?: boolean; // render built-in anchor controls (top/center/bottom & left/center/right)
};

// Lightweight drag-to-position overlay for selecting the focal area.
export function FocusCropModal({ isOpen, imageUrl, initialFocalX = 0.5, initialFocalY = 0.5, targetAspect = 16 / 9, onClose, onSave, overlayAlpha, gradientClassName, overlayChildren, toolbar, previewFrames, showAnchors = false }: FocusCropModalProps) {
  const wrapRef = React.useRef<HTMLDivElement | null>(null);
  const [height, setHeight] = React.useState<number>(360);
  // Object-position as percentages (0..1)
  const [px, setPx] = React.useState<number>(initialFocalX);
  const [py, setPy] = React.useState<number>(initialFocalY);
  const [dragging, setDragging] = React.useState(false);
  const last = React.useRef<{ x: number; y: number } | null>(null);

  // Keep local state in sync when opening with different initial values
  React.useEffect(() => { if (isOpen) { setPx(initialFocalX); setPy(initialFocalY); } }, [isOpen, initialFocalX, initialFocalY]);

  const recalc = React.useCallback(() => {
    const el = wrapRef.current; if (!el) return;
    const W = el.clientWidth || 0;
    if (!W) return;
    // Make viewport height respect target aspect to mimic the preview box
    const desired = W / targetAspect;
    const maxH = Math.min(window.innerHeight * 0.7, 640);
    setHeight(Math.max(240, Math.min(desired, maxH)));
  }, [targetAspect]);

  React.useEffect(() => {
    if (!isOpen) return;
    recalc();
    const ro = new ResizeObserver(() => recalc());
    if (wrapRef.current) ro.observe(wrapRef.current);
    const onEsc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onEsc);
    // Lock background scroll/touch while modal is open (mobile-friendly)
    const prevOverflow = document.body.style.overflow;
    const prevTouchAction = (document.body.style as unknown as { touchAction?: string }).touchAction || '';
    document.body.style.overflow = 'hidden';
    (document.body.style as unknown as { touchAction?: string }).touchAction = 'none';
    return () => { try { ro.disconnect(); } catch {}; window.removeEventListener('keydown', onEsc); document.body.style.overflow = prevOverflow;
      (document.body.style as unknown as { touchAction?: string }).touchAction = prevTouchAction || ''; };
  }, [isOpen, recalc, onClose]);

  const onPointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    setDragging(true);
    last.current = { x: e.clientX, y: e.clientY };
    (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragging || !last.current) return;
    const dx = e.clientX - last.current.x;
    const dy = e.clientY - last.current.y;
    last.current = { x: e.clientX, y: e.clientY };
    const el = wrapRef.current; if (!el) return;
    const rect = el.getBoundingClientRect();
    // Convert pixel delta into percentage deltas relative to viewport
    const dpx = dx / rect.width;
    const dpy = dy / rect.height;
    // Dragging the image should move the visible area opposite to pointer
    setPx(v => Math.max(0, Math.min(1, v + dpx)));
    setPy(v => Math.max(0, Math.min(1, v + dpy)));
  };
  const onPointerUp = (e: React.PointerEvent) => {
    setDragging(false);
    last.current = null;
    try { (e.currentTarget as HTMLDivElement).releasePointerCapture(e.pointerId); } catch {}
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 overscroll-contain" style={{ touchAction: 'none' }}>
      <div className="w-full max-w-4xl rounded-2xl bg-white shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-200 flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-gray-900">Kies uitsnede</h2>
          <div className="flex items-center gap-2">
            {showAnchors && (
              <div className="hidden sm:flex items-center gap-2 text-xs">
                <div className="inline-flex items-center gap-1 rounded-full bg-gray-100 p-1">
                  {['Links','Midden','Rechts'].map((label, i) => (
                    <button key={label} onClick={() => setPx(i === 0 ? 0 : i === 1 ? 0.5 : 1)} className={`px-2 py-1 rounded-full ${ (i===0&&px<=0.01) || (i===1&&Math.abs(px-0.5)<0.01) || (i===2&&px>=0.99) ? 'bg-white shadow text-gray-900' : 'text-gray-600 hover:text-gray-900'}`}>{label}</button>
                  ))}
                </div>
                <div className="inline-flex items-center gap-1 rounded-full bg-gray-100 p-1">
                  {['Boven','Midden','Onder'].map((label, i) => (
                    <button key={label} onClick={() => setPy(i === 0 ? 0 : i === 1 ? 0.5 : 1)} className={`px-2 py-1 rounded-full ${ (i===0&&py<=0.01) || (i===1&&Math.abs(py-0.5)<0.01) || (i===2&&py>=0.99) ? 'bg-white shadow text-gray-900' : 'text-gray-600 hover:text-gray-900'}`}>{label}</button>
                  ))}
                </div>
              </div>
            )}
            {toolbar}
            <button onClick={onClose} className="text-gray-500 hover:text-gray-700">Sluiten</button>
          </div>
        </div>
        <div className="p-4">
          <div ref={wrapRef} className="relative w-full select-none" style={{ height, overscrollBehavior: 'contain' as React.CSSProperties['overscrollBehavior'] }}>
            {/* Viewport frame */}
            <div className="absolute inset-0 ring-2 ring-gray-300 pointer-events-none" />
            {/* Background image with cover to mirror preview */}
            <div
              className="absolute inset-0 cursor-move"
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              style={{
                backgroundImage: `url(${imageUrl})`,
                backgroundRepeat: 'no-repeat',
                backgroundSize: 'cover',
                backgroundPosition: `${(px * 100).toFixed(2)}% ${(py * 100).toFixed(2)}%`,
                touchAction: 'none',
              }}
              aria-label="Versleep om de uitsnede te bepalen"
              title="Versleep om de uitsnede te bepalen"
            />
            {typeof overlayAlpha === 'number' && (
              <div className="absolute inset-0 pointer-events-none" style={{ backgroundColor: `rgba(0,0,0,${Math.max(0, Math.min(1, overlayAlpha))})` }} />
            )}
            {gradientClassName && (
              <div className={`absolute inset-0 pointer-events-none ${gradientClassName}`} />
            )}
            {overlayChildren && (
              <div className="absolute inset-0 pointer-events-none">
                {overlayChildren}
              </div>
            )}
          </div>
          {previewFrames && previewFrames.length > 0 && (
            <div className="mt-4">
              <div className="text-xs font-medium text-gray-600 mb-2">Voorbeeld</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {previewFrames.map((f, idx) => {
                  const ratioPct = 100 / Math.max(0.0001, f.aspect);
                  const device = f.label.toLowerCase();
                  const frameClass = device.includes('desktop')
                    ? 'bg-white border border-gray-300 rounded-md shadow-sm p-2'
                    : device.includes('tablet')
                      ? 'bg-white border-2 border-gray-300 rounded-2xl shadow-sm p-2'
                      : 'bg-white border-2 border-gray-300 rounded-[1.75rem] shadow-sm p-2';
                  return (
                  <div key={idx} className={frameClass}>
                    {/* Screen area with maintained aspect ratio */}
                    <div className="relative w-full overflow-hidden rounded-md" style={{ paddingTop: `${ratioPct}%` }}>
                      <div
                        className="absolute inset-0"
                        style={{
                          backgroundImage: `url(${imageUrl})`,
                          backgroundRepeat: 'no-repeat',
                          backgroundSize: 'cover',
                          // Use live focal while dragging for interactive previews
                          backgroundPosition: `${(px * 100).toFixed(2)}% ${(py * 100).toFixed(2)}%`,
                        }}
                      />
                        {typeof overlayAlpha === 'number' && (
                          <div className="absolute inset-0" style={{ backgroundColor: `rgba(0,0,0,${Math.max(0, Math.min(1, overlayAlpha))})` }} />
                        )}
                        {gradientClassName && <div className={`absolute inset-0 ${gradientClassName}`} />}
                        {/* Intentionally hide overlayChildren in previews to keep image visible */}
                      </div>
                      {/* Simple stand for desktop look */}
                      {device.includes('desktop') && (
                        <div className="mx-auto mt-1 h-1.5 w-14 rounded bg-gray-300" />
                      )}
                      <div className="px-2 pt-1 text-center text-xs text-gray-600">{f.label}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          <p className="mt-3 text-xs text-gray-600">Versleep de afbeelding of gebruik de ankers om te bepalen welk deel zichtbaar is op alle apparaten. Het beeld wordt passend gevuld; randen kunnen per apparaat iets afwijken.</p>
        </div>
        <div className="px-5 py-4 border-t border-gray-200 flex items-center justify-end gap-3">
          <button onClick={onClose} className="rounded-full border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-800 hover:bg-gray-50">Annuleren</button>
          <button
            onClick={() => onSave(px, py)}
            className="rounded-full bg-[#5E3C44] px-5 py-2 text-sm font-semibold text-white hover:bg-[#4A2D35]"
          >
            Opslaan
          </button>
        </div>
      </div>
    </div>
  );
}
