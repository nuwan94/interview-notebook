// Spring's rules as small functions, used by the Spring demos.

/** Can the container create TransferService(AccountRepository accounts)? */
export function wire({ jdbc, memory, primary }) {
  const found = [jdbc && 'JdbcAccounts', memory && 'MemoryAccounts'].filter(Boolean);
  if (!found.length) return { error: 'NoSuchBeanDefinitionException', why: 'No bean implements AccountRepository.' };
  if (found.length === 1) return { bean: found[0] };
  return primary ? { bean: 'JdbcAccounts' } : { error: 'NoUniqueBeanDefinitionException', why: 'Expected one bean, but found two.' };
}

/** What Boot sets up for the jars and beans it finds. */
export function autoConfigure({ web, jdbc, h2, own }) {
  const beans = [];
  if (web) beans.push(['Tomcat on port 8080', 'boot'], ['DispatcherServlet', 'boot'], ['JSON converter', 'boot']);
  if (own && jdbc) beans.push(['your DataSource', 'you']);
  else if (jdbc && h2) beans.push(['DataSource for in-memory H2', 'boot']);
  const fails = jdbc && !own && !h2;
  if (jdbc && !fails) beans.push(['JdbcTemplate', 'boot'], ['transaction manager', 'boot']);
  return { beans, fails, stops: !fails && !web };
}

/** Which writes survive. method: the audit's propagation. fails: none, audit (caught by the caller) or transfer (after the audit). */
export function propagate(method, fails) {
  const own = method === 'REQUIRES_NEW';
  if (fails === 'none') return { transfer: true, audit: true };
  if (fails === 'transfer') return { transfer: false, audit: own, error: 'the transfer’s exception' };
  if (method === 'REQUIRED') return { transfer: false, audit: false, error: 'UnexpectedRollbackException' };
  return { transfer: true, audit: false };
}

/** Does @Transactional commit? */
export function commits({ thrown, rollbackFor, caught }) {
  if (thrown === 'none' || caught) return true;
  return thrown === 'checked' && !rollbackFor;
}

/** Where a request to POST /accounts ends. */
export function request({ token, path, method, body }) {
  if (!token) return { at: 0, status: 401, why: 'The security filter stops it. Spring MVC never sees the request.' };
  if (path !== '/accounts') return { at: 1, status: 404, why: 'No controller method is mapped to this path.' };
  if (method !== 'POST') return { at: 1, status: 405, why: 'The path exists, but not for this method.' };
  if (body === 'broken') return { at: 2, status: 400, why: 'Jackson cannot read the JSON, so there is no object to validate.' };
  if (body === 'negative') return { at: 3, status: 400, why: '@Positive fails. Your method is never called.' };
  return { at: 4, status: 201, why: 'Your method ran, and its result was written as JSON.' };
}

/** Queries needed to list n customers with their accounts. */
export const queries = (way, n) => (way === 'lazy' ? 1 + n : way === 'batch' ? 1 + Math.ceil(n / 50) : 1);
