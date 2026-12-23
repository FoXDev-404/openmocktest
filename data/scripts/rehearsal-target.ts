export function rehearsalTarget(database?: string, test?: string) {
  if (!database || database !== test ||
      !/^postgres(?:ql)?:\/\/[a-zA-Z0-9_]+(?::[a-zA-Z0-9_.~-]+)?@127\.0\.0\.1:[1-9]\d{0,4}\/omt_rehearsal_[a-z0-9_]+$/.test(database)) {
    throw new Error('Use matching disposable loopback URLs with an omt_rehearsal_ database.');
  }
  const url = new URL(database);
  return { database, name: url.pathname.slice(1), port: Number(url.port) };
}
