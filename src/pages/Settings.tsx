import { useState, useRef } from 'react';
import { useStore } from '@/lib/store';
import { PageHead, Panel, Callout } from '@/components/ui';
import { ConfirmDialog } from '@/components/Modal';
import { Field } from '@/components/Modal';
import { useAuth } from '@/lib/auth';
import { Download, Upload, RotateCcw, Save, Globe, FileText, Database, UserRound, Printer, Image as ImageIcon } from 'lucide-react';
import { downloadFile, money } from '@/lib/format';
import { compressItemPhoto } from '@/lib/image';
import type { BillPrintSettings, Country, Currency } from '@/lib/types';

export function Settings() {
  const { data, updateSettings, resetDemo, importBackup, exportBackup, toast } = useStore();
  const { user } = useAuth();
  const s = data.settings;
  const [businessName, setBusinessName] = useState(s.businessName);
  const [businessType, setBusinessType] = useState(s.businessType || '');
  const [owner, setOwner] = useState(s.owner);
  const [ownerEmail, setOwnerEmail] = useState(s.ownerEmail || '');
  const [dateOfBirth, setDateOfBirth] = useState(s.dateOfBirth || '');
  const [permanentAddress, setPermanentAddress] = useState(s.permanentAddress || '');
  const [temporaryAddress, setTemporaryAddress] = useState(s.temporaryAddress || '');
  const [country, setCountry] = useState<Country>(s.country);
  const [currency, setCurrency] = useState<Currency>(s.currency);
  const [calendar, setCalendar] = useState(s.calendar);
  const [invoicePrefix, setInvoicePrefix] = useState(s.invoicePrefix);
  const [fiscalYear, setFiscalYear] = useState(s.fiscalYear);
  const [businessPhone, setBusinessPhone] = useState(s.businessPhone || '');
  const [businessAddress, setBusinessAddress] = useState(s.businessAddress || '');
  const [billPrint, setBillPrint] = useState<BillPrintSettings>(s.billPrint);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const designRef = useRef<HTMLInputElement>(null);
  const logoRef = useRef<HTMLInputElement>(null);

  const save = () => {
    updateSettings({
      businessName: businessName.trim() || s.businessName,
      businessType,
      businessPhone: businessPhone.trim(),
      businessAddress: businessAddress.trim(),
      owner: owner.trim() || s.owner,
      ownerEmail: ownerEmail.trim(),
      dateOfBirth,
      permanentAddress: permanentAddress.trim(),
      temporaryAddress: temporaryAddress.trim(),
      country, currency, calendar,
      invoicePrefix: invoicePrefix.trim() || 'INV',
      fiscalYear: fiscalYear.trim(),
      billPrint,
    });
    toast('Business settings saved');
  };

  const backup = () => {
    downloadFile(exportBackup(), 'vyavasya-backup.json', 'application/json');
    toast('Backup downloaded');
  };

  const restore = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ok = importBackup(String(reader.result));
      if (ok) { toast('Backup restored'); } else { toast('That backup file could not be read'); }
    };
    reader.readAsText(f);
    e.target.value = '';
  };

  const exportBillDesign = () => {
    downloadFile(JSON.stringify({ format: 'vyavasya-bill-design', version: 1, settings: billPrint }, null, 2), 'vyavasya-bill-design.json', 'application/json');
    toast('Bill design exported');
  };

  const importBillDesign = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 250_000) { toast('Bill design files must be smaller than 250 KB.'); e.target.value = ''; return; }
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result)) as { format?: string; version?: number; settings?: Partial<BillPrintSettings> };
        const value = data.settings;
        if (data.format !== 'vyavasya-bill-design' || data.version !== 1 || !value) throw new Error();
        const allowedKeys = ['paperSize', 'customWidthMm', 'receiptPrefix', 'logoDataUrl', 'headerAlignment', 'accentColor', 'showBusinessType', 'showAddress', 'showPhone', 'showEmail', 'showCustomer', 'showPaymentStatus', 'showDiscount', 'footerNote'];
        if (Object.keys(value).some((key) => !allowedKeys.includes(key))) throw new Error();
        if (!['58mm', '80mm', 'A4', 'custom'].includes(String(value.paperSize))
          || !['center', 'left'].includes(String(value.headerAlignment))
          || !/^#[0-9a-f]{6}$/i.test(String(value.accentColor))
          || !Number.isFinite(Number(value.customWidthMm))
          || Number(value.customWidthMm) < 40 || Number(value.customWidthMm) > 210
          || typeof value.receiptPrefix !== 'string' || !/^[A-Za-z0-9-]{1,12}$/.test(value.receiptPrefix)
          || typeof value.footerNote !== 'string' || value.footerNote.length > 300
          || (value.logoDataUrl !== undefined && value.logoDataUrl !== '' && (!/^data:image\/(png|jpeg|webp|gif);base64,/.test(value.logoDataUrl) || value.logoDataUrl.length > 200_000))) throw new Error();
        for (const key of ['showBusinessType', 'showAddress', 'showPhone', 'showEmail', 'showCustomer', 'showPaymentStatus', 'showDiscount'] as const) {
          if (typeof value[key] !== 'boolean') throw new Error();
        }
        setBillPrint({ ...s.billPrint, ...value } as BillPrintSettings);
        toast('Bill design imported. Save settings to apply it.');
      } catch {
        toast('Choose a Vyavasya bill design JSON file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const importBillLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const logoDataUrl = await compressItemPhoto(file);
      setBillPrint((current) => ({ ...current, logoDataUrl }));
      toast('Logo added. Save settings to apply it.');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'That logo could not be opened.');
    }
    e.target.value = '';
  };

  return (
    <div className="animate-fade">
      <PageHead
        eyebrow="Workspace setup"
        title="Business settings"
        subhead="Choose how this business workspace is organized."
        action={<button className="btn-primary" onClick={save}><Save size={15} /> Save settings</button>}
      />
      <div className="grid gap-3.5 lg:grid-cols-2">
        {/* Business profile */}
        <Panel className="p-[18px]">
          <div className="mb-2 flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-100 text-brand"><Globe size={16} /></span>
            <h3 className="font-display text-[13px] font-bold text-ink">Business profile</h3>
          </div>
          <p className="mb-3.5 text-[11px] text-muted">Set the business identity and owner details for this workspace.</p>
          <div className="space-y-3">
            <Field label="Business name"><input className="field-input mt-1.5" value={businessName} onChange={(e) => setBusinessName(e.target.value)} /></Field>
            <Field label="Business type"><input className="field-input mt-1.5" value={businessType} onChange={(e) => setBusinessType(e.target.value)} /></Field>
            <Field label="Shop phone"><input className="field-input mt-1.5" type="tel" value={businessPhone} onChange={(e) => setBusinessPhone(e.target.value)} placeholder="Phone printed on bills" /></Field>
            <Field label="Shop address"><textarea className="field-input mt-1.5 min-h-20 resize-y py-2" value={businessAddress} onChange={(e) => setBusinessAddress(e.target.value)} placeholder="Address printed on bills" /></Field>
            <Field label="Owner name"><input className="field-input mt-1.5" value={owner} onChange={(e) => setOwner(e.target.value)} /></Field>
            <Field label="Contact email"><input type="email" className="field-input mt-1.5" value={ownerEmail} onChange={(e) => setOwnerEmail(e.target.value)} /></Field>
            <Field label="Country">
              <select className="field-select mt-1.5" value={country} onChange={(e) => setCountry(e.target.value as Country)}>
                <option>Nepal</option><option>India</option>
              </select>
            </Field>
          </div>
        </Panel>

        {/* Owner details */}
        <Panel className="p-[18px]">
          <div className="mb-2 flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-100 text-brand"><UserRound size={16} /></span>
            <h3 className="font-display text-[13px] font-bold text-ink">Owner profile</h3>
          </div>
          <p className="mb-3.5 text-[11px] text-muted">Personal details supplied during account creation.</p>
          <div className="space-y-3">
            <Field label="Date of birth"><input type="date" className="field-input mt-1.5" value={dateOfBirth} onChange={(e) => setDateOfBirth(e.target.value)} /></Field>
            <Field label="Permanent address"><textarea className="field-input mt-1.5 min-h-20 resize-y py-2" value={permanentAddress} onChange={(e) => setPermanentAddress(e.target.value)} /></Field>
            <Field label="Temporary address"><textarea className="field-input mt-1.5 min-h-20 resize-y py-2" value={temporaryAddress} onChange={(e) => setTemporaryAddress(e.target.value)} /></Field>
          </div>
        </Panel>

        {/* Regional preferences */}
        <Panel className="p-[18px]">
          <div className="mb-2 flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-100 text-brand"><FileText size={16} /></span>
            <h3 className="font-display text-[13px] font-bold text-ink">Regional preferences</h3>
          </div>
          <p className="mb-3.5 text-[11px] text-muted">Keep amounts and dates familiar to your team.</p>
          <div className="space-y-3">
            <Field label="Currency">
              <select className="field-select mt-1.5" value={currency} onChange={(e) => setCurrency(e.target.value as Currency)}>
                <option value="NPR">Nepalese rupee (NPR)</option>
                <option value="INR">Indian rupee (INR)</option>
              </select>
            </Field>
            <Field label="Calendar display">
              <select className="field-select mt-1.5" value={calendar} onChange={(e) => setCalendar(e.target.value as 'AD' | 'BS')}>
                <option value="AD">AD / Gregorian</option>
                <option value="BS">Bikram Sambat (BS)</option>
              </select>
              <p className="mt-1 text-[10px] text-muted">This changes dates shown across the app. Date pickers use AD and show the matching BS date; stored dates remain consistent for reports and syncing.</p>
            </Field>
            <Field label="Invoice prefix"><input className="field-input mt-1.5" value={invoicePrefix} onChange={(e) => setInvoicePrefix(e.target.value)} /></Field>
            <Field label="Fiscal year"><input className="field-input mt-1.5" value={fiscalYear} onChange={(e) => setFiscalYear(e.target.value)} /></Field>
          </div>
        </Panel>

        {/* Bill printing */}
        <Panel className="p-[18px] lg:col-span-2">
          <div className="mb-2 flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-100 text-brand"><Printer size={16} /></span>
            <h3 className="font-display text-[13px] font-bold text-ink">Bill design & printer</h3>
          </div>
          <p className="mb-4 text-[11px] text-muted">Set this shop’s receipt size, identity and layout. These settings are saved with the current business.</p>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-3">
              <Field label="Paper size">
                <select className="field-select" value={billPrint.paperSize} onChange={(e) => setBillPrint({ ...billPrint, paperSize: e.target.value as BillPrintSettings['paperSize'] })}>
                  <option value="58mm">58 mm thermal receipt</option><option value="80mm">80 mm thermal receipt</option><option value="A4">A4 sheet</option><option value="custom">Custom width</option>
                </select>
              </Field>
              {billPrint.paperSize === 'custom' && <Field label="Custom paper width (mm)"><input className="field-input" type="number" min="40" max="210" value={billPrint.customWidthMm} onChange={(e) => setBillPrint({ ...billPrint, customWidthMm: Math.min(210, Math.max(40, Number(e.target.value) || 40)) })} /></Field>}
              <Field label="Header alignment"><select className="field-select" value={billPrint.headerAlignment} onChange={(e) => setBillPrint({ ...billPrint, headerAlignment: e.target.value as 'left' | 'center' })}><option value="center">Centered</option><option value="left">Left aligned</option></select></Field>
              <Field label="Bill number prefix"><input className="field-input" maxLength={12} value={billPrint.receiptPrefix} onChange={(e) => setBillPrint({ ...billPrint, receiptPrefix: e.target.value.replace(/[^A-Za-z0-9-]/g, '') })} placeholder="BILL" /></Field>
              <Field label="Bill accent color"><div className="flex h-10 items-center gap-3 rounded-lg border border-line bg-white px-3"><input aria-label="Bill accent color" type="color" value={billPrint.accentColor} onChange={(e) => setBillPrint({ ...billPrint, accentColor: e.target.value })} className="h-7 w-9 cursor-pointer border-0 bg-transparent p-0" /><span className="text-xs text-muted">{billPrint.accentColor.toUpperCase()}</span></div></Field>
              <div>
                <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wide text-[#68756c]">Shop logo</div>
                <div className="flex items-center gap-3">
                  {billPrint.logoDataUrl ? <img src={billPrint.logoDataUrl} alt="Bill logo preview" className="h-12 w-12 rounded-lg border border-line bg-white object-contain p-1" /> : <span className="grid h-12 w-12 place-items-center rounded-lg border border-dashed border-line text-muted"><ImageIcon size={18} /></span>}
                  <button type="button" className="btn-secondary" onClick={() => logoRef.current?.click()}><Upload size={14} /> Upload logo</button>
                  {billPrint.logoDataUrl && <button type="button" className="text-xs font-semibold text-danger" onClick={() => setBillPrint({ ...billPrint, logoDataUrl: '' })}>Remove</button>}
                  <input ref={logoRef} type="file" accept="image/*" hidden onChange={importBillLogo} />
                </div>
                <p className="mt-1 text-[10px] text-muted">Image is resized before it is stored in this shop’s workspace.</p>
              </div>
            </div>
            <div className="space-y-3">
              <div className="text-[10px] font-bold uppercase tracking-wide text-[#68756c]">Show on the bill</div>
              <div className="grid grid-cols-2 gap-2 text-xs text-ink">
                {([['showBusinessType', 'Business type'], ['showAddress', 'Shop address'], ['showPhone', 'Shop phone'], ['showEmail', 'Contact email'], ['showCustomer', 'Customer'], ['showPaymentStatus', 'Paid and due amounts'], ['showDiscount', 'Discount']] as const).map(([key, label]) => <label key={key} className="flex items-center gap-2 rounded-lg bg-[#f7f8f5] px-3 py-2.5"><input type="checkbox" checked={billPrint[key]} onChange={(e) => setBillPrint({ ...billPrint, [key]: e.target.checked })} className="accent-[#2b8060]" />{label}</label>)}
              </div>
              <Field label="Footer message"><textarea maxLength={300} className="field-input min-h-20 resize-y py-2" value={billPrint.footerNote} onChange={(e) => setBillPrint({ ...billPrint, footerNote: e.target.value })} placeholder="Thank you for shopping with us!" /></Field>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn-secondary" onClick={exportBillDesign}><Download size={14} /> Export design</button>
                <button type="button" className="btn-secondary" onClick={() => designRef.current?.click()}><Upload size={14} /> Import design</button>
                <input ref={designRef} type="file" accept="application/json,.json" hidden onChange={importBillDesign} />
              </div>
            </div>
          </div>
          <div className="mt-5 rounded-xl border border-line bg-[#f7f8f5] p-3 sm:p-4">
            <div className="mb-2 flex items-center justify-between gap-2"><div><h4 className="text-xs font-bold text-ink">Live bill preview</h4><p className="mt-0.5 text-[10px] text-muted">A sample receipt using this layout.</p></div><span className="rounded-full bg-white px-2.5 py-1 text-[10px] font-semibold text-brand">{billPrint.paperSize === 'custom' ? `${billPrint.customWidthMm} mm` : billPrint.paperSize}</span></div>
            <div className="overflow-x-auto rounded-lg border border-line bg-white p-2">
              <div className="mx-auto text-[#1f3029]" style={{ width: billPrint.paperSize === 'A4' ? '100%' : `${Math.min(360, Math.max(210, (billPrint.paperSize === '58mm' ? 58 : billPrint.paperSize === '80mm' ? 80 : billPrint.customWidthMm) * 3))}px`, maxWidth: '100%', textAlign: billPrint.headerAlignment, fontFamily: 'Arial, sans-serif', fontSize: 12, lineHeight: 1.45, padding: 10 }}>
                {billPrint.logoDataUrl && <img src={billPrint.logoDataUrl} alt="" className="mb-2 max-h-12 max-w-32 object-contain" style={{ marginLeft: billPrint.headerAlignment === 'center' ? 'auto' : 0, marginRight: billPrint.headerAlignment === 'center' ? 'auto' : 0 }} />}
                <div className="border-b pb-2" style={{ borderColor: billPrint.accentColor }}><div className="font-bold" style={{ color: billPrint.accentColor, fontSize: 18 }}>{businessName || 'My Business'}</div>{billPrint.showBusinessType && businessType && <div>{businessType}</div>}{billPrint.showAddress && businessAddress && <div className="whitespace-pre-wrap">{businessAddress}</div>}{billPrint.showPhone && businessPhone && <div>{businessPhone}</div>}{billPrint.showEmail && ownerEmail && <div>{ownerEmail}</div>}</div>
                <div className="flex justify-between border-b border-dashed py-2 text-left"><b>SALE RECEIPT</b><span>{billPrint.receiptPrefix || 'BILL'}-000001</span></div>
                {billPrint.showCustomer && <div className="border-b border-dashed py-2 text-left">Customer: Walk-in customer</div>}
                <div className="flex justify-between border-b border-dashed py-2 text-left"><span>Sample item × 2</span><span>{money(1200, currency)}</span></div>
                {billPrint.showDiscount && <div className="flex justify-between py-1 text-left"><span>Discount</span><span>− {money(100, currency)}</span></div>}
                <div className="flex justify-between pt-1 text-left font-bold" style={{ color: billPrint.accentColor }}><span>Total</span><span>{money(1100, currency)}</span></div>
                {billPrint.showPaymentStatus && <div className="flex justify-between text-left"><span>Paid</span><span>{money(1100, currency)}</span></div>}
                {billPrint.footerNote.trim() && <div className="mt-2 border-t border-dashed pt-2 text-center text-muted">{billPrint.footerNote}</div>}
              </div>
            </div>
          </div>
        </Panel>

        {/* Data portability */}
        <Panel className="p-[18px] lg:col-span-2">
          <div className="mb-2 flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-100 text-brand"><Database size={16} /></span>
            <h3 className="font-display text-[13px] font-bold text-ink">Data portability</h3>
          </div>
          <p className="mb-3.5 text-[11px] text-muted">{user ? 'Your signed-in workspace syncs to Supabase and is available when you log in on another device. This device also keeps a local copy.' : 'This local preview stays on this device. Create an account and sign in to sync business records across devices.'}</p>
          <div className="flex flex-wrap gap-2">
            <button className="btn-secondary" onClick={backup}><Download size={14} /> Download backup</button>
            <button className="btn-secondary" onClick={() => fileRef.current?.click()}><Upload size={14} /> Restore backup</button>
            <button className="inline-flex items-center justify-center gap-1.5 rounded-[9px] border border-danger-light bg-danger-light px-3.5 py-2.5 text-xs font-semibold text-danger transition hover:bg-[#f9e3e0]" onClick={() => setConfirmReset(true)}><RotateCcw size={14} /> Reset demo data</button>
            <input ref={fileRef} type="file" accept="application/json" hidden onChange={restore} />
          </div>
          <div className="mt-3"><span className="rounded-full bg-[#f1f3ef] px-2 py-1 text-[9px] text-[#8b968e]">{user ? 'Local offline copy · synced to Supabase' : 'Browser database (IndexedDB) · local to this device'}</span></div>
        </Panel>
      </div>

      <Callout><b className="text-brand">Market setup note:</b> Tax rates, fiscal calendars, and invoice compliance differ between Nepal and India. This MVP does not issue compliant tax invoices or file returns.</Callout>

      <ConfirmDialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        onConfirm={() => { resetDemo(); toast('Sample workspace restored'); }}
        title="Reset to demo data?"
        message="This will replace all your current data with the original Vyavasya sample data. This cannot be undone."
        confirmLabel="Reset data"
        danger
      />
    </div>
  );
}
