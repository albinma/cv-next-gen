// The structured data of the pages (docs/SPEC.md section 4): a ProfilePage
// with a Person on the main page, and an Article with the owner as author
// on each Case Study page.

import { caseStudyPath, caseStudyPreviewPath } from "../../site/config.ts";
import { addressOf, type Surface, type SurfaceCaseStudy } from "./surface.ts";

const context = "https://schema.org";

/** The one identifier of the owner, the same on every page. */
function personId(surface: Surface): string {
  return `${addressOf(surface, "/")}#person`;
}

/** The main page: who the site is about. */
export function profilePageJsonLd(surface: Surface): object {
  const { profile } = surface.data;
  return {
    "@context": context,
    "@type": "ProfilePage",
    url: addressOf(surface, "/"),
    mainEntity: {
      "@type": "Person",
      "@id": personId(surface),
      name: profile.name,
      description: profile.headline,
      url: addressOf(surface, "/"),
      email: profile.contact.email,
      sameAs: [profile.contact.github, profile.contact.linkedin],
    },
  };
}

/** A Case Study page: an Article by the owner, dated by its frontmatter. */
export function articleJsonLd(
  surface: Surface,
  study: SurfaceCaseStudy,
): object {
  const address = addressOf(surface, caseStudyPath(study.project.id));
  return {
    "@context": context,
    "@type": "Article",
    headline: study.project.name,
    description: study.project.description,
    url: address,
    mainEntityOfPage: address,
    image: addressOf(surface, caseStudyPreviewPath(study.project.id)),
    datePublished: study.published,
    author: {
      "@type": "Person",
      "@id": personId(surface),
      name: surface.data.profile.name,
      url: addressOf(surface, "/"),
    },
  };
}

/**
 * Structured data as the text of a script element. A "<" is written as its
 * escape, so that no value can end the element early.
 */
export function serializeJsonLd(value: object): string {
  return JSON.stringify(value).replaceAll("<", "\\u003c");
}
