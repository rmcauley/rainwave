import type { Routes } from './router';

function navigateTo<T extends keyof Routes>(to: T | undefined, param: Routes[T][1]): void {
  if (to === undefined) {
    window.location.assign('#!/');
  } else {
    let query = `#!/${to}`;
    if (param) {
      query += `/${param}`;
    }
    window.location.assign(query);
  }
}

export { navigateTo };
