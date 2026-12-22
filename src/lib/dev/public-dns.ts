import dns from 'node:dns';

/**
 * Development only. Some Wi-Fi routers and phone hotspots often cannot find the address of Supabase or Resend, although
 * the internet works. When the computer's own lookup fails, this asks a public one (1.1.1.1, then 8.8.8.8) instead.
 * The live app runs on a server with working lookup, so it does not use this.
 */
export function usePublicDnsWhenNeeded(): void {
  const marked = dns as typeof dns & { impactosPatched?: boolean };
  if (marked.impactosPatched) return;
  marked.impactosPatched = true;
  const own = dns.lookup as unknown as (host: string, options: dns.LookupOptions, done: Done) => void;
  const resolver = new dns.Resolver({ timeout: 3000, tries: 2 });
  resolver.setServers(['1.1.1.1', '8.8.8.8']);
  const found = new Map<string, { addresses: string[]; until: number }>();

  const lookup = (host: string, second: unknown, third?: Done) => {
    const done = (third ?? second) as Done;
    const options: dns.LookupOptions = typeof second === 'number' ? { family: second } : typeof second === 'object' && second ? (second as dns.LookupOptions) : {};
    const answer = (addresses: string[]) => (options.all ? done(null, addresses.map((address) => ({ address, family: 4 }))) : done(null, addresses[0]!, 4));
    const known = found.get(host);
    if (known && known.until > Date.now()) return void process.nextTick(answer, known.addresses);
    own(host, options, (error, address, family) => {
      if (!error || !['EAI_AGAIN', 'ENOTFOUND'].includes(error.code ?? '') || !host.includes('.') || host.endsWith('.localhost')) return done(error, address, family);
      resolver.resolve4(host, (failed, addresses) => {
        if (failed || !addresses.length) return done(error, address, family);
        console.warn(`[dev] This network could not find ${host}; used public DNS instead.`);
        found.set(host, { addresses, until: Date.now() + 5 * 60_000 });
        answer(addresses);
      });
    });
  };
  dns.lookup = lookup as unknown as typeof dns.lookup;
}

type Done = (error: NodeJS.ErrnoException | null, address?: string | dns.LookupAddress[], family?: number) => void;
