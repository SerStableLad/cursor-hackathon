// Minimal in-memory Convex-like harness for unit tests.

type TableName =
  | "users"
  | "baziSnapshots"
  | "snapshots"
  | "characterCards"
  | "forecasts"
  | "fengshuiAreas"
  | "fengshuiRecommendations"
  | "fengshuiRecos"
  | "dailyTasks"
  | "logs"
  | "relationships"
  | "relationshipInvites";

type Doc = Record<string, any> & { _id: string; _creationTime: number };

class InMemoryDB {
  private tables = new Map<TableName, Map<string, Doc>>();
  private counters = new Map<TableName, number>();
  private now = 1;

  constructor() {
    const names: TableName[] = [
      "users",
      "baziSnapshots",
      "snapshots",
      "characterCards",
      "forecasts",
      "fengshuiAreas",
      "fengshuiRecommendations",
      "fengshuiRecos",
      "dailyTasks",
      "logs",
      "relationships",
      "relationshipInvites",
    ];
    for (const n of names) {
      this.tables.set(n, new Map());
      this.counters.set(n, 0);
    }
  }

  private alloc(table: TableName) {
    const c = (this.counters.get(table) || 0) + 1;
    this.counters.set(table, c);
    return `${table}:${c}`;
  }

  async insert(table: TableName, doc: Record<string, any>): Promise<string> {
    const id = this.alloc(table);
    const full: Doc = { _id: id, _creationTime: this.now++, ...doc } as any;
    this.tables.get(table)!.set(id, full);
    return id;
  }

  async get(id: string): Promise<Doc | null> {
    const [table] = id.split(":") as [TableName, string];
    return this.tables.get(table)?.get(id) ?? null;
  }

  async patch(id: string, update: Record<string, any>): Promise<void> {
    const [table] = id.split(":") as [TableName, string];
    const m = this.tables.get(table)!;
    const prev = m.get(id);
    if (!prev) throw new Error("not found");
    m.set(id, { ...prev, ...update });
  }

  async delete(id: string): Promise<void> {
    const [table] = id.split(":") as [TableName, string];
    const m = this.tables.get(table)!;
    m.delete(id);
  }

  query(table: TableName) {
    const items = Array.from(this.tables.get(table)!.values());
    let where: Record<string, any> = {};
    let orderBy: "asc" | "desc" | null = null;
    return {
      withIndex: (_name: string, pred: (q: any) => any) => {
        const conds: Record<string, any> = {};
        pred({
          eq: (field: string, value: any) => {
            conds[field] = value;
            return {
              eq: (f2: string, v2: any) => {
                conds[f2] = v2;
                return this; // not used further
              },
            };
          },
        });
        where = conds;
        return {
          unique: async () => {
            const rows = items.filter((d) => Object.entries(where).every(([k, v]) => (d as any)[k] === v));
            if (rows.length === 0) return undefined;
            if (rows.length > 1) throw new Error("Expected unique result");
            return rows[0];
          },
          collect: async () => {
            let rows = items.filter((d) => Object.entries(where).every(([k, v]) => (d as any)[k] === v));
            if (orderBy) {
              if ((rows[0] as any)?.sortOrder !== undefined) {
                rows = rows.sort((a: any, b: any) =>
                  orderBy === "asc" ? a.sortOrder - b.sortOrder : b.sortOrder - a.sortOrder
                );
              } else {
                rows = rows.sort((a, b) =>
                  orderBy === "asc" ? a._creationTime - b._creationTime : b._creationTime - a._creationTime
                );
              }
            }
            return rows;
          },
          order: (dir: "asc" | "desc") => {
            orderBy = dir;
            return {
              collect: async () => {
                let rows = items.filter((d) => Object.entries(where).every(([k, v]) => (d as any)[k] === v));
                if ((rows[0] as any)?.sortOrder !== undefined) {
                  rows = rows.sort((a: any, b: any) => (dir === "asc" ? a.sortOrder - b.sortOrder : b.sortOrder - a.sortOrder));
                } else {
                  rows = rows.sort((a, b) => (dir === "asc" ? a._creationTime - b._creationTime : b._creationTime - a._creationTime));
                }
                return rows;
              },
            };
          },
          take: async (n: number) => {
            let rows = items.filter((d) => Object.entries(where).every(([k, v]) => (d as any)[k] === v));
            return rows.slice(0, n);
          },
        };
      },
      order: (dir: "asc" | "desc") => {
        orderBy = dir;
        return {
          take: async (n: number) => {
            const sorted = items.sort((a, b) => (dir === "asc" ? a._creationTime - b._creationTime : b._creationTime - a._creationTime));
            return sorted.slice(0, n);
          },
        };
      },
      take: async (n: number) => items.slice(0, n),
    };
  }
}

export function createCtx(subject: string) {
  const db = new InMemoryDB();
  const auth = {
    async getUserIdentity() {
      return { subject } as any;
    },
  };
  const ctx: any = {
    db,
    auth,
    scheduler: {
      async runAfter() {
        // no-op scheduler stub for action tests
      },
    },
  };

  ctx.runQuery = async (fn: any, args: Record<string, any>) => {
    if (typeof fn === 'function') return await fn(ctx, args)
    if (fn?.handler) return await fn.handler(ctx, args)
    throw new Error('Unsupported query callable in harness')
  }

  ctx.runMutation = async (fn: any, args: Record<string, any>) => {
    if (typeof fn === 'function') return await fn(ctx, args)
    if (fn?.handler) return await fn.handler(ctx, args)
    throw new Error('Unsupported mutation callable in harness')
  }

  return ctx;
}

export type TestCtx = ReturnType<typeof createCtx>;
