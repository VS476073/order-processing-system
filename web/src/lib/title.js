import { useEffect } from 'react';

/** The name in the browser tab, the history and shared links. */
export function useTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} | Deskmate` : 'Deskmate | Good things for your desk';
  }, [title]);
}
