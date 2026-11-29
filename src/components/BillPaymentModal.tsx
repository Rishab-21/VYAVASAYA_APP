import { useEffect, useMemo, useState } from 'react';
import { Badge, SummaryBox } from '@/components/ui';
import { Field, Modal } from '@/components/Modal';
import { useStore } from '@/lib/store';
import { dateLong, money, roundMoney } from '@/lib/format';
import { Search, WalletCards } from 'lucide-react';

export function BillPaymentModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data, recordBillPayment, toast } = useStore();
  const [query, setQuery] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [accountId, setAccountId] = useState('');
  const currency = data.settings.currency;
  const sale = useMemo(() => {
    const number = query.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
    return number ? data.transactions.find((transaction) => {
      if (transaction.type !== 'Sale') return false;
      const billDigits = /\d+$/.exec(transaction.billNumber || '')?.[0]?.replace(/^0+(?=\d)/, '');
      return billDigits === number;
    }) : undefined;
  }, [data.transactions, query]);
  const linkedPayments = useMemo(() => sale ? data.transactions
    .filter((transaction) => transaction.type === 'Payment in' && transaction.appliesToTransactionId === sale.id)
    .reduce((sum, transaction) => sum + Number(transaction.amount || 0), 0) : 0, [data.transactions, sale]);
  const paidSoFar = sale ? roundMoney(sale.paidAmount + linkedPayments) : 0;
  const remaining = sale ? roundMoney(Math.max(0, sale.amount - paidSoFar)) : 0;
  const amount = amountInput.trim() ? Number(amountInput) : remaining;
  const invalidAmount = !Number.isFinite(amount) || amount <= 0 || amount > remaining;

  useEffect(() => {
    setAmountInput(remaining > 0 ? String(remaining) : '');
  }, [sale?.id, remaining]);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setAmountInput('');
    const preferred = data.accounts.find((account) => account.type === 'Cash') || data.accounts[0];
    setAccountId(String(preferred?.id || ''));
  }, [open, data.accounts]);

  const collect = (event: React.FormEvent) => {
    event.preventDefault();
    if (!sale || invalidAmount || !accountId) return;
    const fullyPaid = Math.abs(amount - remaining) < 0.005;
    const result = recordBillPayment(sale.id, Number(accountId), amount);
    if (!result.ok) { toast(result.error || 'Could not record this payment'); return; }
    toast(fullyPaid ? `Payment saved; ${sale.billNumber} is fully paid` : `Payment saved; ${money(roundMoney(remaining - amount), currency)} remains on ${sale.billNumber}`);
    onClose();
  };

  const account = data.accounts.find((entry) => String(entry.id) === accountId);
  const customer = sale?.contactId ? data.contacts.find((entry) => entry.id === sale.contactId) : null;

  return <Modal open={open} onClose={onClose} title="Find a bill and record payment" width="max-w-xl">
    <form onSubmit={collect} className="space-y-4 p-5">
      <Field label="Bill number digits">
        <div className="relative"><Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input autoFocus className="field-input pl-9" inputMode="numeric" value={query} onChange={(event) => setQuery(event.target.value.replace(/\D/g, ''))} placeholder="e.g. 000015" /></div>
        <p className="mt-1 text-[10px] text-muted">Enter only the digits after the prefix, such as 000015.</p>
      </Field>
      {!query.trim() ? <p className="rounded-lg bg-[#f7f8f5] p-3 text-xs leading-relaxed text-muted">Enter the bill number to find the saved sale and its remaining balance.</p>
        : !sale ? <p className="rounded-lg border border-[#f0d4cf] bg-[#fff8f6] p-3 text-xs text-[#963f32]">No sale matches that bill number. Check the number and try again.</p>
          : <>
            <div className="rounded-xl border border-line bg-[#f8faf7] p-4">
              <div className="mb-3 flex items-start justify-between gap-3"><div><div className="text-xs font-bold text-brand">{sale.billNumber}</div><div className="mt-1 text-sm font-bold text-ink">{customer?.name || sale.name}</div><div className="mt-0.5 text-xs text-muted">{dateLong(sale.date, data.settings.calendar)}{customer?.phone ? ` · ${customer.phone}` : ''}</div></div><Badge tone={remaining > 0 ? 'amber' : 'green'}>{remaining > 0 ? 'Payment due' : 'Paid'}</Badge></div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3"><SummaryBox label="Bill total" value={money(sale.amount, currency)} /><SummaryBox label="Paid so far" value={money(paidSoFar, currency)} /><SummaryBox label="Remaining" value={money(remaining, currency)} /></div>
              {sale.lineItems?.length ? <div className="mt-3 border-t border-line pt-2 text-xs text-muted">{sale.lineItems.map((line, index) => <div key={`${line.itemId}-${index}`} className="flex justify-between gap-3 py-1"><span>{line.quantity} {line.unit || 'pcs'} · {line.name}</span><span className="shrink-0">{money(line.quantity * line.unitPrice, currency)}</span></div>)}</div> : null}
            </div>
            {remaining > 0 ? <>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Payment received now"><input className="field-input" type="number" min="0.01" max={remaining} step="0.01" value={amountInput} onChange={(event) => setAmountInput(event.target.value)} /></Field>
                <Field label="Deposit into account"><select className="field-select" value={accountId} onChange={(event) => setAccountId(event.target.value)}><option value="">Choose an account</option>{data.accounts.map((entry) => <option key={entry.id} value={entry.id}>{entry.name} · {entry.type}</option>)}</select></Field>
              </div>
              {invalidAmount && <p className="text-xs font-semibold text-danger">Enter an amount from zero up to the remaining balance.</p>}
              {!account && <p className="text-xs text-muted"><WalletCards size={14} className="mr-1 inline" />Add or select a cash, bank, or wallet account to record where the money was received.</p>}
              <div className="flex justify-end gap-2 border-t border-line pt-3"><button type="button" className="btn-secondary" onClick={onClose}>Cancel</button><button type="submit" className="btn-primary" disabled={invalidAmount || !accountId}>{Math.abs(amount - remaining) < 0.005 ? 'Record full payment' : 'Record payment'}</button></div>
            </> : <div className="rounded-lg bg-[#edf5ef] p-3 text-xs font-semibold text-[#23633e]">This bill is fully paid. Its payment history is saved in Transactions.</div>}
          </>}
    </form>
  </Modal>;
}
