import { createPortal } from 'react-dom';
import type { CSSProperties } from 'react';
import { Printer } from 'lucide-react';
import { Modal } from '@/components/Modal';
import { dateLong, money } from '@/lib/format';
import type { Contact, Settings, Transaction } from '@/lib/types';

interface BillPrintModalProps {
  transaction: Transaction | null;
  settings: Settings;
  customer?: Contact;
  linkedPaidAmount?: number;
  onClose: () => void;
}

export function BillPrintModal({ transaction, settings, customer, linkedPaidAmount = 0, onClose }: BillPrintModalProps) {
  if (!transaction) return null;
  const design = settings.billPrint;
  const paperWidth = design.paperSize === '58mm' ? 58 : design.paperSize === '80mm' ? 80 : design.paperSize === 'A4' ? 210 : design.customWidthMm;
  const safeLogo = /^data:image\/(png|jpeg|webp|gif);base64,/.test(design.logoDataUrl) && design.logoDataUrl.length <= 200_000
    ? design.logoDataUrl : '';
  const paid = Math.max(0, Math.min(transaction.amount, (transaction.paidAmount || 0) + linkedPaidAmount));
  const due = Math.max(0, transaction.amount - paid);
  const reference = transaction.billNumber || `${design.receiptPrefix || 'BILL'}-${String(transaction.id).padStart(6, '0')}`;
  const date = dateLong(transaction.date, settings.calendar);
  const totalSubtotal = transaction.subtotal ?? transaction.amount + (transaction.discountAmount || 0);
  const itemDiscountFactor = totalSubtotal > 0 ? transaction.amount / totalSubtotal : 1;

  const print = () => {
    document.body.classList.add('bill-print-active');
    window.requestAnimationFrame(() => {
      window.print();
      window.setTimeout(() => document.body.classList.remove('bill-print-active'), 250);
    });
  };

  return <>
    <Modal open={!!transaction} onClose={onClose} title="Bill preview" width="max-w-lg">
      <div className="bg-[#f6f7f4] p-4 sm:p-6">
        <div className="mb-3 flex items-center justify-between gap-3">
          <p className="text-xs text-muted">Preview at the selected paper width.</p>
          <button type="button" className="btn-primary shrink-0" onClick={print}><Printer size={15} /> Print bill</button>
        </div>
        <div className="overflow-x-auto rounded-xl border border-line bg-white p-3 shadow-sm">
          <BillContents transaction={transaction} settings={settings} customer={customer} safeLogo={safeLogo} paperWidth={paperWidth} reference={reference} date={date} paid={paid} due={due} totalSubtotal={totalSubtotal} itemDiscountFactor={itemDiscountFactor} />
        </div>
      </div>
    </Modal>
    {createPortal(
      <div className="bill-print-portal" aria-hidden="true">
        <style>{`@page { size: ${design.paperSize === 'A4' ? 'A4' : `${paperWidth}mm auto`}; margin: ${design.paperSize === 'A4' ? '12mm' : '2mm'}; }`}</style>
        <BillContents transaction={transaction} settings={settings} customer={customer} safeLogo={safeLogo} paperWidth={paperWidth} reference={reference} date={date} paid={paid} due={due} totalSubtotal={totalSubtotal} itemDiscountFactor={itemDiscountFactor} printSurface />
      </div>, document.body,
    )}
  </>;
}

function BillContents({
  transaction, settings, customer, safeLogo, paperWidth, reference, date, paid, due, totalSubtotal, itemDiscountFactor, printSurface = false,
}: {
  transaction: Transaction; settings: Settings; customer?: Contact; safeLogo: string; paperWidth: number;
  reference: string; date: string; paid: number; due: number; totalSubtotal: number; itemDiscountFactor: number; printSurface?: boolean;
}) {
  const design = settings.billPrint;
  const headingAlign = design.headerAlignment === 'center' ? 'center' : 'left';
  return <article
    className={`bill-print-sheet mx-auto bg-white text-[#1f3029] ${printSurface ? 'bill-print-actual' : 'bill-print-preview'}`}
    style={{ width: design.paperSize === 'A4' ? '100%' : `${paperWidth - 4}mm`, maxWidth: '100%', padding: design.paperSize === 'A4' ? '8mm' : '1mm', fontFamily: 'Arial, sans-serif', fontSize: design.paperSize === '58mm' ? 11 : 12, lineHeight: 1.45 } as CSSProperties}
  >
    <header style={{ textAlign: headingAlign, borderBottom: `1px solid ${design.accentColor}`, paddingBottom: 10, marginBottom: 10 }}>
      {safeLogo && <img src={safeLogo} alt="" style={{ display: 'block', objectFit: 'contain', maxWidth: '42mm', maxHeight: '18mm', margin: design.headerAlignment === 'center' ? '0 auto 7px' : '0 0 7px' }} />}
      <h1 style={{ color: design.accentColor, fontSize: design.paperSize === '58mm' ? 17 : 20, fontWeight: 700, margin: 0 }}>{settings.businessName}</h1>
      {design.showBusinessType && settings.businessType && <div>{settings.businessType}</div>}
      {design.showAddress && settings.businessAddress && <div style={{ whiteSpace: 'pre-wrap' }}>{settings.businessAddress}</div>}
      {design.showPhone && settings.businessPhone && <div>{settings.businessPhone}</div>}
      {design.showEmail && settings.ownerEmail && <div>{settings.ownerEmail}</div>}
    </header>
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}><b>SALE RECEIPT</b><span>{reference}</span></div>
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginBottom: 8, color: '#59645e' }}><span>{date}</span><span>{transaction.status}</span></div>
    {design.showCustomer && <div style={{ borderTop: '1px dashed #b9c2bb', paddingTop: 7, marginBottom: 7 }}><b>Customer:</b> {customer?.name || transaction.name || 'Walk-in customer'}{customer?.phone ? ` · ${customer.phone}` : ''}</div>}
    <table style={{ width: '100%', borderCollapse: 'collapse', margin: '6px 0 9px' }}>
      <thead><tr style={{ borderBottom: '1px solid #cbd2cc', color: '#59645e' }}><th style={{ textAlign: 'left', padding: '4px 0' }}>Item</th><th style={{ textAlign: 'right', padding: '4px 0' }}>Qty</th><th style={{ textAlign: 'right', padding: '4px 0' }}>Amount</th></tr></thead>
      <tbody>{transaction.lineItems?.length ? transaction.lineItems.map((line, index) => <tr key={`${line.itemId}-${index}`} style={{ borderBottom: '1px dotted #e2e6e2' }}>
        <td style={{ padding: '5px 3px 5px 0', overflowWrap: 'anywhere' }}>{line.name}<div style={{ color: '#657168', fontSize: '0.9em' }}>{money(itemDiscountFactor ? line.unitPrice / itemDiscountFactor : line.unitPrice, settings.currency)} / {line.unit || 'pcs'}</div></td>
        <td style={{ textAlign: 'right', padding: '5px 3px', whiteSpace: 'nowrap' }}>{line.quantity} {line.unit || 'pcs'}</td>
        <td style={{ textAlign: 'right', padding: '5px 0', whiteSpace: 'nowrap' }}>{money(line.quantity * line.unitPrice / (itemDiscountFactor || 1), settings.currency)}</td>
      </tr>) : <tr><td colSpan={3} style={{ padding: '8px 0', color: '#657168' }}>Item details were not saved for this older sale.</td></tr>}</tbody>
    </table>
    <div style={{ borderTop: '1px dashed #b9c2bb', paddingTop: 7 }}>
      {design.showDiscount && (transaction.discountAmount || 0) > 0 && <><div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Subtotal</span><span>{money(totalSubtotal, settings.currency)}</span></div><div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Discount</span><span>− {money(transaction.discountAmount || 0, settings.currency)}</span></div></>}
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '1.12em', fontWeight: 700, color: design.accentColor, marginTop: 4 }}><span>Total</span><span>{money(transaction.amount, settings.currency)}</span></div>
      {design.showPaymentStatus && <><div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}><span>Paid</span><span>{money(paid, settings.currency)}</span></div>{due > 0 && <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}><span>Due</span><span>{money(due, settings.currency)}</span></div>}</>}
    </div>
    {design.footerNote.trim() && <footer style={{ borderTop: '1px dashed #b9c2bb', marginTop: 10, paddingTop: 8, textAlign: 'center', whiteSpace: 'pre-wrap', color: '#59645e' }}>{design.footerNote}</footer>}
  </article>;
}
