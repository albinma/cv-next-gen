import { describe, expect, it } from "vitest";
import {
  loadCareerData,
  type CareerData,
} from "../../src/lib/career-data/load.ts";
import { fixtureCareer } from "./fixtures.ts";
import { magnitudeWords, numberWords, quantities } from "./quantities.ts";
import { yearsOfExperience } from "./rules.ts";

describe("quantities", () => {
  it("finds every digit token, whole", () => {
    expect(
      quantities("Cut p99 latency by 30% (from 1,200 ms) in 2021, 3.5x."),
    ).toEqual(["p99", "30%", "1,200", "2021", "3.5x"]);
  });

  it("drops the punctuation around a token, and keeps what is inside it", () => {
    expect(quantities('"24/7" on-call; a $5M budget, [v2].')).toEqual([
      "24/7",
      "$5M",
      "v2",
    ]);
  });

  it("finds the words of the fixed list, whatever their case", () => {
    expect(quantities("Two teams, a dozen services and half the cost")).toEqual(
      ["two", "dozen", "half"],
    );
  });

  it("finds a listed word inside a hyphenated one", () => {
    expect(quantities("a three-week, million-row job")).toEqual([
      "three",
      "million",
    ]);
  });

  it("finds no quantity in a word that only contains a listed one", () => {
    expect(
      quantities(
        "often halfway, once, with one network: a percentage of the unfolded, manifold tenth",
      ),
    ).toEqual([]);
  });

  it("finds the inflected forms of the listed words", () => {
    expect(
      quantities(
        "Doubled, doubling and doubles; tripled, quadrupled; halved, halving, halves",
      ),
    ).toEqual([
      "doubled",
      "doubling",
      "doubles",
      "tripled",
      "quadrupled",
      "halved",
      "halving",
      "halves",
    ]);
    expect(
      quantities("dozens, hundreds, thousands, millions, billions, tens"),
    ).toEqual([
      "dozens",
      "hundreds",
      "thousands",
      "millions",
      "billions",
      "tens",
    ]);
  });

  it("finds the multiplier forms", () => {
    expect(
      quantities("twice, thrice, twofold, tenfold, a hundredfold"),
    ).toEqual(["twice", "thrice", "twofold", "tenfold", "hundredfold"]);
  });

  it("has no form twice", () => {
    const all = [...numberWords, ...magnitudeWords];
    expect(new Set(all).size).toBe(all.length);
  });

  it("leaves out the words two through twelve when told to", () => {
    expect(
      quantities("two teams, a dozen services, 4 regions", {
        numberWords: false,
      }),
    ).toEqual(["dozen", "4"]);
    expect(
      quantities("tens of teams, twofold, twice, a hundredfold", {
        numberWords: false,
      }),
    ).toEqual(["twice", "hundredfold"]);
  });
});

describe("yearsOfExperience", () => {
  const data = loadCareerData(fixtureCareer);

  it("counts the months a Position covers, not the gaps between them", () => {
    // 4 + 24 + 36 months closed, and 54 months from 2021-01 to 2025-06.
    expect(yearsOfExperience(data, "2025-06")).toBe(9);
  });

  it("counts a current Position up to the given month", () => {
    expect(yearsOfExperience(data, "2025-07")).toBe(9);
    expect(yearsOfExperience(data, "2025-08")).toBe(10);
  });

  it("counts a month two Positions share once", () => {
    const [employer] = data.employers;
    const overlapping: CareerData = {
      ...data,
      employers: [
        {
          ...employer,
          positions: [
            { ...employer.positions[0], start: "2020-01", end: "2020-12" },
            { ...employer.positions[0], start: "2020-07", end: "2021-06" },
          ],
        },
      ],
    };
    expect(yearsOfExperience(overlapping, "2025-06")).toBe(1);
  });
});
