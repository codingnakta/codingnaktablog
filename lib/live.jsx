import { useEffect, useState } from 'react';

export async function requestJson(path, options) {
  const response = await fetch(path, { cache: 'no-store', ...options });
  if (response.status === 401 && location.pathname !== '/login/') {
    location.assign('/login/?next=' + encodeURIComponent(location.pathname + location.search));
  }
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || '불러오지 못했어요. 다시 시도해 주세요.');
  return data;
}

export function useResource(path, initial) {
  const [state, setState] = useState({});
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    requestJson(path, {signal:controller.signal})
      .then(data => setState({path, data}))
      .catch(error => {
        if (!controller.signal.aborted) setState({path, error:error.message});
      });
    return () => controller.abort();
  }, [path]);
  return state.path === path ? { data:state.data ?? initial, error:state.error, loading:false } : { data:initial, loading:!!path };
}

// For lists managed in another tab (categories, projects): reload whenever this tab regains focus.
export function useFocusRefresh(path) {
  const [state, setState] = useState({ data:null, error:'' });
  useEffect(() => {
    const load = () => requestJson(path)
      .then(data => setState({ data, error:'' }))
      .catch(error => setState(current => ({ ...current, error:error.message })));
    load();
    window.addEventListener('focus', load);
    return () => window.removeEventListener('focus', load);
  }, [path]);
  return state;
}
