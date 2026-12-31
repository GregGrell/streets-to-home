import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../auth';
import { Empty, MultiPhotoPicker, Page, Pill, PhotoPicker, StoredImage, toast } from '../components/ui';
import { CHIP_RESULT, CONTACT_KIND, FIELD_LABEL, KIND_LABEL, SEX_LABEL, STATUS, STATUS_ORDER, TABLE_LABEL, ageText, careDue, isPositive, latestGiven, testParts, typesFor } from '../lib/animals';
import { useProfiles, useTable } from '../lib/hooks';
import { insert, queueUpload, remove, update, type Row } from '../lib/store';
import { supabase } from '../lib/supabase';
import { addDays, shortDate, timeOf, today } from '../lib/time';
import { Avatar } from './Records';
import { AnimalVets } from './Vets';
import { Website } from './Website';

type Tab = 'profile' | 'website' | 'care' | 'vets' | 'meds' | 'medical' | 'where' | 'photos' | 'history';
const TABS: [Tab, string][] = [['profile', 'Profile'], ['website', 'Website'], ['care', 'Care'], ['vets', 'Vets'], ['meds', 'Meds'], ['medical', 'Medical'], ['where', 'Where'], ['photos', 'Photos & files'], ['history', 'History']];

const fmt = (d?: string | null) => (d ? shortDate(d) : '—');
const nowIso = () => new Date().toISOString();

export default function AnimalRecord() {
  const { id } = useParams();
  const a = useTable('animals').find((x) => x.id === id);
  const kennels = useTable('kennels');
  const [tab, setTab] = useState<Tab>('profile');
  if (!a) return <Page title="Animal record" back="Back"><Empty>This record isn't on this device yet. Check your signal and try again.</Empty></Page>;
  const s = STATUS[a.status] ?? STATUS.other;
  const kennel = kennels.find((k) => k.id === a.kennel_id)?.code;
  return (
    <Page title={a.name} sub={[a.species === 'dog' ? 'Dog' : 'Cat', a.breed, a.colour, ageText(a)].filter(Boolean).join(' · ')} back="Animals">
      <section className="card" style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Avatar a={a} size={72} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
          <span className="chip" style={{ background: s.bg, color: s.fg }}>{s.label}{a.status === 'shelter' && kennel ? ` · ${kennel}` : ''}</span>
          <span className="t13">Since {fmt(a.status_since)}</span>
          <span className="t13" style={{ fontVariantNumeric: 'tabular-nums' }}>{a.microchip ? `Chip ${a.microchip}` : 'No microchip recorded'}</span>
          <TestSummary a={a} />
          {a.published && <span className="chip" style={{ background: 'var(--sage-tint)', color: 'var(--sage)', alignSelf: 'flex-start' }}>{STATUS[a.status]?.listable ? 'On website' : 'Ticked for website, hidden while ' + s.label.toLowerCase()}</span>}
        </div>
      </section>
      <BondedPair a={a} />
      <div className="pills" role="tablist">
        {TABS.map(([k, l]) => <Pill key={k} on={tab === k} onClick={() => setTab(k)}>{l}</Pill>)}
      </div>
      {tab === 'profile' && <><Profile a={a} /><Weights a={a} /><ChipChecks a={a} /></>}
      {tab === 'website' && <Website a={a} />}
      {tab === 'care' && <Care a={a} />}
      {tab === 'vets' && <AnimalVets a={a} />}
      {tab === 'meds' && <Meds a={a} />}
      {tab === 'medical' && <Medical a={a} />}
      {tab === 'where' && <Where a={a} />}
      {tab === 'photos' && <Files a={a} />}
      {tab === 'history' && <History a={a} />}
    </Page>
  );
}

function TestSummary({ a }: { a: Row }) {
  const tr = useTable('treatments').filter((t) => t.animal_id === a.id);
  const name = a.species === 'cat' ? 'FIV/FeLV test' : 'Quad test (4Dx)';
  const t = latestGiven(tr, (x) => x.kind === 'test' && x.name === name);
  if (!t) return <span className="t13">{a.species === 'cat' ? 'FIV/FeLV' : 'Quad test'}: not recorded</span>;
  const pos = isPositive(t.result);
  return (
    <span className="t13" style={pos ? { color: 'var(--red)', fontWeight: 700 } : undefined}>
      {a.species === 'cat' ? 'FIV/FeLV' : 'Quad'} {fmt(t.given_on)}: {t.result || 'no result recorded'}
    </span>
  );
}

// ---------- Profile ----------
/** Link two animals as a bonded pair: each record then shows the other, and the website lists them together. */
export function setBond(a: Row, partnerId: string | null, animals: Row[]) {
  const old = animals.find((x) => x.id === a.bonded_with);
  if (old && old.bonded_with === a.id) update('animals', { id: old.id }, { bonded_with: null });
  if (partnerId) {
    const p = animals.find((x) => x.id === partnerId);
    const theirOld = p && animals.find((x) => x.id === p.bonded_with && x.id !== a.id);
    if (theirOld && theirOld.bonded_with === partnerId) update('animals', { id: theirOld.id }, { bonded_with: null });
    update('animals', { id: partnerId }, { bonded_with: a.id });
  }
  update('animals', { id: a.id }, { bonded_with: partnerId });
}

function BondedPair({ a }: { a: Row }) {
  const animals = useTable('animals');
  const [picking, setPicking] = useState(false);
  if (!('bonded_with' in a)) return null; // database not updated yet
  const mate = animals.find((x) => x.id === a.bonded_with);
  if (mate) {
    const ms = STATUS[mate.status] ?? STATUS.other;
    return (
      <section className="card" style={{ flexDirection: 'row', alignItems: 'center', gap: 12, border: '2px solid var(--rose, #D28D7E)' }}>
        <Link to={`/records/${mate.id}`} style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1, minWidth: 0, textDecoration: 'none', color: 'inherit' }}>
          <Avatar a={mate} size={56} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
            <span className="t13" style={{ fontWeight: 700, color: 'var(--rose-ink, #A65A4C)' }}>♥ Bonded pair</span>
            <span className="t15">{mate.name}</span>
            <span className="t13">{ms.label} · tap to open</span>
          </div>
        </Link>
        <button className="btn link sm" onClick={() => { setBond(a, null, animals); toast(`${a.name} and ${mate.name} unlinked`); }}>Unlink</button>
      </section>
    );
  }
  const others = animals.filter((x) => x.id !== a.id && !['adopted', 'deceased', 'transferred'].includes(x.status)).sort((x, y) => (x.species === a.species ? 0 : 1) - (y.species === a.species ? 0 : 1) || x.name.localeCompare(y.name));
  if (!picking) return <button className="btn link sm" style={{ alignSelf: 'flex-start' }} onClick={() => setPicking(true)}>♥ Link a bonded partner</button>;
  return (
    <section className="card">
      <label className="field">
        <span>Bonded with</span>
        <select className="input" defaultValue="" onChange={(e) => {
          const id = e.target.value; if (!id) return;
          const p = animals.find((x) => x.id === id);
          setBond(a, id, animals); setPicking(false);
          toast(`${a.name} and ${p?.name} are now a bonded pair`);
        }}>
          <option value="">Choose an animal…</option>
          {others.map((x) => <option key={x.id} value={x.id}>{x.name} ({x.species === 'cat' ? 'cat' : 'dog'}{x.bonded_with ? ', already paired' : ''})</option>)}
        </select>
      </label>
      <span className="note">Each record will show the other, and on the website they appear side by side with one "Apply to adopt both" button.</span>
      <button className="btn link sm" style={{ alignSelf: 'flex-start' }} onClick={() => setPicking(false)}>Cancel</button>
    </section>
  );
}

function Profile({ a }: { a: Row }) {
  const animals = useTable('animals');
  const blank = () => ({
    name: a.name ?? '', species: a.species, breed: a.breed ?? '', colour: a.colour ?? '', sex: a.sex ?? 'unknown',
    dob: a.dob ?? '', dob_estimated: !!a.dob_estimated, neutered: a.neutered == null ? '' : a.neutered ? 'yes' : 'no',
    microchip: a.microchip ?? '', microchip_on: a.microchip_on ?? '', intake_on: a.intake_on ?? '', notes: a.notes ?? '',
  });
  const [f, setF] = useState(blank);
  useEffect(() => setF(blank()), [a.id, a.updated_at]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (k: string, v: any) => setF((x) => ({ ...x, [k]: v }));
  const chip = f.microchip.replace(/\s/g, '');
  const dup = chip && animals.find((x) => x.microchip === chip && x.id !== a.id);
  const dirty = JSON.stringify(f) !== JSON.stringify(blank());
  const save = () => {
    update('animals', { id: a.id }, {
      name: f.name.trim(), species: f.species, breed: f.breed.trim(), colour: f.colour.trim(), sex: f.sex,
      dob: f.dob || null, dob_estimated: f.dob_estimated, neutered: f.neutered === '' ? null : f.neutered === 'yes',
      microchip: chip, microchip_on: f.microchip_on || null, intake_on: f.intake_on || null, notes: f.notes.trim(), updated_at: nowIso(),
    });
    toast('Saved');
  };
  return (
    <section className="card">
      <label className="field"><span>Name</span><input value={f.name} onChange={(e) => set('name', e.target.value)} /></label>
      <div className="grid2">
        <label className="field"><span>Species</span><select value={f.species} onChange={(e) => set('species', e.target.value)}><option value="dog">Dog</option><option value="cat">Cat</option></select></label>
        <label className="field"><span>Sex</span><select value={f.sex} onChange={(e) => set('sex', e.target.value)}>{Object.entries(SEX_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
      </div>
      <div className="grid2">
        <label className="field"><span>Breed</span><input value={f.breed} onChange={(e) => set('breed', e.target.value)} placeholder="e.g. Saluki cross" /></label>
        <label className="field"><span>Colour</span><input value={f.colour} onChange={(e) => set('colour', e.target.value)} placeholder="e.g. Black & tan" /></label>
      </div>
      <div className="grid2">
        <label className="field"><span>Date of birth</span><input type="date" value={f.dob} max={today()} onChange={(e) => set('dob', e.target.value)} /></label>
        <label className="field"><span>Neutered</span><select value={f.neutered} onChange={(e) => set('neutered', e.target.value)}><option value="">Not known</option><option value="yes">Yes</option><option value="no">No</option></select></label>
      </div>
      <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 14 }}>
        <input type="checkbox" checked={f.dob_estimated} onChange={(e) => set('dob_estimated', e.target.checked)} style={{ width: 20, height: 20 }} /> Date of birth is an estimate
      </label>
      <div className="grid2">
        <label className="field"><span>Microchip number</span><input inputMode="numeric" value={f.microchip} onChange={(e) => set('microchip', e.target.value)} /></label>
        <label className="field"><span>Chip inserted on</span><input type="date" value={f.microchip_on} max={today()} onChange={(e) => set('microchip_on', e.target.value)} /></label>
      </div>
      {dup && <span className="bad">That microchip is already on {dup.name}'s record.</span>}
      {chip && !/^\d{15}$/.test(chip) && <span className="warn">Most microchips are 15 digits. This one has {chip.length} characters. Worth double-checking.</span>}
      <label className="field"><span>Came to us on</span><input type="date" value={f.intake_on} max={today()} onChange={(e) => set('intake_on', e.target.value)} /></label>
      <label className="field"><span>Notes</span><textarea rows={4} value={f.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Temperament, good with kids / cats / dogs, history…" /></label>
      <button className="btn" disabled={!dirty || !f.name.trim() || !!dup} onClick={save}>{dirty ? 'Save changes' : 'No changes'}</button>
    </section>
  );
}

// ---------- Weight ----------
function Weights({ a }: { a: Row }) {
  const { me } = useAuth();
  const { name } = useProfiles();
  const list = useTable('animal_weights').filter((w) => w.animal_id === a.id).sort((x, y) => y.weighed_on.localeCompare(x.weighed_on) || y.created_at.localeCompare(x.created_at));
  const [kg, setKg] = useState('');
  const [on, setOn] = useState(today());
  const v = parseFloat(kg);
  return (
    <section className="card">
      <div className="head"><h2 className="h">Weight</h2>{list[0] && <span className="t14"><b>{Number(list[0].kg)} kg</b> on {fmt(list[0].weighed_on)}</span>}</div>
      <div className="grid2">
        <label className="field"><span>Weight (kg)</span><input type="number" inputMode="decimal" min="0" step="0.1" value={kg} onChange={(e) => setKg(e.target.value)} placeholder="0.0" /></label>
        <label className="field"><span>Weighed on</span><input type="date" value={on} max={today()} onChange={(e) => setOn(e.target.value)} /></label>
      </div>
      <button className="btn outline" disabled={!(v > 0 && v < 200)} onClick={() => {
        insert('animal_weights', { animal_id: a.id, weighed_on: on, kg: v, notes: '', created_by: me.id, created_at: nowIso() });
        setKg(''); toast(`${v} kg recorded`);
      }}>Record weight</button>
      {list.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          {list.slice(0, 12).map((w, i) => {
            const prev = list[i + 1];
            const diff = prev ? Number(w.kg) - Number(prev.kg) : 0;
            return (
              <div key={w.id} className="row" style={{ alignItems: 'center' }}>
                <span className="t14" style={{ width: 90 }}>{fmt(w.weighed_on)}</span>
                <span className="t15" style={{ flex: 1 }}>{Number(w.kg)} kg{prev && diff !== 0 && <span className="t13" style={{ color: diff > 0 ? 'var(--ink-2)' : 'var(--amber)' }}> · {diff > 0 ? '+' : '−'}{Math.abs(diff).toFixed(1)}</span>}</span>
                <span className="t13">{name(w.created_by)}</span>
                <ManageButton table="animal_weights" row={w} label={`${Number(w.kg)} kg on ${fmt(w.weighed_on)}`} />
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

// ---------- Microchip checks ----------
function ChipChecks({ a }: { a: Row }) {
  const { me } = useAuth();
  const { name } = useProfiles();
  const list = useTable('microchip_checks').filter((c) => c.animal_id === a.id).sort((x, y) => y.checked_on.localeCompare(x.checked_on) || y.created_at.localeCompare(x.created_at));
  const [on, setOn] = useState(today());
  const [result, setResult] = useState('ok');
  const [scanned, setScanned] = useState('');
  const [notes, setNotes] = useState('');
  const last = list[0];
  return (
    <section className="card">
      <div className="head">
        <h2 className="h">Microchip checks</h2>
        {last && <span className="t14" style={CHIP_RESULT[last.result]?.bad ? { color: 'var(--red)', fontWeight: 700 } : undefined}>Last {fmt(last.checked_on)} · {CHIP_RESULT[last.result]?.label}</span>}
      </div>
      <label className="field"><span>Checked on</span><input type="date" value={on} max={today()} onChange={(e) => setOn(e.target.value)} /></label>
      <div className="pills">{Object.entries(CHIP_RESULT).map(([k, r]) => <Pill key={k} on={result === k} onClick={() => setResult(k)}>{r.label}</Pill>)}</div>
      {result === 'mismatch' && <label className="field"><span>Number the scanner read</span><input inputMode="numeric" value={scanned} onChange={(e) => setScanned(e.target.value)} /></label>}
      <label className="field"><span>Notes · optional</span><input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. Pre-flight check at vet" /></label>
      <button className="btn outline" disabled={result === 'mismatch' && !scanned.trim()} onClick={() => {
        insert('microchip_checks', { animal_id: a.id, checked_on: on, result, scanned: scanned.replace(/\s/g, ''), notes: notes.trim(), created_by: me.id, created_at: nowIso() });
        setScanned(''); setNotes(''); setResult('ok'); toast('Microchip check recorded');
      }}>Record check</button>
      {list.map((c) => (
        <div key={c.id} className="row" style={{ flexDirection: 'column', gap: 2 }}>
          <span className="t15" style={CHIP_RESULT[c.result]?.bad ? { color: 'var(--red)' } : undefined}>{fmt(c.checked_on)} · {CHIP_RESULT[c.result]?.label}{c.scanned ? ` (read ${c.scanned})` : ''}</span>
          <span className="t13">{[c.notes, name(c.created_by)].filter(Boolean).join(' · ')}</span>
          <ManageButton table="microchip_checks" row={c} label={`check on ${fmt(c.checked_on)}`} />
        </div>
      ))}
    </section>
  );
}

// ---------- Care: vaccinations, worming, flea & tick, RATT ----------
function Care({ a }: { a: Row }) {
  const { name } = useProfiles();
  const allTypes = useTable('treatment_types');
  const types = typesFor(allTypes, a.species);
  const treatments = useTable('treatments').filter((t) => t.animal_id === a.id).sort((x, y) => (y.given_on ?? y.next_due_on).localeCompare(x.given_on ?? x.next_due_on));
  const [adding, setAdding] = useState<{ type?: Row | null; prefill?: Row | null } | null>(null);
  const due = careDue([{ ...a, status: STATUS[a.status]?.inCare ? a.status : 'shelter' }], treatments, allTypes, 36500);
  const latestOf = (t: Row) => treatments.find((x) => x.type_id === t.id && x.given_on);
  const dueOf = (t: Row) => due.find((d) => d.type?.id === t.id);
  const [open, setOpen] = useState<string | null>(null);

  // Export checks
  const rabies = treatments.filter((t) => t.kind === 'vaccine' && /rabies/i.test(t.name) && t.given_on);
  const firstRabies = rabies.length ? rabies.map((t) => t.given_on).sort()[0] : null;
  const ratt = treatments.filter((t) => t.kind === 'ratt' && t.given_on).sort((x, y) => y.given_on.localeCompare(x.given_on))[0];

  return (
    <>
      <section className="card tight">
        <h2 className="h" style={{ paddingBottom: 6 }}>Due dates</h2>
        {types.map((t) => {
          const last = latestOf(t);
          const d = dueOf(t);
          const over = d && d.due < today();
          const soon = d && !over && d.due <= addDays(today(), 14);
          return (
            <Fragment key={t.id}>
            <div className="row" style={{ alignItems: 'center' }}>
              <div className="grow">
                <span className="t15">{t.name}</span>
                <span className="t13" style={last && t.kind === 'test' && isPositive(last.result) ? { color: 'var(--red)', fontWeight: 700 } : undefined}>{last ? `${t.kind === 'test' ? 'Tested' : 'Last'} ${fmt(last.given_on)}${t.kind === 'test' ? ` · ${last.result || 'no result'}` : last.product ? ` · ${last.product}` : ''}` : 'No record yet'}</span>
                {d && <span className="t13" style={over ? { color: 'var(--red)', fontWeight: 700 } : soon ? { color: 'var(--amber)', fontWeight: 700 } : undefined}>{over ? 'Overdue since' : 'Due'} {fmt(d.due)}</span>}
              </div>
              <button className={`btn sm ${d && (over || soon) ? '' : 'ghost'}`} style={{ flex: '0 0 auto' }} onClick={() => setAdding(adding?.type?.id === t.id ? null : { type: t, prefill: last })}>{d && (over || soon) ? 'Done' : 'Log'}</button>
            </div>
            {adding?.type?.id === t.id && <TreatmentForm key={t.id} a={a} type={t} prefill={adding?.prefill ?? null} onDone={() => setAdding(null)} />}
            </Fragment>
          );
        })}
        <button className="btn outline" style={{ marginTop: 8 }} onClick={() => setAdding(adding && !adding.type ? null : { type: null })}>+ Log another treatment</button>
        {adding && !adding.type && <TreatmentForm key="other" a={a} type={null} prefill={null} onDone={() => setAdding(null)} />}
      </section>

      {(a.microchip_on || firstRabies || ratt) && (
        <section className="card">
          <h2 className="h">Travel checks</h2>
          {a.microchip_on && firstRabies && firstRabies < a.microchip_on && (
            <span className="bad">Rabies vaccine on {fmt(firstRabies)} was given before the microchip went in ({fmt(a.microchip_on)}). Most destinations won't accept that vaccination. It will need repeating after the chip.</span>
          )}
          {!a.microchip_on && firstRabies && <span className="warn">No microchip date recorded. Destinations check the chip went in before the rabies vaccine.</span>}
          {a.microchip_on && firstRabies && firstRabies >= a.microchip_on && <span className="ok">Microchip ({fmt(a.microchip_on)}) is before the first rabies vaccine ({fmt(firstRabies)}).</span>}
          {ratt && (
            <span className="t14">RATT sample taken {fmt(ratt.given_on)}{ratt.result ? ` · result ${ratt.result}` : ''}. The 3-month wait for EU and UK entry ends <b>{fmt(addDays(ratt.given_on, 91))}</b>. Check the rules for each destination.</span>
          )}
        </section>
      )}

      <section className="card tight">
        <h2 className="h" style={{ paddingBottom: 6 }}>Treatment record</h2>
        {!treatments.length && <Empty>Nothing logged yet.</Empty>}
        {treatments.map((t) => (
          <div key={t.id} className="row" style={{ flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', gap: 10, width: '100%' }}>
              <div className="grow">
                <span className="t15">{t.name}{t.given_on ? '' : ' · reminder only'}</span>
                <span className="t13">{t.given_on ? `Given ${fmt(t.given_on)}` : ''}{t.next_due_on ? `${t.given_on ? ' · ' : ''}next due ${fmt(t.next_due_on)}` : ''}</span>
                <span className="t13" style={isPositive(t.result) ? { color: 'var(--red)', fontWeight: 700 } : undefined}>{[t.product, t.manufacturer, t.batch && `batch ${t.batch}`, t.vet, t.result && `result ${t.result}`, name(t.created_by)].filter(Boolean).join(' · ')}</span>
                {t.notes && <span className="t13" style={{ fontStyle: 'italic' }}>{t.notes}</span>}
              </div>
              {t.certificate_path && <button className="chip" style={{ background: 'var(--blue-wash)', color: 'var(--blue-dark)', border: 0, cursor: 'pointer', flex: '0 0 auto' }} onClick={() => setOpen(open === t.id ? null : t.id)}>Certificate {open === t.id ? '▴' : '▾'}</button>}
            </div>
            {open === t.id && <StoredImage bucket="certificates" path={t.certificate_path} />}
            <ManageButton table="treatments" row={t} label={`${t.name} on ${fmt(t.given_on ?? t.next_due_on)}`} />
          </div>
        ))}
      </section>
    </>
  );
}

function TreatmentForm({ a, type, prefill, onDone }: { a: Row; type: Row | null; prefill: Row | null; onDone: () => void }) {
  const { me } = useAuth();
  const types = typesFor(useTable('treatment_types'), a.species);
  const [typeId, setTypeId] = useState(type?.id ?? '');
  const t = types.find((x) => x.id === typeId) ?? null;
  const [other, setOther] = useState('');
  const [otherKind, setOtherKind] = useState('other');
  const [given, setGiven] = useState(today());
  const [reminderOnly, setReminderOnly] = useState(false);
  const [product, setProduct] = useState(prefill?.product ?? '');
  const [batch, setBatch] = useState('');
  const [manufacturer, setManufacturer] = useState(prefill?.manufacturer ?? '');
  const [parts, setParts] = useState<Record<string, string>>({});
  const [vet, setVet] = useState(prefill?.vet ?? '');
  const [result, setResult] = useState('');
  const [notes, setNotes] = useState('');
  const [cert, setCert] = useState<Blob | null>(null);
  const autoDue = t?.interval_days && given ? addDays(given, t.interval_days) : '';
  const [due, setDue] = useState('');
  const [dueTouched, setDueTouched] = useState(false);
  useEffect(() => { if (!dueTouched) setDue(autoDue); }, [autoDue, dueTouched]);
  const kind = t?.kind ?? otherKind;
  const label = t?.name ?? other.trim();
  const partNames = testParts(label);
  const resultText = partNames ? partNames.filter((p) => parts[p]).map((p) => `${p} ${parts[p]}`).join(' · ') : result.trim();
  const ok = label && (reminderOnly ? !!due : !!given);

  const save = () => {
    const certificate_path = cert ? queueUpload('certificates', cert, 'animals') : null;
    insert('treatments', {
      animal_id: a.id, type_id: t?.id ?? null, kind, name: label, given_on: reminderOnly ? null : given, next_due_on: due || null,
      product: product.trim(), manufacturer: manufacturer.trim(), batch: batch.trim(), vet: vet.trim(), result: resultText, notes: notes.trim(), certificate_path,
      created_by: me.id, created_at: nowIso(),
    });
    toast(reminderOnly ? `Reminder set for ${fmt(due)}` : `${label} logged${due ? ` · next due ${fmt(due)}` : ''}`);
    onDone();
  };

  const box = useRef<HTMLElement>(null);
  useEffect(() => { box.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, []);

  return (
    <section className="card blue" ref={box} style={{ margin: '8px 0' }}>
      <h2 className="h">{t ? t.name : 'Log a treatment'}</h2>
      {!type && (
        <label className="field">
          <span>Treatment</span>
          <select value={typeId} onChange={(e) => setTypeId(e.target.value)}>
            <option value="">Other…</option>
            {types.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
        </label>
      )}
      {!t && (
        <div className="grid2">
          <label className="field"><span>What</span><input value={other} onChange={(e) => setOther(e.target.value)} placeholder="e.g. Kennel cough" /></label>
          <label className="field"><span>Type</span><select value={otherKind} onChange={(e) => setOtherKind(e.target.value)}>{Object.entries(KIND_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        </div>
      )}
      <div className="grid2">
        <button type="button" className="seg" aria-pressed={!reminderOnly} onClick={() => setReminderOnly(false)}>Given</button>
        <button type="button" className="seg" aria-pressed={reminderOnly} onClick={() => setReminderOnly(true)}>Just set a due date</button>
      </div>
      <div className="grid2">
        {!reminderOnly && <label className="field"><span>{kind === 'ratt' ? 'Blood draw date' : kind === 'test' ? 'Test date' : 'Given on'}</span><input type="date" value={given} max={today()} onChange={(e) => setGiven(e.target.value)} /></label>}
        <label className="field"><span>Next due{t?.interval_days && !reminderOnly ? ' · auto' : ''}</span><input type="date" value={due} onChange={(e) => { setDue(e.target.value); setDueTouched(true); }} /></label>
      </div>
      {!reminderOnly && (
        <>
          {partNames && (
            <div className="field">
              <span>Result</span>
              {partNames.map((p) => (
                <div key={p} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <span className="t14" style={{ width: 90, fontWeight: 700 }}>{p}</span>
                  <div className="pills">
                    {['negative', 'positive', 'inconclusive'].map((r) => <Pill key={r} on={parts[p] === r} onClick={() => setParts((x) => ({ ...x, [p]: x[p] === r ? '' : r }))}>{r[0].toUpperCase() + r.slice(1)}</Pill>)}
                  </div>
                </div>
              ))}
            </div>
          )}
          {kind !== 'test' && (
            <div className="grid2">
              <label className="field"><span>Product · optional</span><input value={product} onChange={(e) => setProduct(e.target.value)} placeholder={kind === 'worming' ? 'e.g. Drontal Plus' : 'e.g. Nobivac Rabies'} /></label>
              <label className="field"><span>Batch · optional</span><input value={batch} onChange={(e) => setBatch(e.target.value)} /></label>
            </div>
          )}
          {kind === 'vaccine' && <label className="field"><span>Manufacturer · optional</span><input value={manufacturer} onChange={(e) => setManufacturer(e.target.value)} placeholder="e.g. MSD Animal Health" /></label>}
          <label className="field"><span>Vet / clinic · optional</span><input value={vet} onChange={(e) => setVet(e.target.value)} /></label>
          {(kind === 'ratt' || (kind === 'test' && !partNames)) && <label className="field"><span>Result · optional</span><input value={result} onChange={(e) => setResult(e.target.value)} placeholder="e.g. 2.5 IU/ml" /></label>}
          <div className="field">
            <span>{kind === 'ratt' ? 'RATT certificate' : kind === 'test' ? 'Test result / lab report' : 'Certificate / vet record'}</span>
            <PhotoPicker value={cert} onChange={setCert} label="Photo or PDF" accept="image/*,application/pdf" />
          </div>
        </>
      )}
      <label className="field"><span>Notes · optional</span><input value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
      <div className="btns">
        <button className="btn ghost" onClick={onDone}>Cancel</button>
        <button className="btn" disabled={!ok} onClick={save}>Save</button>
      </div>
    </section>
  );
}

/** Management can delete a mistaken entry; it stays in the History tab. */
function ManageButton({ table, row, label }: { table: string; row: Row; label: string }) {
  const { isMgmt } = useAuth();
  if (!isMgmt) return null;
  return (
    <button className="btn link sm" style={{ color: 'var(--red)', alignSelf: 'flex-start', minHeight: 28, padding: 0 }}
      onClick={() => confirm(`Delete "${label}"? It will still show in this animal's History.`) && (remove(table, { id: row.id }), toast('Deleted'))}>
      Delete
    </button>
  );
}

// ---------- Meds ----------
function Meds({ a }: { a: Row }) {
  const { me } = useAuth();
  const { name } = useProfiles();
  const meds = useTable('medications').filter((m) => m.animal_id === a.id);
  const current = meds.filter((m) => m.active && !m.ended_on);
  const past = meds.filter((m) => !(m.active && !m.ended_on)).sort((x, y) => (y.ended_on ?? '').localeCompare(x.ended_on ?? ''));
  const [med, setMed] = useState('');
  const [instr, setInstr] = useState('');
  const [start, setStart] = useState(today());
  return (
    <>
      <section className="card tight">
        <h2 className="h" style={{ paddingBottom: 6 }}>Current medication</h2>
        {!current.length && <Empty>None. Add any ongoing medication here.</Empty>}
        {current.map((m) => (
          <div key={m.id} className="row" style={{ alignItems: 'center' }}>
            <div className="grow">
              <span className="t15">{m.name}</span>
              <span className="t13">{[m.instructions, m.started_on && `since ${fmt(m.started_on)}`].filter(Boolean).join(' · ')}</span>
            </div>
            <button className="btn ghost sm" style={{ flex: '0 0 auto' }} onClick={() => { update('medications', { id: m.id }, { active: false, ended_on: today() }); toast(`${m.name} stopped`); }}>Stop</button>
          </div>
        ))}
      </section>
      <section className="card">
        <h2 className="h">Add medication</h2>
        <div className="grid2">
          <label className="field"><span>Medicine + strength</span><input value={med} onChange={(e) => setMed(e.target.value)} /></label>
          <label className="field"><span>Dose / when</span><input value={instr} onChange={(e) => setInstr(e.target.value)} placeholder="e.g. 1 tablet twice daily" /></label>
        </div>
        <label className="field"><span>Started</span><input type="date" value={start} onChange={(e) => setStart(e.target.value)} /></label>
        <button className="btn" disabled={!med.trim()} onClick={() => {
          insert('medications', { animal_id: a.id, name: med.trim(), instructions: instr.trim(), active: true, source: 'manual', started_on: start, created_by: me.id, created_at: nowIso() });
          setMed(''); setInstr(''); toast('Medication added');
        }}>Add</button>
      </section>
      {past.length > 0 && (
        <section className="card tight">
          <h2 className="h" style={{ paddingBottom: 6 }}>Past medication</h2>
          {past.map((m) => (
            <div key={m.id} className="row">
              <div className="grow">
                <span className="t15">{m.name}</span>
                <span className="t13">{[m.instructions, `${fmt(m.started_on)} – ${fmt(m.ended_on)}`, name(m.created_by)].filter(Boolean).join(' · ')}</span>
              </div>
            </div>
          ))}
        </section>
      )}
    </>
  );
}

// ---------- Medical history ----------
function Medical({ a }: { a: Row }) {
  const { me } = useAuth();
  const { name } = useProfiles();
  const notes = useTable('medical_notes').filter((n) => n.animal_id === a.id).sort((x, y) => y.noted_on.localeCompare(x.noted_on) || y.created_at.localeCompare(x.created_at));
  const [on, setOn] = useState(today());
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [file, setFile] = useState<Blob | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  return (
    <>
      <section className="card">
        <h2 className="h">Add to medical history</h2>
        <div className="grid2">
          <label className="field"><span>Date</span><input type="date" value={on} max={today()} onChange={(e) => setOn(e.target.value)} /></label>
          <label className="field"><span>What</span><input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Vet check, spay, skin infection" /></label>
        </div>
        <label className="field"><span>Details · optional</span><textarea rows={3} value={body} onChange={(e) => setBody(e.target.value)} /></label>
        <PhotoPicker value={file} onChange={setFile} label="Vet report, photo or PDF" accept="image/*,application/pdf" />
        <button className="btn" disabled={!title.trim()} onClick={() => {
          const file_path = file ? queueUpload('certificates', file, 'animals') : null;
          insert('medical_notes', { animal_id: a.id, noted_on: on, title: title.trim(), body: body.trim(), file_path, created_by: me.id, created_at: nowIso() });
          setTitle(''); setBody(''); setFile(null); toast('Added');
        }}>Add</button>
      </section>
      <section className="card tight">
        <h2 className="h" style={{ paddingBottom: 6 }}>Medical history</h2>
        {!notes.length && <Empty>Nothing recorded yet.</Empty>}
        {notes.map((n) => (
          <div key={n.id} className="row" style={{ flexDirection: 'column', gap: 6 }}>
            <div className="grow" style={{ width: '100%' }}>
              <span className="t15">{n.title}</span>
              <span className="t13">{fmt(n.noted_on)} · {name(n.created_by)}</span>
              {n.body && <span className="t14" style={{ whiteSpace: 'pre-wrap' }}>{n.body}</span>}
              {n.file_path && <button className="chip" style={{ background: 'var(--blue-wash)', color: 'var(--blue-dark)', border: 0, cursor: 'pointer' }} onClick={() => setOpen(open === n.id ? null : n.id)}>Attachment {open === n.id ? '▴' : '▾'}</button>}
            </div>
            {open === n.id && <StoredImage bucket="certificates" path={n.file_path} />}
            <ManageButton table="medical_notes" row={n} label={n.title} />
          </div>
        ))}
      </section>
    </>
  );
}

// ---------- Where: location history ----------
function Where({ a }: { a: Row }) {
  const { me } = useAuth();
  const { name } = useProfiles();
  const kennels = useTable('kennels');
  const history = useTable('animal_locations').filter((l) => l.animal_id === a.id).sort((x, y) => y.from_on.localeCompare(x.from_on) || y.created_at.localeCompare(x.created_at));
  const [status, setStatus] = useState(a.status === 'shelter' ? 'foster' : 'shelter');
  const [kennelId, setKennelId] = useState('');
  const contacts = useTable('contacts');
  const [contactId, setContactId] = useState('');
  const [c, setC] = useState({ full_name: '', phone: '', email: '', address: '', city: '', country: '' });
  const [withName, setWithName] = useState('');
  const [on, setOn] = useState(today());
  const [note, setNote] = useState('');
  const code = (id?: string) => kennels.find((k) => k.id === id)?.code;
  const latest = history[0];
  const backdated = latest && on < latest.from_on;
  const usesContact = ['foster', 'trial', 'adopted', 'returned'].includes(status);
  const needsWho = ['foster', 'trial', 'adopted'].includes(status);
  const picked = contacts.find((x) => x.id === contactId);
  const isNew = contactId === '__new';
  const whoOk = !needsWho || (picked || (isNew && c.full_name.trim()));
  const setField = (k: string, v: string) => setC((x) => ({ ...x, [k]: v }));

  const save = () => {
    let contact = picked ?? null;
    if (usesContact && isNew && c.full_name.trim()) {
      contact = insert('contacts', {
        kind: status === 'foster' ? 'foster' : 'adopter', full_name: c.full_name.trim(), phone: c.phone.trim(), email: c.email.trim(),
        address: c.address.trim(), city: c.city.trim(), country: c.country.trim(), notes: '', created_by: me.id, created_at: nowIso(), updated_at: nowIso(),
      });
    }
    insert('animal_locations', {
      animal_id: a.id, status, kennel_id: status === 'shelter' ? kennelId || null : null,
      contact_id: usesContact && contact ? contact.id : null,
      with_name: usesContact && contact ? contact.full_name : withName.trim(),
      with_contact: usesContact && contact ? [contact.phone, contact.email].filter(Boolean).join(' · ') : '',
      country: usesContact && contact ? contact.country ?? '' : '', from_on: on, note: note.trim(), created_by: me.id, created_at: nowIso(),
    });
    // show the change straight away; the server confirms it
    if (!backdated) update('animals', { id: a.id }, { status, status_since: on, in_shelter: status === 'shelter', kennel_id: status === 'shelter' ? kennelId || null : null });
    setWithName(''); setNote(''); setContactId(''); setC({ full_name: '', phone: '', email: '', address: '', city: '', country: '' });
    toast(backdated ? 'Added to history' : `${a.name}: ${STATUS[status].label}`);
  };

  return (
    <>
      <section className="card">
        <h2 className="h">Record a move</h2>
        <label className="field">
          <span>Moving to</span>
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            {STATUS_ORDER.map((k) => <option key={k} value={k}>{STATUS[k].label}</option>)}
          </select>
        </label>
        {status === 'shelter' && kennels.some((k) => k.active && k.species === a.species) && (
          <label className="field"><span>Kennel</span>
            <select value={kennelId} onChange={(e) => setKennelId(e.target.value)}>
              <option value="">—</option>
              {kennels.filter((k) => k.active && k.species === a.species).map((k) => <option key={k.id} value={k.id}>{k.code}</option>)}
            </select>
          </label>
        )}
        {usesContact && (
          <label className="field">
            <span>{status === 'foster' ? 'Foster carer' : status === 'returned' ? 'Owner' : 'Adopter'}</span>
            <select value={contactId} onChange={(e) => setContactId(e.target.value)}>
              <option value="">Choose…</option>
              <option value="__new">+ New person</option>
              {contacts.slice().sort((x, y) => x.full_name.localeCompare(y.full_name)).map((x) => <option key={x.id} value={x.id}>{x.full_name}{x.city || x.country ? ` · ${[x.city, x.country].filter(Boolean).join(', ')}` : ''}</option>)}
            </select>
          </label>
        )}
        {usesContact && isNew && (
          <div className="panel">
            <label className="field"><span>Full name</span><input value={c.full_name} onChange={(e) => setField('full_name', e.target.value)} autoComplete="off" /></label>
            <div className="grid2">
              <label className="field"><span>Phone</span><input type="tel" value={c.phone} onChange={(e) => setField('phone', e.target.value)} /></label>
              <label className="field"><span>Email</span><input type="email" value={c.email} onChange={(e) => setField('email', e.target.value)} /></label>
            </div>
            <label className="field"><span>Address</span><textarea rows={2} value={c.address} onChange={(e) => setField('address', e.target.value)} /></label>
            <div className="grid2">
              <label className="field"><span>City</span><input value={c.city} onChange={(e) => setField('city', e.target.value)} /></label>
              <label className="field"><span>Country</span><input value={c.country} onChange={(e) => setField('country', e.target.value)} placeholder="e.g. Qatar, UK" /></label>
            </div>
          </div>
        )}
        {picked && <span className="t13">{[picked.phone, picked.email, [picked.city, picked.country].filter(Boolean).join(', ')].filter(Boolean).join(' · ')} · <Link to={`/contacts/${picked.id}`}>Edit details</Link></span>}
        {!usesContact && status !== 'shelter' && status !== 'deceased' && (
          <label className="field"><span>Where / who · optional</span><input value={withName} onChange={(e) => setWithName(e.target.value)} placeholder="e.g. adopter in the UK" /></label>
        )}
        <label className="field"><span>Date</span><input type="date" value={on} max={today()} onChange={(e) => setOn(e.target.value)} /></label>
        {backdated && <span className="note">This is earlier than the latest entry ({fmt(latest.from_on)}), so it's added to the history without changing where {a.name} is now.</span>}
        <label className="field"><span>Note · optional</span><input value={note} onChange={(e) => setNote(e.target.value)} /></label>
        <button className="btn" disabled={!whoOk} onClick={save}>{whoOk ? 'Save move' : 'Choose who they are with'}</button>
      </section>
      <section className="card tight">
        <h2 className="h" style={{ paddingBottom: 6 }}>Where {a.name} has been</h2>
        {!history.length && <Empty>No history yet.</Empty>}
        {history.map((l, i) => {
          const s = STATUS[l.status] ?? STATUS.other;
          const until = i > 0 ? history[i - 1].from_on : null;
          return (
            <div key={l.id} className="row" style={{ flexDirection: 'column', gap: 4 }}>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                <span className="chip" style={{ background: s.bg, color: s.fg }}>{s.label}{l.status === 'shelter' && code(l.kennel_id) ? ` · ${code(l.kennel_id)}` : ''}</span>
                <span className="t13">{fmt(l.from_on)}{until ? ` – ${fmt(until)}` : ' – now'}</span>
              </div>
              {l.contact_id
                ? <ContactLine id={l.contact_id} fallback={l.with_name} />
                : (l.with_name || l.country) && <span className="t14">{[l.with_name, l.with_contact, l.country].filter(Boolean).join(' · ')}</span>}
              <span className="t13">{[l.note, l.created_by ? name(l.created_by) : ''].filter(Boolean).join(' · ')}</span>
            </div>
          );
        })}
      </section>
    </>
  );
}

function ContactLine({ id, fallback }: { id: string; fallback: string }) {
  const p = useTable('contacts').find((x) => x.id === id);
  if (!p) return <span className="t14">{fallback}</span>;
  return (
    <Link to={`/contacts/${p.id}`} className="t14" style={{ color: 'inherit' }}>
      <b>{p.full_name}</b> ({CONTACT_KIND[p.kind]}) · {[p.phone, p.email, [p.city, p.country].filter(Boolean).join(', ')].filter(Boolean).join(' · ')}
    </Link>
  );
}

// ---------- Photos & files ----------
function Files({ a }: { a: Row }) {
  const { me } = useAuth();
  const files = useTable('animal_files').filter((f) => f.animal_id === a.id).sort((x, y) => y.created_at.localeCompare(x.created_at));
  const [blobs, setBlobs] = useState<Blob[]>([]);
  const [caption, setCaption] = useState('');
  const [isDoc, setIsDoc] = useState(false);
  const add = () => {
    if (!blobs.length) return;
    let main = a.photo_path;
    blobs.forEach((blob, i) => {
      const kind = blob.type.startsWith('video/') ? 'video' : blob.type.startsWith('image/') && !isDoc ? 'photo' : 'document';
      const path = queueUpload(kind === 'document' ? 'certificates' : 'photos', blob, 'animals');
      insert('animal_files', { animal_id: a.id, kind, path, caption: caption.trim(), is_public: false, phase: 'now', sort: i, created_by: me.id, created_at: new Date(Date.now() + i).toISOString() });
      if (kind === 'photo' && !main) { main = path; update('animals', { id: a.id }, { photo_path: path }); }
    });
    toast(`${blobs.length} added`);
    setBlobs([]); setCaption(''); setIsDoc(false);
  };
  const anyImage = blobs.some((b) => b.type.startsWith('image/'));
  return (
    <>
      <section className="card">
        <h2 className="h">Add photos, videos or documents</h2>
        <MultiPhotoPicker value={blobs} onChange={setBlobs} label="Photos, videos, passport scans or PDFs" accept="image/*,video/*,application/pdf" />
        {blobs.length > 0 && <span className="note">Tap × on any you don't want before adding.</span>}
        <label className="field"><span>Caption · optional{blobs.length > 1 ? ' · goes on all of them' : ''}</span><input value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="e.g. Pet passport page 3" /></label>
        {anyImage && (
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 14 }}>
            <input type="checkbox" checked={isDoc} onChange={(e) => setIsDoc(e.target.checked)} style={{ width: 20, height: 20 }} /> {blobs.filter((b) => b.type.startsWith('image/')).length > 1 ? 'The photos are document scans' : 'The photo is a document scan'} (passport, certificate), keep private
          </label>
        )}
        <button className="btn" disabled={!blobs.length} onClick={add}>{blobs.length > 1 ? `Add ${blobs.length}` : 'Add'}</button>
      </section>
      <section className="card tight">
        <h2 className="h" style={{ paddingBottom: 6 }}>Photos & files · {files.length}</h2>
        {!files.length && <Empty>None yet.</Empty>}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: 12 }}>
          {files.map((f) => (
            <div key={f.id} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <StoredImage bucket={f.kind === 'document' ? 'certificates' : 'photos'} path={f.path} alt={f.caption} />
              <span className="t13">{f.caption || (f.kind === 'photo' ? 'Photo' : f.kind === 'video' ? 'Video' : 'Document')} · {fmt(today(new Date(f.created_at)))}</span>
              {f.kind === 'photo' && (a.photo_path === f.path
                ? <span className="ok" style={{ fontSize: 13 }}>Main photo</span>
                : <button className="btn link sm" style={{ alignSelf: 'flex-start', minHeight: 28, padding: 0 }} onClick={() => { update('animals', { id: a.id }, { photo_path: f.path }); toast('Main photo set'); }}>Make main photo</button>)}
              {(f.kind === 'photo' || f.kind === 'video') && (
                <>
                  <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 13 }}>
                    <input type="checkbox" checked={!!f.is_public} onChange={(e) => { update('animal_files', { id: f.id }, { is_public: e.target.checked }); toast(e.target.checked ? 'Shown on website' : 'Hidden from website'); }} style={{ width: 18, height: 18 }} /> On website
                  </label>
                  {f.is_public && f.kind === 'photo' && (
                    <select className="input" style={{ minHeight: 34, fontSize: 13, padding: '4px 8px' }} value={f.phase ?? 'now'} aria-label="Before or now" onChange={(e) => update('animal_files', { id: f.id }, { phase: e.target.value })}>
                      <option value="now">Now</option>
                      <option value="before">Before (rescue day)</option>
                    </select>
                  )}
                </>
              )}
              <ManageButton table="animal_files" row={f} label={f.caption || 'this file'} />
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

// ---------- History (audit log) ----------
function History({ a }: { a: Row }) {
  const { name } = useProfiles();
  const kennels = useTable('kennels');
  const types = useTable('treatment_types');
  const [rows, setRows] = useState<Row[] | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    let live = true;
    supabase.from('animal_audit').select('*').eq('animal_id', a.id).order('changed_at', { ascending: false }).limit(300).then(({ data, error }) => {
      if (!live) return;
      if (error) setErr(navigator.onLine ? error.message : 'History needs a connection.');
      else setRows(data ?? []);
    });
    return () => {
      live = false;
    };
  }, [a.id, a.updated_at]);

  const show = (k: string, v: any): string => {
    if (v == null || v === '') return '—';
    if (k === 'kennel_id') return kennels.find((x) => x.id === v)?.code ?? '—';
    if (k === 'type_id') return types.find((x) => x.id === v)?.name ?? '—';
    if (k === 'status') return STATUS[v]?.label ?? v;
    if (typeof v === 'boolean') return v ? 'Yes' : 'No';
    if (/_path$/.test(k)) return 'file';
    if (/^\d{4}-\d{2}-\d{2}$/.test(String(v))) return shortDate(v);
    return String(v);
  };

  // Updates are stored either as {field: [old, new]} or as whole rows {old: {...}, new: {...}}; read both.
  const diff = (r: Row): Record<string, [any, any]> => {
    const c = (r.changes ?? {}) as Record<string, any>;
    if (c.old && c.new && typeof c.old === 'object' && !Array.isArray(c.old)) {
      const out: Record<string, [any, any]> = {};
      for (const k of Object.keys(c.new)) {
        if (k === 'updated_at' || k === 'updated_by') continue;
        if (JSON.stringify(c.old[k]) !== JSON.stringify(c.new[k])) out[k] = [c.old[k], c.new[k]];
      }
      return out;
    }
    const out: Record<string, [any, any]> = {};
    for (const [k, v] of Object.entries(c)) if (Array.isArray(v) && v.length === 2) out[k] = [v[0], v[1]];
    return out;
  };

  const items = useMemo(() => (rows ?? []).filter((r) => {
    if (r.action === 'update' && !Object.keys(diff(r)).length) return false;
    // location moves already appear as their own entry
    if (r.table_name === 'animals' && r.action === 'update') {
      const keys = Object.keys(diff(r));
      return !keys.every((k) => ['status', 'status_since', 'kennel_id'].includes(k));
    }
    return true;
  }), [rows]);

  return (
    <section className="card tight">
      <h2 className="h" style={{ paddingBottom: 6 }}>Who changed what</h2>
      {err && <span className="bad">{err}</span>}
      {!rows && !err && <Empty>Loading…</Empty>}
      {rows && !items.length && <Empty>No changes recorded yet.</Empty>}
      {items.map((r) => {
        const what = TABLE_LABEL[r.table_name] ?? r.table_name;
        const verb = r.action === 'insert' ? 'added' : r.action === 'delete' ? 'deleted' : 'changed';
        const c = r.changes as Record<string, any>;
        const lines =
          r.action === 'update'
            ? Object.entries(diff(r)).map(([k, [o, n]]) => `${FIELD_LABEL[k] ?? k}: ${show(k, o)} → ${show(k, n)}`)
            : [c.name ?? c.title ?? (c.status ? STATUS[c.status]?.label : '') ?? '', c.given_on ? `given ${shortDate(c.given_on)}` : '', c.from_on ? `from ${shortDate(c.from_on)}` : '', c.with_name ?? '']
                .filter(Boolean)
                .slice(0, 3);
        return (
          <div key={r.id} className="row" style={{ flexDirection: 'column', gap: 2 }}>
            <span className="t15">{what} {verb}</span>
            <span className="t13">{shortDate(today(new Date(r.changed_at)))} {timeOf(r.changed_at)} · {r.changed_by ? name(r.changed_by) : 'System'}</span>
            {lines.map((l, i) => <span key={i} className="t13" style={{ color: 'var(--ink-2)' }}>{l}</span>)}
          </div>
        );
      })}
    </section>
  );
}
