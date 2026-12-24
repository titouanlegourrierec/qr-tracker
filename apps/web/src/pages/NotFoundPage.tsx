import { Link } from "react-router";

import { useDocumentTitle } from "../hooks/useDocumentTitle.js";
import { en } from "../i18n/en.js";

export function NotFoundPage() {
  useDocumentTitle(en.notFound.title);
  return (
    <>
      <h1>{en.notFound.title}</h1>
      <p>{en.notFound.body}</p>
      <p>
        <Link to="/">{en.notFound.home}</Link>
      </p>
    </>
  );
}
