import { useEffect } from 'react';
import { inBackOffice } from './api.js';

/** The name in the browser tab, the history and shared links. */
export function useTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} | Deskmate${inBackOffice() ? ' back office' : ''}` : 'Deskmate | Good things for your desk';
  }, [title]);
}
