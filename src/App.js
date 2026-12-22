import { useCallback, useEffect, useState } from 'react';
import Store from './components/Store';
import Admin from './components/Admin';

const read = () => window.location.hash.replace('#', '') || 'shop';

export default function App() {
  const [view, setView] = useState(read);
  useEffect(() => {
    const onHash = () => { setView(read()); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  const go = useCallback((next) => { window.location.hash = next; }, []);
  return view === 'admin' ? <Admin onExit={() => go('shop')} /> : <Store view={view} go={go} />;
}
