/**
 * The admin's own forms (form_sections and form_fields), as the app draws and checks them. Used in the browser and on
 * the server. The database checks every saved value again with app.check_form, so these checks only give clearer messages.
 */
export type FlexType =
  | 'text' | 'long_text' | 'number' | 'money' | 'date' | 'yes_no' | 'choice' | 'multi_choice'
  | 'phone' | 'email' | 'last4' | 'file' | 'branch' | 'staff';
export type FlexOption = { value: string; label: string; active: boolean };
export type FlexField = {
  id: string; key: string; label: string; help: string | null; type: FlexType; required: boolean; locked: boolean;
  /** Set when the value is kept in its own column, such as name or status. */
  core: string | null;
  options: FlexOption[]; min: number | null; max: number | null;
  /** The types the field is for. Empty means every type. */
  typeIds: string[]; showInList: boolean; searchable: boolean; active: boolean;
};
export type FlexSection = {
  id: string; key: string; name: string; storage: 'main' | 'single' | 'list'; isPrivate: boolean; active: boolean;
  typeIds: string[]; fields: FlexField[];
};
export type FlexRecordType = { id: string; key: string; name: string; countsAs: string; active: boolean };
export type FlexForm = { types: FlexRecordType[]; sections: FlexSection[] };
/** What the browser sends: text, a list of choices, or a tick. */
export type RawValue = string | string[] | boolean;
export type FlexValue = string | number | boolean | string[] | null;

export const forType = (typeIds: string[], typeId: string | null | undefined) => typeIds.length === 0 || (!!typeId && typeIds.includes(typeId));
/** The sections and fields a record of this type shows. Hidden ones keep their saved values. */
export const shownSections = (form: FlexForm, storage: 'main' | 'tabs', typeId: string | null | undefined) =>
  form.sections
    .filter((s) => s.active && (storage === 'main' ? s.storage === 'main' : s.storage !== 'main') && forType(s.typeIds, typeId))
    .map((s) => ({ ...s, fields: s.fields.filter((f) => f.active && forType(f.typeIds, typeId)) }));
export const inputName = (key: string) => `x_${key}`;

/** Reads the answers of these fields from a submitted form. */
export function readFlex(fields: FlexField[], fd: FormData): Record<string, RawValue> {
  const out: Record<string, RawValue> = {};
  for (const f of fields) {
    const name = inputName(f.key);
    if (f.type === 'multi_choice') out[f.key] = fd.getAll(name).map(String).filter(Boolean);
    else if (f.type === 'yes_no') out[f.key] = fd.get(name) === 'on';
    else out[f.key] = String(fd.get(name) ?? '').trim();
  }
  return out;
}

const NUMBER = /^-?\d{1,12}(\.\d{1,4})?$/;
const MONEY = /^\d{1,11}(\.\d{1,2})?$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const PHONE = /^\+?[0-9][0-9 ()-]{5,19}$/;
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Turns the answers into the values that are saved, and finds the first problem of each field. Error texts are keys
 * under `admin.errors`. `old` holds the values saved before: a choice the admin has since hidden stays valid.
 */
export function checkFlex(fields: FlexField[], raw: Record<string, unknown>, old: Record<string, unknown> = {}) {
  const values: Record<string, FlexValue> = {};
  const errors: Record<string, string> = {};
  for (const f of fields) {
    const r = raw[f.key];
    const empty = r === undefined || r === null || r === '' || (Array.isArray(r) && r.length === 0);
    if (empty) {
      if (f.required) errors[f.key] = 'required';
      values[f.key] = null;
      continue;
    }
    const text = typeof r === 'string' ? r.trim() : '';
    const allowed = (v: string) => f.options.some((o) => o.value === v && (o.active || v === old[f.key] || (Array.isArray(old[f.key]) && (old[f.key] as string[]).includes(v))));
    let bad: string | undefined;
    let value: FlexValue = text;
    switch (f.type) {
      case 'number': {
        const s = text.replace(/,/g, '');
        if (!NUMBER.test(s)) bad = 'numberInvalid';
        else {
          value = Number(s);
          if ((f.min !== null && value < f.min) || (f.max !== null && value > f.max)) bad = 'numberRange';
        }
        break;
      }
      case 'money': {
        const s = text.replace(/[,\s₹]/g, '');
        if (!MONEY.test(s)) bad = 'amountInvalid';
        else {
          value = Number(s);
          if ((f.min !== null && value < f.min) || (f.max !== null && value > f.max)) bad = 'numberRange';
        }
        break;
      }
      case 'yes_no':
        value = r === true || r === 'true' || r === 'on';
        break;
      case 'date':
        if (!DATE.test(text) || Number.isNaN(Date.parse(text))) bad = 'dateInvalid';
        break;
      case 'choice':
        if (!allowed(text)) bad = 'choiceInvalid';
        break;
      case 'multi_choice': {
        const list = (Array.isArray(r) ? r : [r]).map(String);
        if (!list.every(allowed)) bad = 'choiceInvalid';
        value = [...new Set(list)];
        break;
      }
      case 'phone':
        if (!PHONE.test(text)) bad = 'phoneInvalid';
        break;
      case 'email':
        if (!EMAIL.test(text) || text.length > 254) bad = 'emailInvalid';
        break;
      case 'last4':
        if (!/^\d{4}$/.test(text)) bad = 'last4Invalid';
        break;
      case 'file':
        if (!UUID.test(text)) bad = 'invalid';
        break;
      case 'branch':
      case 'staff':
        if (!allowed(text)) bad = 'choiceInvalid';
        break;
      default:
        if (text.length > (f.type === 'long_text' ? 5000 : 500)) bad = 'nameLong';
    }
    if (bad) errors[f.key] = bad;
    values[f.key] = value;
  }
  return { values, errors };
}

/** Splits checked values into the record's own columns and the admin's fields. Empty admin fields are left out. */
export function splitFlex(fields: FlexField[], values: Record<string, FlexValue>) {
  const core: Record<string, FlexValue> = {};
  const data: Record<string, FlexValue> = {};
  for (const f of fields) {
    const v = values[f.key] ?? null;
    if (f.core) core[f.core] = v;
    else if (v !== null && v !== undefined) data[f.key] = v;
  }
  return { core, data };
}

/** Shows a saved value as text, for lists, profiles and reports. */
export function showFlex(f: FlexField, v: unknown, yes: string, no: string): string {
  if (v === null || v === undefined || v === '') return '';
  if (f.type === 'yes_no') return v ? yes : no;
  if (f.type === 'multi_choice' && Array.isArray(v)) return v.map((x) => f.options.find((o) => o.value === x)?.label ?? String(x)).join(', ');
  if (f.type === 'choice' || f.type === 'branch' || f.type === 'staff') return f.options.find((o) => o.value === v)?.label ?? String(v);
  return String(v);
}
