const key = 'politik-election-basis';
const changes = new EventTarget();
let allEligible = false;
try { allEligible = localStorage.getItem(key) === 'electorate'; } catch { /* Storage is optional. */ }

export const usesElectorate = () => allEligible;

export function bindElectionBasis(select, render) {
  const controller = new AbortController();
  const { signal } = controller;
  changes.addEventListener('change', () => {
    select.value = usesElectorate() ? 'electorate' : 'valid';
    render?.();
  }, { signal });
  select.value = usesElectorate() ? 'electorate' : 'valid';
  select.addEventListener('change', () => {
    allEligible = select.value === 'electorate';
    try { localStorage.setItem(key, select.value); } catch { /* Storage is optional. */ }
    changes.dispatchEvent(new Event('change'));
  }, { signal });
  return () => controller.abort();
}
