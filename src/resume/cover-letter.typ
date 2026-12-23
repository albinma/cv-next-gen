// The Cover Letter template (docs/SPEC.md section 6).
//
// It reads two things and nothing else: the resolved document of the
// letter, given as the input "document", and the token file beside it. It
// formats what the document holds and decides nothing.
//
// The furniture is settled with the owner: a greeting above the text, a
// closing below it and the owner's name under that. The letter shows no
// date and no recipient block.
//
// The layout is a placeholder until the visual direction is chosen
// (docs/SPEC.md section 20, slice 8). The top of the page is the top of the
// resume, so that the two read as one set.

#let doc = json(bytes(sys.inputs.document))
#let max-pages = int(sys.inputs.at("max-pages"))
#let tokens = json("tokens.json")

// A dimension token is written in points: "10pt".
#let size(name) = float(tokens.at(name).trim("pt", at: end)) * 1pt
#let colour(name) = rgb(tokens.at(name))

#let place(location) = {
  if "city" in location { location.city + ", " }
  location.country
}

// A link shown as its address without the scheme.
#let address(url) = link(url, url.trim("https://", at: start).trim("www.", at: start))

#let muted(body) = text(fill: colour("color.muted"), size: size("resume.size-small"), body)

#set document(title: doc.name + ", cover letter", author: doc.name)
#set page(paper: "us-letter", margin: size("resume.margin"), fill: colour("color.surface"))
// No fallback: a glyph the committed font lacks never comes from another
// font.
#set text(
  font: tokens.at("font.body"),
  fallback: false,
  size: size("resume.size-body"),
  fill: colour("color.text"),
  lang: "en",
)
#set par(leading: size("resume.gap-line") * 1.5, spacing: size("resume.gap-entry") * 1.5)

#show heading.where(level: 1): set text(size: size("resume.size-name"), weight: "bold")
#show link: set text(fill: colour("color.text"))

// The top of the page. Contact details sit in the body, never in a header
// or footer.
= #doc.name

#muted({
  let items = ()
  items.push(link("mailto:" + doc.contact.email, doc.contact.email))
  items.push(doc.contact.phone)
  items.push(address(doc.publicContact.site))
  items.push(address(doc.publicContact.github))
  items.push(address(doc.publicContact.linkedin))
  items.push(place(doc.location))
  items.join("  |  ")
})

#v(size("resume.gap-section") * 2)

#doc.greeting

#for paragraph in doc.paragraphs {
  par(paragraph)
}

#v(size("resume.gap-section"), weak: true)

#doc.closing

#doc.name

// The page cap. The render fails beyond it.
#context {
  let pages = counter(page).final().first()
  assert(
    pages <= max-pages,
    message: "The Cover Letter is " + str(pages) + " pages long. The cap is " + str(max-pages) + ".",
  )
}
