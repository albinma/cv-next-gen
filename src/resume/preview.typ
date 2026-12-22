// The preview image of a page: what a link to it shows when it is shared
// (docs/SPEC.md section 3). One landscape card, 1200 by 630 pixels at 72
// pixels per inch.
//
// It reads two things and nothing else: the card, given as the input
// "card", and the token file beside it. The layout is a placeholder until
// the visual direction is chosen (docs/SPEC.md section 20, slice 8).

#let card = json(bytes(sys.inputs.card))
#let tokens = json("tokens.json")

#let size(name) = float(tokens.at(name).trim("pt", at: end)) * 1pt
#let colour(name) = rgb(tokens.at(name))

#set page(
  width: 1200pt,
  height: 630pt,
  margin: size("resume.margin") * 2,
  fill: colour("color.surface"),
)
#set text(
  font: tokens.at("font.body"),
  fallback: false,
  size: size("resume.size-body") * 3,
  fill: colour("color.text"),
  lang: "en",
)
#set par(leading: size("resume.gap-line") * 3, spacing: size("resume.gap-entry") * 3)

#text(size: size("resume.size-name") * 3, weight: "bold", card.title)

#for line in card.lines {
  par(line)
}

#place(bottom + left, text(fill: colour("color.muted"), card.site))
