// Redis di memori untuk tes koneksi MCP: hanya perintah yang dipakai
// `@/lib/mcp-connection`, dengan TTL mengikuti `Date.now()` agar jam palsu berlaku.

type Entry = { value: string; expiresAt: number | null };
type SetOptions = { ex?: number; xx?: boolean; keepTtl?: boolean };

export function createFakeRedis() {
  const values = new Map<string, Entry>();
  const sorted = new Map<string, Map<string, number>>();

  function live(key: string) {
    const entry = values.get(key);
    if (entry && entry.expiresAt !== null && entry.expiresAt <= Date.now()) {
      values.delete(key);
      return undefined;
    }
    return entry;
  }
  const read = (key: string) => {
    const entry = live(key);
    return entry ? (JSON.parse(entry.value) as unknown) : null;
  };

  const commands = {
    get: async (key: string) => read(key),
    getdel: async (key: string) => {
      const value = read(key);
      values.delete(key);
      return value;
    },
    mget: async (...keys: string[]) => keys.map(read),
    set: async (key: string, value: unknown, options: SetOptions = {}) => {
      const current = live(key);
      if (options.xx && !current) return null;
      values.set(key, {
        value: JSON.stringify(value),
        expiresAt: options.keepTtl
          ? (current?.expiresAt ?? null)
          : options.ex
            ? Date.now() + options.ex * 1000
            : null,
      });
      return "OK";
    },
    del: async (key: string) => Number(values.delete(key)),
    zadd: async (key: string, { score, member }: { score: number; member: string }) => {
      const set = sorted.get(key) ?? new Map<string, number>();
      set.set(member, score);
      sorted.set(key, set);
      return 1;
    },
    zrange: async (key: string, start: number, stop: number, options: { rev?: boolean } = {}) => {
      const members = [...(sorted.get(key) ?? [])]
        .sort((left, right) => left[1] - right[1])
        .map(([member]) => member);
      if (options.rev) members.reverse();
      return members.slice(start, stop === -1 ? undefined : stop + 1);
    },
    zrem: async (key: string, ...members: string[]) => {
      for (const member of members) sorted.get(key)?.delete(member);
      return members.length;
    },
    expire: async () => 1,
  };

  return {
    ...commands,
    multi() {
      const queue: (() => Promise<unknown>)[] = [];
      const transaction: Record<string, unknown> = {
        exec: async () => {
          const results = [];
          for (const run of queue) results.push(await run());
          return results;
        },
      };
      for (const [name, command] of Object.entries(commands))
        transaction[name] = (...args: unknown[]) => {
          queue.push(() => (command as (...args: unknown[]) => Promise<unknown>)(...args));
          return transaction;
        };
      return transaction;
    },
    /** Semua nilai mentah, untuk memastikan token tidak tersimpan apa adanya. */
    dump: () => JSON.stringify([[...values], [...sorted].map(([key, set]) => [key, [...set]])]),
    clear() {
      values.clear();
      sorted.clear();
    },
  };
}
