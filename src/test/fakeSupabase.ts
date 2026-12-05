import { vi } from 'vitest';

/**
 * An in-memory stand-in for the Supabase client. Tests never reach the network or a real database:
 * `src/test/setup.ts` replaces `src/supabase.ts` with the instance exported here.
 *
 * It supports just the query-builder calls Flowboard makes (select / insert / update / delete with
 * eq, order, single, maybeSingle), Realtime channels that tests can fire events into, and the auth
 * methods as `vi.fn()` spies.
 */

export type Row = Record<string, unknown>;
export type FakeError = Error & { code?: string };

type Op = 'select' | 'insert' | 'update' | 'delete';
type Result = { data: unknown; error: FakeError | null };

export interface Call {
  table: string;
  op: Op;
  payload?: Row;
  filters: [string, unknown][];
  select?: string;
}

class Query implements PromiseLike<Result> {
  private payload?: Row;
  private filters: [string, unknown][] = [];
  private orderBy?: string;
  private selected?: string;
  private mode: 'many' | 'single' | 'maybe' = 'many';

  constructor(
    private db: FakeDb,
    private table: string,
    private op: Op,
    payload?: Row,
  ) {
    this.payload = payload;
  }

  select(columns = '*') {
    this.selected = columns;
    return this;
  }
  eq(column: string, value: unknown) {
    this.filters.push([column, value]);
    return this;
  }
  order(column: string) {
    this.orderBy = column;
    return this;
  }
  single() {
    this.mode = 'single';
    return this;
  }
  maybeSingle() {
    this.mode = 'maybe';
    return this;
  }

  then<A = Result, B = never>(onfulfilled?: ((v: Result) => A | PromiseLike<A>) | null, onrejected?: ((r: unknown) => B | PromiseLike<B>) | null) {
    return Promise.resolve().then(() => this.run()).then(onfulfilled, onrejected);
  }

  private run(): Result {
    const call: Call = { table: this.table, op: this.op, payload: this.payload, filters: this.filters, select: this.selected };
    this.db.calls.push(call);

    const failure = this.db.takeFailure(this.table, this.op);
    if (failure) return { data: null, error: failure };

    const rows = this.db.tables[this.table] ?? (this.db.tables[this.table] = []);
    const matches = (r: Row) => this.filters.every(([c, v]) => r[c] === v);
    let result: Row[];

    if (this.op === 'insert') {
      const row: Row = { ...this.db.defaults(this.table), ...this.payload };
      rows.push(row);
      result = [row];
    } else if (this.op === 'update') {
      result = rows.filter(matches);
      for (const r of result) {
        const before = r.column_id;
        Object.assign(r, this.payload);
        // Mirrors the cards_before_update trigger: changing column sends the card to the end of it.
        if (this.table === 'cards' && r.column_id !== before) r.sort_at = new Date().toISOString();
      }
    } else if (this.op === 'delete') {
      result = rows.filter(matches);
      this.db.tables[this.table] = rows.filter((r) => !matches(r));
    } else {
      result = rows.filter(matches);
      const key = this.orderBy;
      if (key) result = [...result].sort((a, b) => String(a[key]).localeCompare(String(b[key])));
    }

    // Like PostgREST: a write only returns rows if .select() was chained on.
    if (this.op !== 'select' && this.selected === undefined) return { data: null, error: null };
    const cols = this.selected && this.selected !== '*' ? this.selected.split(',').map((c) => c.trim()) : null;
    const project = (r: Row) => (cols ? Object.fromEntries(cols.map((c) => [c, r[c]])) : { ...r });
    const out = result.map(project);

    if (this.mode === 'many') return { data: out, error: null };
    if (out.length === 1) return { data: out[0], error: null };
    if (out.length === 0 && this.mode === 'maybe') return { data: null, error: null };
    return { data: null, error: Object.assign(new Error('JSON object requested, multiple (or no) rows returned'), { code: 'PGRST116' }) };
  }
}

type Handler = (payload: { new: Row; old: Row }) => void;
interface Listener {
  event: string;
  table: string;
  handler: Handler;
}

class FakeChannel {
  listeners: Listener[] = [];
  constructor(public name: string) {}
  on(_type: string, filter: { event: string; table: string }, handler: Handler) {
    this.listeners.push({ event: filter.event, table: filter.table, handler });
    return this;
  }
  subscribe(cb?: (status: string) => void) {
    cb?.('SUBSCRIBED');
    return this;
  }
}

class FakeDb {
  tables: Record<string, Row[]> = {};
  calls: Call[] = [];
  channels: FakeChannel[] = [];
  private failures: { table: string; op: Op; error: FakeError }[] = [];

  defaults(table: string): Row {
    if (table === 'cards') return { description: '', assignee: null, due_date: null, sort_at: new Date().toISOString() };
    if (table === 'boards') return { id: crypto.randomUUID(), created_at: new Date().toISOString() };
    return {};
  }
  takeFailure(table: string, op: Op) {
    const i = this.failures.findIndex((f) => f.table === table && f.op === op);
    return i === -1 ? null : this.failures.splice(i, 1)[0].error;
  }
  failNext(table: string, op: Op, error: string | { message: string; code?: string } = 'boom') {
    const { message, code } = typeof error === 'string' ? { message: error, code: undefined } : error;
    // Real PostgrestErrors are Error instances; the UI relies on that to show their message.
    this.failures.push({ table, op, error: Object.assign(new Error(message), { code }) });
  }
}

function createFake() {
  const db = new FakeDb();
  const user = { id: 'user-1', email: 'me@example.com' };

  const supabase = {
    from: (table: string) => ({
      select: (cols?: string) => new Query(db, table, 'select').select(cols ?? '*'),
      insert: (payload: Row) => new Query(db, table, 'insert', payload),
      update: (payload: Row) => new Query(db, table, 'update', payload),
      delete: () => new Query(db, table, 'delete'),
    }),
    channel: vi.fn((name: string) => {
      const ch = new FakeChannel(name);
      db.channels.push(ch);
      return ch;
    }),
    removeChannel: vi.fn((ch: FakeChannel) => {
      db.channels = db.channels.filter((c) => c !== ch);
    }),
    auth: {
      getUser: vi.fn(async () => ({ data: { user }, error: null })),
      getSession: vi.fn(async (): Promise<{ data: { session: unknown }; error: null }> => ({ data: { session: null }, error: null })),
      onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
      signInWithPassword: vi.fn(async (_c: unknown): Promise<{ error: unknown }> => ({ error: null })),
      signInWithOtp: vi.fn(async (_c: unknown): Promise<{ error: unknown }> => ({ error: null })),
      signUp: vi.fn(async (_c: unknown): Promise<{ data: { session: unknown }; error: unknown }> => ({ data: { session: null }, error: null })),
      resetPasswordForEmail: vi.fn(async (_e: string, _o?: unknown): Promise<{ error: unknown }> => ({ error: null })),
      updateUser: vi.fn(async (_a: unknown): Promise<{ error: unknown }> => ({ error: null })),
      signOut: vi.fn(async () => ({ error: null })),
    },
  };

  /** Fire a Realtime change at every subscribed listener for the table and event. */
  function emit(table: string, event: 'INSERT' | 'UPDATE' | 'DELETE', payload: { new?: Row; old?: Row }) {
    for (const ch of db.channels)
      for (const l of ch.listeners)
        if (l.table === table && (l.event === event || l.event === '*')) l.handler({ new: payload.new ?? {}, old: payload.old ?? {} });
  }

  function reset() {
    db.tables = {};
    db.calls = [];
    db.channels = [];
    db['failures'] = [];
    user.email = 'me@example.com';
    for (const fn of Object.values(supabase.auth)) fn.mockClear();
    supabase.channel.mockClear();
    supabase.removeChannel.mockClear();
  }

  return { supabase, db, emit, reset, user };
}

export const fake = createFake();
export const supabase = fake.supabase;

/** Seed a table (replacing its rows). */
export function seed(table: string, rows: Row[]) {
  fake.db.tables[table] = rows.map((r) => ({ ...r }));
}

export const cardRow = (over: Row = {}): Row => ({
  id: crypto.randomUUID(),
  board_id: 'board-1',
  title: 'A card',
  description: '',
  assignee: null,
  priority: 'Medium',
  due_date: null,
  column_id: 'backlog',
  sort_at: '2026-01-01T00:00:00.000Z',
  ...over,
});
