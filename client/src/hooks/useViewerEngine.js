import { useEffect, useRef, useState } from 'react';
import ViewerEngine from '../three/ViewerEngine.js';

// Creates the Three.js engine once the container div is mounted and tears it
// down on unmount. Callbacks go through a ref so they can change between
// renders without recreating the whole scene.
export default function useViewerEngine(callbacks) {
  const containerRef = useRef(null);
  const callbacksRef = useRef(callbacks);
  const [engine, setEngine] = useState(null);

  callbacksRef.current = callbacks;

  useEffect(() => {
    const instance = new ViewerEngine(containerRef.current, {
      onPick: (p) => callbacksRef.current.onPick?.(p),
      onHotspotToggle: (id, open) => callbacksRef.current.onHotspotToggle?.(id, open),
    });
    setEngine(instance);
    return () => {
      instance.dispose();
      setEngine(null);
    };
  }, []);

  return { containerRef, engine };
}
