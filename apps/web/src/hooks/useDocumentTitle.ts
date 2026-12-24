import { useEffect } from "react";

import { en } from "../i18n/en.js";

/**
 * Names the browser tab (and the history entry) after the page. Never pass anything
 * secret: the title is shown in tab bars, bookmarks and history.
 */
export function useDocumentTitle(title: string | null): void {
  useEffect(() => {
    document.title = title === null ? en.app.title : `${title} · ${en.app.title}`;
  }, [title]);
}
