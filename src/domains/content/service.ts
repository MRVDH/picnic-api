import type HttpClient from "../../http-client";
import { PML, Component } from "../../pages/fusion";

export class ContentService {
  constructor(private http: HttpClient) {}

  /**
   * Returns the FAQ content page in PML (Picnic Markup Language) format.
   * Used to populate the in-app FAQ / help section.
   */
  getFaqContent(): Promise<PML<Component>> {
    return this.http.sendRequest<null, PML<Component>>("GET", `/content/faq`, null, { includePicnicHeaders: true });
  }

  /**
   * Returns the content shown on the search empty-state screen (no results).
   * Returned in PML (Picnic Markup Language) format.
   * @deprecated The app doesn't use this route since 1.254.0, so Picnic can remove it. The search
   * page shows its own empty state; there is no replacement.
   */
  getSearchEmptyState(): Promise<PML<Component>> {
    return this.http.sendRequest<null, PML<Component>>("GET", `/content/search_empty_state`, null, { includePicnicHeaders: true });
  }
}
