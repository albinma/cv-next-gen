// The resume template: the Generic Resume and every Tailored Resume
// (docs/SPEC.md section 6).
//
// It reads two things and nothing else: the resolved document, given as the
// input "document", and the token file beside it. It formats what the
// document holds and decides nothing: no selection, no eligibility, no
// privacy rule. What the document carries is what the page shows.
//
// The layout is a placeholder until the visual direction is chosen
// (docs/SPEC.md section 20, slice 8): one plain column on placeholder
// tokens and a placeholder font.

#let doc = json(bytes(sys.inputs.document))
#let max-pages = int(sys.inputs.at("max-pages"))
#let tokens = json("tokens.json")

// A dimension token is written in points: "10pt".
#let size(name) = float(tokens.at(name).trim("pt", at: end)) * 1pt
#let colour(name) = rgb(tokens.at(name))

#let month-names = (
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
)

// "2022-01" as "Jan 2022".
#let month(value) = {
  let (year, number) = value.split("-")
  month-names.at(int(number) - 1) + " " + year
}

// An absent end means current.
#let period(entry) = {
  month(entry.start) + " to " + if "end" in entry { month(entry.end) } else { "Present" }
}

#let place(location) = {
  if "city" in location { location.city + ", " }
  location.country
}

// A link shown as its address without the scheme.
#let address(url) = link(url, url.trim("https://", at: start).trim("www.", at: start))

#let category-names = (
  language: "Languages",
  framework: "Frameworks",
  data: "Data",
  infrastructure: "Infrastructure",
  ai: "AI",
  practice: "Practices",
)

#let arrangement-names = (
  "on-site": "On-site",
  hybrid: "Hybrid",
  remote: "Remote",
)

#let muted(body) = text(fill: colour("color.muted"), size: size("resume.size-small"), body)

#set document(title: doc.name + ", resume", author: doc.name)
#set page(paper: "us-letter", margin: size("resume.margin"), fill: colour("color.surface"))
// No fallback: a glyph the committed font lacks fails the render and never
// comes from another font.
#set text(
  font: tokens.at("font.body"),
  fallback: false,
  size: size("resume.size-body"),
  fill: colour("color.text"),
  lang: "en",
)
#set par(leading: size("resume.gap-line"), spacing: size("resume.gap-entry"))
#set list(indent: 0pt, body-indent: size("resume.gap-entry"), spacing: size("resume.gap-line") * 1.5)

#show heading.where(level: 1): set text(size: size("resume.size-name"), weight: "bold")
#show heading.where(level: 2): it => {
  set text(size: size("resume.size-heading"), weight: "bold")
  v(size("resume.gap-section"), weak: true)
  it.body
  v(size("resume.gap-line"), weak: true)
  line(length: 100%, stroke: 0.5pt + colour("color.rule"))
  v(size("resume.gap-entry"), weak: true)
}
#show heading.where(level: 3): set text(size: size("resume.size-body"), weight: "bold")
#show link: set text(fill: colour("color.text"))

// The top of page one. Contact details sit in the body, never in a header
// or footer.
= #doc.name

#doc.headline

#muted({
  let items = ()
  if "contact" in doc {
    items.push(link("mailto:" + doc.contact.email, doc.contact.email))
    items.push(doc.contact.phone)
  }
  if "email" in doc.publicContact {
    items.push(link("mailto:" + doc.publicContact.email, doc.publicContact.email))
  }
  items.push(address(doc.publicContact.site))
  items.push(address(doc.publicContact.github))
  items.push(address(doc.publicContact.linkedin))
  items.push(place(doc.location))
  items.join("  |  ")
})

#doc.summary

#if doc.employers.len() > 0 [
  == Experience

  #for employer in doc.employers {
    // Sticky: an Employer's name never ends a page apart from its first Position.
    block(breakable: false, sticky: true, below: size("resume.gap-entry"), {
      heading(level: 3, employer.name)
      muted(employer.description)
    })
    for position in employer.positions {
      // Sticky: a Position's title never ends a page apart from its first Achievement.
      block(breakable: false, sticky: true, {
        strong(position.title)
        h(1fr)
        muted(period(position))
        linebreak()
        muted({
          place(position.location)
          if "workArrangement" in position {
            ", " + arrangement-names.at(position.workArrangement)
          }
          if position.employmentType != "permanent" {
            ", " + position.employmentType
          }
        })
      })
      if position.achievements.len() > 0 {
        list(..position.achievements)
      }
    }
    v(size("resume.gap-entry"), weak: true)
  }
]

// Side projects. Only a Tailored Resume carries the section.
#if "projects" in doc [
  == Projects

  #for project in doc.projects {
    block(breakable: false, below: size("resume.gap-entry"), {
      heading(level: 3, project.name)
      muted({
        project.description
        if "url" in project { "  |  " + address(project.url) }
      })
    })
    if project.achievements.len() > 0 {
      list(..project.achievements)
    }
    v(size("resume.gap-entry"), weak: true)
  }
]

#if doc.skills.len() > 0 [
  == Skills

  #for group in doc.skills [
    *#category-names.at(group.category):* #group.names.join(", ") \
  ]
]

#if doc.education.len() > 0 [
  == Education

  #for entry in doc.education [
    *#entry.programme* #h(1fr) #muted(period(entry)) \
    #entry.institution

  ]
]

// The page cap. The render fails beyond it.
#context {
  let pages = counter(page).final().first()
  assert(
    pages <= max-pages,
    message: "The document is " + str(pages) + " pages long. The cap is " + str(max-pages) + ".",
  )
}
