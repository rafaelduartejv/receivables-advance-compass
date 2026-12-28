import { useState, useRef, useCallback } from 'react';
import { Undo, RefreshCw } from 'lucide-react';

export function SignaturePad({ onSign }: { onSign: (dataUrl: string) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isSigned, setIsSigned] = useState(false);
  const [drawing, setDrawing] = useState(false);

  const clear = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setIsSigned(false);
  }, []);

  const start = useCallback(() => setDrawing(true), []);
  const stop = useCallback(() => setDrawing(false), []);

  const draw = useCallback(
    (e: MouseEvent | TouchEvent) => {
      if (!drawing) return;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
      const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x, y);
      setIsSigned(true);
    },
    [drawing],
  );

  return (
    <div className="signature-panel">
      <div className="signature-toolbar">
        <button className="btn btn-outline" onClick={clear} disabled={!isSigned}>
          <Undo size={16} /> Limpar
        </button>
        <button className="btn btn-outline" onClick={clear}>
          <RefreshCw size={16} /> Novo
        </button>
      </div>
      <canvas
        ref={canvasRef}
        className="signature-canvas"
        width={400}
        height={200}
        onMouseDown={start}
        onMouseUp={stop}
        onMouseMove={draw}
        onTouchStart={start}
        onTouchEnd={stop}
        onTouchMove={e => { e.preventDefault(); draw(e); }}
      />
      <div className="signature-actions">
        <button
          className="btn btn-primary"
          onClick={() => {
            const canvas = canvasRef.current;
            if (!canvas) return;
            onSign(canvas.toDataURL('image/png'));
          }}
          disabled={!isSigned}
        >
          Confirmar assinatura
        </button>
      </div>
    </div>
  );
}
