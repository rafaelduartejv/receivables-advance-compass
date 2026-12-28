import { useState } from 'react';
import { FileText, CheckCircle2, ShieldCheck, Clock } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { SignaturePad } from './signature-pad';
import { money } from '@/lib/demo';

export function AntecipacaoContrato({
  open,
  onOpenChange,
  onSign,
  receivable,
  value,
  rate,
  net,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSign: (signed: boolean) => void;
  receivable?: { id: string; company: string; value: number; due: string };
  value: number;
  rate: number;
  net: number;
}) {
  const [signed, setSigned] = useState(false);

  if (!receivable) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[700px]">
        <DialogTitle>Contrato de Antecipação de Recebível</DialogTitle>
        <DialogDescription>
          Leia e assine eletronicamente o contrato antes de confirmar a operação.
        </DialogDescription>

        <div className="contrato">
          <p><strong>1. Partes</strong></p>
          <p>Cedente: {receivable.company} · Recebível: {receivable.id} · Vencimento: {receivable.due}</p>
          <p><strong>2. Valores</strong></p>
          <p>Valor nominal: {money(receivable.value)} · Taxa: {rate}% a.m. · Valor líquido: {money(net)}</p>
          <p><strong>3. Declaração</strong></p>
          <p>O cedente declara ser titular do recebível e autoriza a antecipação sob as condições acima.</p>
        </div>

        <div className="assinatura-box mt-6">
          <Label>Assinatura digital do cedente</Label>
          <SignaturePad onSign={dataUrl => {
            setSigned(true);
            onSign(true);
          }} />
          {signed && (
            <p className="assinatura-ok"><CheckCircle2 size={14} /> Contrato assinado digitalmente.</p>
          )}
        </div>

        <div className="dialog-actions" style={{ justifyContent: 'flex-end', gap: 10 }}>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button disabled={!signed} onClick={() => onOpenChange(false)}>
            {signed ? (
              <> <ShieldCheck size={14} className="mr-2" /> Contrato assinado · Avançar </>
            ) : (
              <> <Clock size={14} className="mr-2" /> Assine o contrato para avançar </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );

}
