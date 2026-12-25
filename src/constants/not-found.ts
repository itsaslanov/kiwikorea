// 404 page (unknown URL, or a listing / profile that's gone): NotFoundView.

export const NOT_FOUND_COPY = {
  metaTitle: "Page not found",
  /** Read out instead of the "4 · kiwi · 4" artwork. */
  code: "Error 404",
  title: "We couldn't find that page",
  body: "The link may be broken, or the item was sold or removed. There's plenty more to look at.",
  home: "Go to home",
  search: "Search listings",
  browse: "Or browse a category",
  contact: "Think something's wrong?",
  contactLink: "Let us know",
  contactSubject: "Broken link",
} as const;
