/* EYES 5.3 · The discovery catalog and journal wording (data only, no code paths).

   One file, read by every platform:
     Android launcher + iPhone web app   <script src="eyes-catalog.js">  -> window.EYES_CATALOG
     Linux companion (Python)            eyes_companion/catalog.py parses the JSON between the markers
     a future game                       read the same JSON (docs/DISCOVERY_CATALOG.md)
   Keep the block between the BEGIN/END markers strict JSON (double quotes, no comments, no trailing commas).

   Discovery ids are stable forever ("aquatic.fish.glimmerfin"). Never rename or reuse one: retire it with
   "retired": true instead. New ids, variants and templates may be added in any version (catalog "v" bumps).
   nature: "encountered" (a living thing he met and let be), "found" (an object that came home with him),
           "made" (something he created or grew). commonness: "common" | "uncommon" (wording only: no odds
           are shown and nothing is withheld; "uncommon" items simply turn up less often in the activity). */
'use strict';
(function (root) {
  const CATALOG = /*EYES-CATALOG-BEGIN*/{
  "v": 2,
  "categories": [
    {
      "id": "aquatic",
      "label": "Aquatic",
      "blurb": "Things from the pond of light."
    },
    {
      "id": "botanical",
      "label": "Botanical",
      "blurb": "Things that grew."
    },
    {
      "id": "artifacts",
      "label": "Artifacts",
      "blurb": "Things from somewhere else."
    },
    {
      "id": "creations",
      "label": "Creations",
      "blurb": "Things he made."
    },
    {
      "id": "world-geode",
      "label": "Hollow aurora",
      "blurb": "A small cave keeping a private dawn."
    },
    {
      "id": "world-crystal",
      "label": "Choir quartz",
      "blurb": "It hums a different note when a friend comes close."
    },
    {
      "id": "world-fossil",
      "label": "Spiral of yesterday",
      "blurb": "A creature that learned to curl before time learned to pass."
    },
    {
      "id": "world-flower",
      "label": "Lantern orchid",
      "blurb": "It opens only when it feels watched kindly."
    },
    {
      "id": "world-celestial",
      "label": "Pocket Saturn",
      "blurb": "Its rings are patiently sweeping up stardust."
    },
    {
      "id": "world-star",
      "label": "Fallen wish",
      "blurb": "A warm point of light that forgot what it was wishing for."
    },
    {
      "id": "world-relic",
      "label": "Sleeping compass",
      "blurb": "The needle points toward somewhere that misses you."
    },
    {
      "id": "world-living",
      "label": "Moss wanderer",
      "blurb": "An unhurried tuft with very important places to be."
    },
    {
      "id": "world-egg",
      "label": "Rain egg",
      "blurb": "Something inside is dreaming about the sea."
    },
    {
      "id": "world-shell",
      "label": "Tide whisper",
      "blurb": "Hold it close. There is a very small ocean in there."
    },
    {
      "id": "world-dimension",
      "label": "Impossible window",
      "blurb": "One corner is always a little farther away than it should be."
    },
    {
      "id": "world-oddity",
      "label": "Royal teaspoon",
      "blurb": "It expects to be addressed with proper ceremony."
    },
    {
      "id": "world-keepsake",
      "label": "Two-light knot",
      "blurb": "Made where two creatures left their light tangled together."
    },
    {
      "id": "world-comet",
      "label": "Unfinished journey",
      "blurb": "Its tail is a map of all the places it has not been."
    },
    {
      "id": "world-bell",
      "label": "Silent bell",
      "blurb": "Its sound arrives as a feeling of being welcome."
    },
    {
      "id": "world-seed",
      "label": "World seed",
      "blurb": "A landscape too young to know which way is up."
    }
  ],
  "discoveries": {
    "aquatic.fish.glimmerfin": {
      "cat": "aquatic",
      "nature": "encountered",
      "name": "Glimmerfin",
      "a": "a glimmerfin",
      "commonness": "common",
      "art": "fish",
      "shape": {
        "len": 1,
        "fin": 0.6,
        "round": 0.35
      },
      "hue": 0,
      "note": "A quick little fish made of light. Always released back into the pond."
    },
    "aquatic.fish.ribbontail": {
      "cat": "aquatic",
      "nature": "encountered",
      "name": "Ribbontail",
      "a": "a ribbontail",
      "commonness": "common",
      "art": "fish",
      "shape": {
        "len": 1.25,
        "fin": 1,
        "round": 0.25
      },
      "hue": 24,
      "note": "Long and trailing. It swam off the moment he let go."
    },
    "aquatic.fish.moonpuff": {
      "cat": "aquatic",
      "nature": "encountered",
      "name": "Moonpuff",
      "a": "a moonpuff",
      "commonness": "uncommon",
      "art": "fish",
      "shape": {
        "len": 0.8,
        "fin": 0.4,
        "round": 0.8
      },
      "hue": -30,
      "note": "Round as a bubble, and just as surprised."
    },
    "aquatic.fish.lanternfry": {
      "cat": "aquatic",
      "nature": "encountered",
      "name": "Lantern fry",
      "a": "a lantern fry",
      "commonness": "uncommon",
      "art": "fish",
      "shape": {
        "len": 0.7,
        "fin": 0.5,
        "round": 0.45,
        "lamp": 1
      },
      "hue": 40,
      "note": "A tiny fish carrying its own little light."
    },
    "aquatic.fish.starrykoi": {
      "cat": "aquatic",
      "nature": "encountered",
      "name": "Starry koi",
      "a": "a starry koi",
      "commonness": "uncommon",
      "art": "fish",
      "shape": {
        "len": 1.15,
        "fin": 0.8,
        "round": 0.4,
        "speckle": 1
      },
      "hue": -60,
      "note": "Speckled like a night sky. He watched it for a long time after letting it go."
    },
    "aquatic.oddity.boot": {
      "cat": "aquatic",
      "nature": "found",
      "name": "Old boot of light",
      "a": "an old boot of light",
      "commonness": "common",
      "art": "boot",
      "note": "Nobody knows how it got into the pond."
    },
    "aquatic.oddity.key": {
      "cat": "aquatic",
      "nature": "found",
      "name": "Pond key",
      "a": "a key from the pond",
      "commonness": "common",
      "art": "key",
      "note": "Fished up on the end of his line. It opens nothing yet."
    },
    "aquatic.oddity.shell": {
      "cat": "aquatic",
      "nature": "found",
      "name": "Pond shell",
      "a": "a shell from the pond",
      "commonness": "common",
      "art": "shell",
      "note": "Faintly humming, like the pond itself."
    },
    "aquatic.oddity.star": {
      "cat": "aquatic",
      "nature": "found",
      "name": "Sunken star",
      "a": "a star from the bottom of the pond",
      "commonness": "common",
      "art": "star",
      "note": "It must have fallen in."
    },
    "botanical.flower.starbloom": {
      "cat": "botanical",
      "nature": "made",
      "name": "Starbloom",
      "a": "a starbloom",
      "commonness": "common",
      "art": "flower",
      "petals": 5,
      "hue": 0,
      "note": "Five petals, grown from a seed of his own light."
    },
    "botanical.flower.moonbell": {
      "cat": "botanical",
      "nature": "made",
      "name": "Moonbell",
      "a": "a moonbell",
      "commonness": "common",
      "art": "flower",
      "petals": 6,
      "hue": -24,
      "note": "Six soft petals that close a little when he looks away."
    },
    "botanical.flower.sevenfold": {
      "cat": "botanical",
      "nature": "made",
      "name": "Sevenfold lily",
      "a": "a sevenfold lily",
      "commonness": "uncommon",
      "art": "flower",
      "petals": 7,
      "hue": 30,
      "note": "Seven petals. He counted them twice."
    },
    "botanical.flower.sunwheel": {
      "cat": "botanical",
      "nature": "made",
      "name": "Sunwheel",
      "a": "a sunwheel",
      "commonness": "uncommon",
      "art": "flower",
      "petals": 8,
      "hue": 48,
      "note": "Eight petals turning like a little wheel."
    },
    "botanical.seedpod": {
      "cat": "botanical",
      "nature": "found",
      "name": "Drifting seed pod",
      "a": "a drifting seed pod",
      "commonness": "common",
      "art": "seedpod",
      "note": "From the other side of a pocket portal. It hasn't sprouted. Yet."
    },
    "artifact.crystal": {
      "cat": "artifacts",
      "nature": "found",
      "name": "Glow crystal",
      "a": "a glowing crystal",
      "commonness": "common",
      "art": "crystal",
      "note": "Clear and cool, with light moving inside it."
    },
    "artifact.shell": {
      "cat": "artifacts",
      "nature": "found",
      "name": "Pearl shell",
      "a": "a pearl shell",
      "commonness": "common",
      "art": "shell",
      "note": "Iridescent, from a shore he has only visited through a portal."
    },
    "artifact.key": {
      "cat": "artifacts",
      "nature": "found",
      "name": "Glowing key",
      "a": "a glowing key",
      "commonness": "common",
      "art": "key",
      "note": "Small and warm. What it opens is still a mystery."
    },
    "artifact.feather": {
      "cat": "artifacts",
      "nature": "found",
      "name": "Light feather",
      "a": "a feather of light",
      "commonness": "common",
      "art": "feather",
      "note": "From a bird he never saw."
    },
    "artifact.lantern": {
      "cat": "artifacts",
      "nature": "found",
      "name": "Tiny lantern",
      "a": "a tiny lantern",
      "commonness": "common",
      "art": "lantern",
      "note": "Still lit, somehow."
    },
    "artifact.cube": {
      "cat": "artifacts",
      "nature": "found",
      "name": "Folded cube",
      "a": "a folded cube",
      "commonness": "common",
      "art": "cube",
      "note": "It seems larger on the inside."
    },
    "artifact.ring": {
      "cat": "artifacts",
      "nature": "found",
      "name": "Halo ring",
      "a": "a halo ring",
      "commonness": "common",
      "art": "ring",
      "note": "A perfect circle of pale light."
    },
    "artifact.star": {
      "cat": "artifacts",
      "nature": "found",
      "name": "Pocket star",
      "a": "a pocket star",
      "commonness": "common",
      "art": "star",
      "note": "A star small enough to carry home."
    },
    "creation.tower": {
      "cat": "creations",
      "nature": "made",
      "name": "Stone tower",
      "a": "a tower of light stones",
      "commonness": "common",
      "art": "tower",
      "note": "Built stone by stone with his gaze."
    },
    "creation.drawing.star": {
      "cat": "creations",
      "nature": "made",
      "name": "Star drawing",
      "a": "a star",
      "commonness": "common",
      "art": "drawing",
      "shape": "star",
      "note": "Drawn in the air with a pen of light."
    },
    "creation.drawing.spiral": {
      "cat": "creations",
      "nature": "made",
      "name": "Spiral drawing",
      "a": "a spiral",
      "commonness": "common",
      "art": "drawing",
      "shape": "spiral",
      "note": "Round and round, until it felt right."
    },
    "creation.drawing.wave": {
      "cat": "creations",
      "nature": "made",
      "name": "Wave drawing",
      "a": "a wave",
      "commonness": "common",
      "art": "drawing",
      "shape": "wave",
      "note": "Like the pond on a windy day."
    },
    "creation.drawing.flower": {
      "cat": "creations",
      "nature": "made",
      "name": "Flower drawing",
      "a": "a flower",
      "commonness": "common",
      "art": "drawing",
      "shape": "flower",
      "note": "A flower that never needs watering."
    },
    "creation.drawing.loop": {
      "cat": "creations",
      "nature": "made",
      "name": "Loop drawing",
      "a": "a looping line",
      "commonness": "common",
      "art": "drawing",
      "shape": "loop",
      "note": "One line, never lifting the pen."
    },
    "creation.drawing.heart": {
      "cat": "creations",
      "nature": "made",
      "name": "Heart drawing",
      "a": "a heart",
      "commonness": "common",
      "art": "drawing",
      "shape": "heart",
      "note": "He looked at you after drawing this one."
    },
    "creation.drawing.constellation": {
      "cat": "creations",
      "nature": "made",
      "name": "Constellation",
      "a": "a constellation",
      "commonness": "uncommon",
      "art": "drawing",
      "shape": "constellation",
      "note": "Dots of light joined into a picture only he can name."
    },
    "creation.drawing.portrait": {
      "cat": "creations",
      "nature": "made",
      "name": "Self-portrait",
      "a": "a portrait of himself",
      "commonness": "uncommon",
      "art": "drawing",
      "shape": "portrait",
      "note": "A fair likeness, he thinks."
    },
    "world.geode.1": {
      "cat": "world-geode",
      "nature": "found",
      "name": "Waking hollow aurora",
      "a": "a waking hollow aurora",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.geode.281302e7",
        "family": "geode",
        "name": "Hollow aurora",
        "note": "A small cave keeping a private dawn.",
        "behavior": "investigate",
        "shape": "crystal",
        "seed": 672334567,
        "hue": 106,
        "facets": 5,
        "sat": 80,
        "orbit": 0.94,
        "pattern": "hollow",
        "energy": "flickering",
        "rarity": "familiar",
        "form": 0
      },
      "note": "A small cave keeping a private dawn. A quiet inner light breathes through its shape."
    },
    "world.geode.2": {
      "cat": "world-geode",
      "nature": "found",
      "name": "Banded hollow aurora",
      "a": "a banded hollow aurora",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.geode.3034b0f8",
        "family": "geode",
        "name": "Hollow aurora",
        "note": "A small cave keeping a private dawn.",
        "behavior": "investigate",
        "shape": "crystal",
        "seed": 808759544,
        "hue": 216,
        "facets": 6,
        "sat": 43,
        "orbit": 1.01,
        "pattern": "veined",
        "energy": "sleeping",
        "rarity": "familiar",
        "form": 1
      },
      "note": "A small cave keeping a private dawn. Fine bands follow the curves of its surface."
    },
    "world.geode.3": {
      "cat": "world-geode",
      "nature": "found",
      "name": "Hollow hollow aurora",
      "a": "a hollow hollow aurora",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.geode.d1c48c9d",
        "family": "geode",
        "name": "Hollow aurora",
        "note": "A small cave keeping a private dawn.",
        "behavior": "investigate",
        "shape": "crystal",
        "seed": 3519319197,
        "hue": 20,
        "facets": 7,
        "sat": 69,
        "orbit": 0.58,
        "pattern": "constellated",
        "energy": "orbiting",
        "rarity": "familiar",
        "form": 2
      },
      "note": "A small cave keeping a private dawn. Its empty center seems to hold a little air from elsewhere."
    },
    "world.geode.4": {
      "cat": "world-geode",
      "nature": "found",
      "name": "Crowned hollow aurora",
      "a": "a crowned hollow aurora",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.geode.4b37a736",
        "family": "geode",
        "name": "Hollow aurora",
        "note": "A small cave keeping a private dawn.",
        "behavior": "investigate",
        "shape": "crystal",
        "seed": 1261938486,
        "hue": 327,
        "facets": 8,
        "sat": 70,
        "orbit": 1.4,
        "pattern": "banded",
        "energy": "sleeping",
        "rarity": "familiar",
        "form": 3
      },
      "note": "A small cave keeping a private dawn. A delicate crest catches the light."
    },
    "world.geode.5": {
      "cat": "world-geode",
      "nature": "found",
      "name": "Twin hollow aurora",
      "a": "a twin hollow aurora",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.geode.6b62756b",
        "family": "geode",
        "name": "Hollow aurora",
        "note": "A small cave keeping a private dawn.",
        "behavior": "investigate",
        "shape": "crystal",
        "seed": 1801614699,
        "hue": 277,
        "facets": 9,
        "sat": 57,
        "orbit": 0.97,
        "pattern": "hollow",
        "energy": "flickering",
        "rarity": "familiar",
        "form": 4
      },
      "note": "A small cave keeping a private dawn. Two forms grew together and decided to stay."
    },
    "world.geode.6": {
      "cat": "world-geode",
      "nature": "found",
      "name": "Drifting hollow aurora",
      "a": "a drifting hollow aurora",
      "commonness": "uncommon",
      "art": "world",
      "world": {
        "id": "world.v1.geode.f4e930ec",
        "family": "geode",
        "name": "Hollow aurora",
        "note": "A small cave keeping a private dawn.",
        "behavior": "investigate",
        "shape": "crystal",
        "seed": 4108923116,
        "hue": 240,
        "facets": 10,
        "sat": 59,
        "orbit": 1.05,
        "pattern": "veined",
        "energy": "flickering",
        "rarity": "familiar",
        "form": 5
      },
      "note": "A small cave keeping a private dawn. It never quite rests against the ground."
    },
    "world.crystal.1": {
      "cat": "world-crystal",
      "nature": "found",
      "name": "Waking choir quartz",
      "a": "a waking choir quartz",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.crystal.281302e7",
        "family": "crystal",
        "name": "Choir quartz",
        "note": "It hums a different note when a friend comes close.",
        "behavior": "show",
        "shape": "prism",
        "seed": 672334567,
        "hue": 106,
        "facets": 5,
        "sat": 80,
        "orbit": 0.94,
        "pattern": "hollow",
        "energy": "flickering",
        "rarity": "familiar",
        "form": 0
      },
      "note": "It hums a different note when a friend comes close. A quiet inner light breathes through its shape."
    },
    "world.crystal.2": {
      "cat": "world-crystal",
      "nature": "found",
      "name": "Banded choir quartz",
      "a": "a banded choir quartz",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.crystal.3034b0f8",
        "family": "crystal",
        "name": "Choir quartz",
        "note": "It hums a different note when a friend comes close.",
        "behavior": "show",
        "shape": "prism",
        "seed": 808759544,
        "hue": 216,
        "facets": 6,
        "sat": 43,
        "orbit": 1.01,
        "pattern": "veined",
        "energy": "sleeping",
        "rarity": "familiar",
        "form": 1
      },
      "note": "It hums a different note when a friend comes close. Fine bands follow the curves of its surface."
    },
    "world.crystal.3": {
      "cat": "world-crystal",
      "nature": "found",
      "name": "Hollow choir quartz",
      "a": "a hollow choir quartz",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.crystal.d1c48c9d",
        "family": "crystal",
        "name": "Choir quartz",
        "note": "It hums a different note when a friend comes close.",
        "behavior": "show",
        "shape": "prism",
        "seed": 3519319197,
        "hue": 20,
        "facets": 7,
        "sat": 69,
        "orbit": 0.58,
        "pattern": "constellated",
        "energy": "orbiting",
        "rarity": "familiar",
        "form": 2
      },
      "note": "It hums a different note when a friend comes close. Its empty center seems to hold a little air from elsewhere."
    },
    "world.crystal.4": {
      "cat": "world-crystal",
      "nature": "found",
      "name": "Crowned choir quartz",
      "a": "a crowned choir quartz",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.crystal.4b37a736",
        "family": "crystal",
        "name": "Choir quartz",
        "note": "It hums a different note when a friend comes close.",
        "behavior": "show",
        "shape": "prism",
        "seed": 1261938486,
        "hue": 327,
        "facets": 8,
        "sat": 70,
        "orbit": 1.4,
        "pattern": "banded",
        "energy": "sleeping",
        "rarity": "familiar",
        "form": 3
      },
      "note": "It hums a different note when a friend comes close. A delicate crest catches the light."
    },
    "world.crystal.5": {
      "cat": "world-crystal",
      "nature": "found",
      "name": "Twin choir quartz",
      "a": "a twin choir quartz",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.crystal.6b62756b",
        "family": "crystal",
        "name": "Choir quartz",
        "note": "It hums a different note when a friend comes close.",
        "behavior": "show",
        "shape": "prism",
        "seed": 1801614699,
        "hue": 277,
        "facets": 9,
        "sat": 57,
        "orbit": 0.97,
        "pattern": "hollow",
        "energy": "flickering",
        "rarity": "familiar",
        "form": 4
      },
      "note": "It hums a different note when a friend comes close. Two forms grew together and decided to stay."
    },
    "world.crystal.6": {
      "cat": "world-crystal",
      "nature": "found",
      "name": "Drifting choir quartz",
      "a": "a drifting choir quartz",
      "commonness": "uncommon",
      "art": "world",
      "world": {
        "id": "world.v1.crystal.f4e930ec",
        "family": "crystal",
        "name": "Choir quartz",
        "note": "It hums a different note when a friend comes close.",
        "behavior": "show",
        "shape": "prism",
        "seed": 4108923116,
        "hue": 240,
        "facets": 10,
        "sat": 59,
        "orbit": 1.05,
        "pattern": "veined",
        "energy": "flickering",
        "rarity": "familiar",
        "form": 5
      },
      "note": "It hums a different note when a friend comes close. It never quite rests against the ground."
    },
    "world.fossil.1": {
      "cat": "world-fossil",
      "nature": "found",
      "name": "Waking spiral of yesterday",
      "a": "a waking spiral of yesterday",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.fossil.281302e7",
        "family": "fossil",
        "name": "Spiral of yesterday",
        "note": "A creature that learned to curl before time learned to pass.",
        "behavior": "investigate",
        "shape": "spiral",
        "seed": 672334567,
        "hue": 106,
        "facets": 5,
        "sat": 80,
        "orbit": 0.94,
        "pattern": "hollow",
        "energy": "flickering",
        "rarity": "familiar",
        "form": 0
      },
      "note": "A creature that learned to curl before time learned to pass. A quiet inner light breathes through its shape."
    },
    "world.fossil.2": {
      "cat": "world-fossil",
      "nature": "found",
      "name": "Banded spiral of yesterday",
      "a": "a banded spiral of yesterday",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.fossil.3034b0f8",
        "family": "fossil",
        "name": "Spiral of yesterday",
        "note": "A creature that learned to curl before time learned to pass.",
        "behavior": "investigate",
        "shape": "spiral",
        "seed": 808759544,
        "hue": 216,
        "facets": 6,
        "sat": 43,
        "orbit": 1.01,
        "pattern": "veined",
        "energy": "sleeping",
        "rarity": "familiar",
        "form": 1
      },
      "note": "A creature that learned to curl before time learned to pass. Fine bands follow the curves of its surface."
    },
    "world.fossil.3": {
      "cat": "world-fossil",
      "nature": "found",
      "name": "Hollow spiral of yesterday",
      "a": "a hollow spiral of yesterday",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.fossil.d1c48c9d",
        "family": "fossil",
        "name": "Spiral of yesterday",
        "note": "A creature that learned to curl before time learned to pass.",
        "behavior": "investigate",
        "shape": "spiral",
        "seed": 3519319197,
        "hue": 20,
        "facets": 7,
        "sat": 69,
        "orbit": 0.58,
        "pattern": "constellated",
        "energy": "orbiting",
        "rarity": "familiar",
        "form": 2
      },
      "note": "A creature that learned to curl before time learned to pass. Its empty center seems to hold a little air from elsewhere."
    },
    "world.fossil.4": {
      "cat": "world-fossil",
      "nature": "found",
      "name": "Crowned spiral of yesterday",
      "a": "a crowned spiral of yesterday",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.fossil.4b37a736",
        "family": "fossil",
        "name": "Spiral of yesterday",
        "note": "A creature that learned to curl before time learned to pass.",
        "behavior": "investigate",
        "shape": "spiral",
        "seed": 1261938486,
        "hue": 327,
        "facets": 8,
        "sat": 70,
        "orbit": 1.4,
        "pattern": "banded",
        "energy": "sleeping",
        "rarity": "familiar",
        "form": 3
      },
      "note": "A creature that learned to curl before time learned to pass. A delicate crest catches the light."
    },
    "world.fossil.5": {
      "cat": "world-fossil",
      "nature": "found",
      "name": "Twin spiral of yesterday",
      "a": "a twin spiral of yesterday",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.fossil.6b62756b",
        "family": "fossil",
        "name": "Spiral of yesterday",
        "note": "A creature that learned to curl before time learned to pass.",
        "behavior": "investigate",
        "shape": "spiral",
        "seed": 1801614699,
        "hue": 277,
        "facets": 9,
        "sat": 57,
        "orbit": 0.97,
        "pattern": "hollow",
        "energy": "flickering",
        "rarity": "familiar",
        "form": 4
      },
      "note": "A creature that learned to curl before time learned to pass. Two forms grew together and decided to stay."
    },
    "world.fossil.6": {
      "cat": "world-fossil",
      "nature": "found",
      "name": "Drifting spiral of yesterday",
      "a": "a drifting spiral of yesterday",
      "commonness": "uncommon",
      "art": "world",
      "world": {
        "id": "world.v1.fossil.f4e930ec",
        "family": "fossil",
        "name": "Spiral of yesterday",
        "note": "A creature that learned to curl before time learned to pass.",
        "behavior": "investigate",
        "shape": "spiral",
        "seed": 4108923116,
        "hue": 240,
        "facets": 10,
        "sat": 59,
        "orbit": 1.05,
        "pattern": "veined",
        "energy": "flickering",
        "rarity": "familiar",
        "form": 5
      },
      "note": "A creature that learned to curl before time learned to pass. It never quite rests against the ground."
    },
    "world.flower.1": {
      "cat": "world-flower",
      "nature": "found",
      "name": "Waking lantern orchid",
      "a": "a waking lantern orchid",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.flower.281302e7",
        "family": "flower",
        "name": "Lantern orchid",
        "note": "It opens only when it feels watched kindly.",
        "behavior": "rest",
        "shape": "petals",
        "seed": 672334567,
        "hue": 106,
        "facets": 5,
        "sat": 80,
        "orbit": 0.94,
        "pattern": "hollow",
        "energy": "flickering",
        "rarity": "familiar",
        "form": 0
      },
      "note": "It opens only when it feels watched kindly. A quiet inner light breathes through its shape."
    },
    "world.flower.2": {
      "cat": "world-flower",
      "nature": "found",
      "name": "Banded lantern orchid",
      "a": "a banded lantern orchid",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.flower.3034b0f8",
        "family": "flower",
        "name": "Lantern orchid",
        "note": "It opens only when it feels watched kindly.",
        "behavior": "rest",
        "shape": "petals",
        "seed": 808759544,
        "hue": 216,
        "facets": 6,
        "sat": 43,
        "orbit": 1.01,
        "pattern": "veined",
        "energy": "sleeping",
        "rarity": "familiar",
        "form": 1
      },
      "note": "It opens only when it feels watched kindly. Fine bands follow the curves of its surface."
    },
    "world.flower.3": {
      "cat": "world-flower",
      "nature": "found",
      "name": "Hollow lantern orchid",
      "a": "a hollow lantern orchid",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.flower.d1c48c9d",
        "family": "flower",
        "name": "Lantern orchid",
        "note": "It opens only when it feels watched kindly.",
        "behavior": "rest",
        "shape": "petals",
        "seed": 3519319197,
        "hue": 20,
        "facets": 7,
        "sat": 69,
        "orbit": 0.58,
        "pattern": "constellated",
        "energy": "orbiting",
        "rarity": "familiar",
        "form": 2
      },
      "note": "It opens only when it feels watched kindly. Its empty center seems to hold a little air from elsewhere."
    },
    "world.flower.4": {
      "cat": "world-flower",
      "nature": "found",
      "name": "Crowned lantern orchid",
      "a": "a crowned lantern orchid",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.flower.4b37a736",
        "family": "flower",
        "name": "Lantern orchid",
        "note": "It opens only when it feels watched kindly.",
        "behavior": "rest",
        "shape": "petals",
        "seed": 1261938486,
        "hue": 327,
        "facets": 8,
        "sat": 70,
        "orbit": 1.4,
        "pattern": "banded",
        "energy": "sleeping",
        "rarity": "familiar",
        "form": 3
      },
      "note": "It opens only when it feels watched kindly. A delicate crest catches the light."
    },
    "world.flower.5": {
      "cat": "world-flower",
      "nature": "found",
      "name": "Twin lantern orchid",
      "a": "a twin lantern orchid",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.flower.6b62756b",
        "family": "flower",
        "name": "Lantern orchid",
        "note": "It opens only when it feels watched kindly.",
        "behavior": "rest",
        "shape": "petals",
        "seed": 1801614699,
        "hue": 277,
        "facets": 9,
        "sat": 57,
        "orbit": 0.97,
        "pattern": "hollow",
        "energy": "flickering",
        "rarity": "familiar",
        "form": 4
      },
      "note": "It opens only when it feels watched kindly. Two forms grew together and decided to stay."
    },
    "world.flower.6": {
      "cat": "world-flower",
      "nature": "found",
      "name": "Drifting lantern orchid",
      "a": "a drifting lantern orchid",
      "commonness": "uncommon",
      "art": "world",
      "world": {
        "id": "world.v1.flower.f4e930ec",
        "family": "flower",
        "name": "Lantern orchid",
        "note": "It opens only when it feels watched kindly.",
        "behavior": "rest",
        "shape": "petals",
        "seed": 4108923116,
        "hue": 240,
        "facets": 10,
        "sat": 59,
        "orbit": 1.05,
        "pattern": "veined",
        "energy": "flickering",
        "rarity": "familiar",
        "form": 5
      },
      "note": "It opens only when it feels watched kindly. It never quite rests against the ground."
    },
    "world.celestial.1": {
      "cat": "world-celestial",
      "nature": "found",
      "name": "Waking pocket saturn",
      "a": "a waking pocket saturn",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.celestial.281302e7",
        "family": "celestial",
        "name": "Pocket Saturn",
        "note": "Its rings are patiently sweeping up stardust.",
        "behavior": "orbit",
        "shape": "planet",
        "seed": 672334567,
        "hue": 106,
        "facets": 5,
        "sat": 80,
        "orbit": 0.94,
        "pattern": "hollow",
        "energy": "flickering",
        "rarity": "familiar",
        "form": 0
      },
      "note": "Its rings are patiently sweeping up stardust. A quiet inner light breathes through its shape."
    },
    "world.celestial.2": {
      "cat": "world-celestial",
      "nature": "found",
      "name": "Banded pocket saturn",
      "a": "a banded pocket saturn",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.celestial.3034b0f8",
        "family": "celestial",
        "name": "Pocket Saturn",
        "note": "Its rings are patiently sweeping up stardust.",
        "behavior": "orbit",
        "shape": "planet",
        "seed": 808759544,
        "hue": 216,
        "facets": 6,
        "sat": 43,
        "orbit": 1.01,
        "pattern": "veined",
        "energy": "sleeping",
        "rarity": "familiar",
        "form": 1
      },
      "note": "Its rings are patiently sweeping up stardust. Fine bands follow the curves of its surface."
    },
    "world.celestial.3": {
      "cat": "world-celestial",
      "nature": "found",
      "name": "Hollow pocket saturn",
      "a": "a hollow pocket saturn",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.celestial.d1c48c9d",
        "family": "celestial",
        "name": "Pocket Saturn",
        "note": "Its rings are patiently sweeping up stardust.",
        "behavior": "orbit",
        "shape": "planet",
        "seed": 3519319197,
        "hue": 20,
        "facets": 7,
        "sat": 69,
        "orbit": 0.58,
        "pattern": "constellated",
        "energy": "orbiting",
        "rarity": "familiar",
        "form": 2
      },
      "note": "Its rings are patiently sweeping up stardust. Its empty center seems to hold a little air from elsewhere."
    },
    "world.celestial.4": {
      "cat": "world-celestial",
      "nature": "found",
      "name": "Crowned pocket saturn",
      "a": "a crowned pocket saturn",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.celestial.4b37a736",
        "family": "celestial",
        "name": "Pocket Saturn",
        "note": "Its rings are patiently sweeping up stardust.",
        "behavior": "orbit",
        "shape": "planet",
        "seed": 1261938486,
        "hue": 327,
        "facets": 8,
        "sat": 70,
        "orbit": 1.4,
        "pattern": "banded",
        "energy": "sleeping",
        "rarity": "familiar",
        "form": 3
      },
      "note": "Its rings are patiently sweeping up stardust. A delicate crest catches the light."
    },
    "world.celestial.5": {
      "cat": "world-celestial",
      "nature": "found",
      "name": "Twin pocket saturn",
      "a": "a twin pocket saturn",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.celestial.6b62756b",
        "family": "celestial",
        "name": "Pocket Saturn",
        "note": "Its rings are patiently sweeping up stardust.",
        "behavior": "orbit",
        "shape": "planet",
        "seed": 1801614699,
        "hue": 277,
        "facets": 9,
        "sat": 57,
        "orbit": 0.97,
        "pattern": "hollow",
        "energy": "flickering",
        "rarity": "familiar",
        "form": 4
      },
      "note": "Its rings are patiently sweeping up stardust. Two forms grew together and decided to stay."
    },
    "world.celestial.6": {
      "cat": "world-celestial",
      "nature": "found",
      "name": "Drifting pocket saturn",
      "a": "a drifting pocket saturn",
      "commonness": "uncommon",
      "art": "world",
      "world": {
        "id": "world.v1.celestial.f4e930ec",
        "family": "celestial",
        "name": "Pocket Saturn",
        "note": "Its rings are patiently sweeping up stardust.",
        "behavior": "orbit",
        "shape": "planet",
        "seed": 4108923116,
        "hue": 240,
        "facets": 10,
        "sat": 59,
        "orbit": 1.05,
        "pattern": "veined",
        "energy": "flickering",
        "rarity": "familiar",
        "form": 5
      },
      "note": "Its rings are patiently sweeping up stardust. It never quite rests against the ground."
    },
    "world.star.1": {
      "cat": "world-star",
      "nature": "found",
      "name": "Waking fallen wish",
      "a": "a waking fallen wish",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.star.281302e7",
        "family": "star",
        "name": "Fallen wish",
        "note": "A warm point of light that forgot what it was wishing for.",
        "behavior": "chase",
        "shape": "star",
        "seed": 672334567,
        "hue": 106,
        "facets": 5,
        "sat": 80,
        "orbit": 0.94,
        "pattern": "hollow",
        "energy": "flickering",
        "rarity": "familiar",
        "form": 0
      },
      "note": "A warm point of light that forgot what it was wishing for. A quiet inner light breathes through its shape."
    },
    "world.star.2": {
      "cat": "world-star",
      "nature": "found",
      "name": "Banded fallen wish",
      "a": "a banded fallen wish",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.star.3034b0f8",
        "family": "star",
        "name": "Fallen wish",
        "note": "A warm point of light that forgot what it was wishing for.",
        "behavior": "chase",
        "shape": "star",
        "seed": 808759544,
        "hue": 216,
        "facets": 6,
        "sat": 43,
        "orbit": 1.01,
        "pattern": "veined",
        "energy": "sleeping",
        "rarity": "familiar",
        "form": 1
      },
      "note": "A warm point of light that forgot what it was wishing for. Fine bands follow the curves of its surface."
    },
    "world.star.3": {
      "cat": "world-star",
      "nature": "found",
      "name": "Hollow fallen wish",
      "a": "a hollow fallen wish",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.star.d1c48c9d",
        "family": "star",
        "name": "Fallen wish",
        "note": "A warm point of light that forgot what it was wishing for.",
        "behavior": "chase",
        "shape": "star",
        "seed": 3519319197,
        "hue": 20,
        "facets": 7,
        "sat": 69,
        "orbit": 0.58,
        "pattern": "constellated",
        "energy": "orbiting",
        "rarity": "familiar",
        "form": 2
      },
      "note": "A warm point of light that forgot what it was wishing for. Its empty center seems to hold a little air from elsewhere."
    },
    "world.star.4": {
      "cat": "world-star",
      "nature": "found",
      "name": "Crowned fallen wish",
      "a": "a crowned fallen wish",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.star.4b37a736",
        "family": "star",
        "name": "Fallen wish",
        "note": "A warm point of light that forgot what it was wishing for.",
        "behavior": "chase",
        "shape": "star",
        "seed": 1261938486,
        "hue": 327,
        "facets": 8,
        "sat": 70,
        "orbit": 1.4,
        "pattern": "banded",
        "energy": "sleeping",
        "rarity": "familiar",
        "form": 3
      },
      "note": "A warm point of light that forgot what it was wishing for. A delicate crest catches the light."
    },
    "world.star.5": {
      "cat": "world-star",
      "nature": "found",
      "name": "Twin fallen wish",
      "a": "a twin fallen wish",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.star.6b62756b",
        "family": "star",
        "name": "Fallen wish",
        "note": "A warm point of light that forgot what it was wishing for.",
        "behavior": "chase",
        "shape": "star",
        "seed": 1801614699,
        "hue": 277,
        "facets": 9,
        "sat": 57,
        "orbit": 0.97,
        "pattern": "hollow",
        "energy": "flickering",
        "rarity": "familiar",
        "form": 4
      },
      "note": "A warm point of light that forgot what it was wishing for. Two forms grew together and decided to stay."
    },
    "world.star.6": {
      "cat": "world-star",
      "nature": "found",
      "name": "Drifting fallen wish",
      "a": "a drifting fallen wish",
      "commonness": "uncommon",
      "art": "world",
      "world": {
        "id": "world.v1.star.f4e930ec",
        "family": "star",
        "name": "Fallen wish",
        "note": "A warm point of light that forgot what it was wishing for.",
        "behavior": "chase",
        "shape": "star",
        "seed": 4108923116,
        "hue": 240,
        "facets": 10,
        "sat": 59,
        "orbit": 1.05,
        "pattern": "veined",
        "energy": "flickering",
        "rarity": "familiar",
        "form": 5
      },
      "note": "A warm point of light that forgot what it was wishing for. It never quite rests against the ground."
    },
    "world.relic.1": {
      "cat": "world-relic",
      "nature": "found",
      "name": "Waking sleeping compass",
      "a": "a waking sleeping compass",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.relic.281302e7",
        "family": "relic",
        "name": "Sleeping compass",
        "note": "The needle points toward somewhere that misses you.",
        "behavior": "investigate",
        "shape": "compass",
        "seed": 672334567,
        "hue": 106,
        "facets": 5,
        "sat": 80,
        "orbit": 0.94,
        "pattern": "hollow",
        "energy": "flickering",
        "rarity": "familiar",
        "form": 0
      },
      "note": "The needle points toward somewhere that misses you. A quiet inner light breathes through its shape."
    },
    "world.relic.2": {
      "cat": "world-relic",
      "nature": "found",
      "name": "Banded sleeping compass",
      "a": "a banded sleeping compass",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.relic.3034b0f8",
        "family": "relic",
        "name": "Sleeping compass",
        "note": "The needle points toward somewhere that misses you.",
        "behavior": "investigate",
        "shape": "compass",
        "seed": 808759544,
        "hue": 216,
        "facets": 6,
        "sat": 43,
        "orbit": 1.01,
        "pattern": "veined",
        "energy": "sleeping",
        "rarity": "familiar",
        "form": 1
      },
      "note": "The needle points toward somewhere that misses you. Fine bands follow the curves of its surface."
    },
    "world.relic.3": {
      "cat": "world-relic",
      "nature": "found",
      "name": "Hollow sleeping compass",
      "a": "a hollow sleeping compass",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.relic.d1c48c9d",
        "family": "relic",
        "name": "Sleeping compass",
        "note": "The needle points toward somewhere that misses you.",
        "behavior": "investigate",
        "shape": "compass",
        "seed": 3519319197,
        "hue": 20,
        "facets": 7,
        "sat": 69,
        "orbit": 0.58,
        "pattern": "constellated",
        "energy": "orbiting",
        "rarity": "familiar",
        "form": 2
      },
      "note": "The needle points toward somewhere that misses you. Its empty center seems to hold a little air from elsewhere."
    },
    "world.relic.4": {
      "cat": "world-relic",
      "nature": "found",
      "name": "Crowned sleeping compass",
      "a": "a crowned sleeping compass",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.relic.4b37a736",
        "family": "relic",
        "name": "Sleeping compass",
        "note": "The needle points toward somewhere that misses you.",
        "behavior": "investigate",
        "shape": "compass",
        "seed": 1261938486,
        "hue": 327,
        "facets": 8,
        "sat": 70,
        "orbit": 1.4,
        "pattern": "banded",
        "energy": "sleeping",
        "rarity": "familiar",
        "form": 3
      },
      "note": "The needle points toward somewhere that misses you. A delicate crest catches the light."
    },
    "world.relic.5": {
      "cat": "world-relic",
      "nature": "found",
      "name": "Twin sleeping compass",
      "a": "a twin sleeping compass",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.relic.6b62756b",
        "family": "relic",
        "name": "Sleeping compass",
        "note": "The needle points toward somewhere that misses you.",
        "behavior": "investigate",
        "shape": "compass",
        "seed": 1801614699,
        "hue": 277,
        "facets": 9,
        "sat": 57,
        "orbit": 0.97,
        "pattern": "hollow",
        "energy": "flickering",
        "rarity": "familiar",
        "form": 4
      },
      "note": "The needle points toward somewhere that misses you. Two forms grew together and decided to stay."
    },
    "world.relic.6": {
      "cat": "world-relic",
      "nature": "found",
      "name": "Drifting sleeping compass",
      "a": "a drifting sleeping compass",
      "commonness": "uncommon",
      "art": "world",
      "world": {
        "id": "world.v1.relic.f4e930ec",
        "family": "relic",
        "name": "Sleeping compass",
        "note": "The needle points toward somewhere that misses you.",
        "behavior": "investigate",
        "shape": "compass",
        "seed": 4108923116,
        "hue": 240,
        "facets": 10,
        "sat": 59,
        "orbit": 1.05,
        "pattern": "veined",
        "energy": "flickering",
        "rarity": "familiar",
        "form": 5
      },
      "note": "The needle points toward somewhere that misses you. It never quite rests against the ground."
    },
    "world.living.1": {
      "cat": "world-living",
      "nature": "encountered",
      "name": "Waking moss wanderer",
      "a": "a waking moss wanderer",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.living.281302e7",
        "family": "living",
        "name": "Moss wanderer",
        "note": "An unhurried tuft with very important places to be.",
        "behavior": "chase",
        "shape": "moss",
        "seed": 672334567,
        "hue": 106,
        "facets": 5,
        "sat": 80,
        "orbit": 0.94,
        "pattern": "hollow",
        "energy": "flickering",
        "rarity": "familiar",
        "form": 0
      },
      "note": "An unhurried tuft with very important places to be. A quiet inner light breathes through its shape."
    },
    "world.living.2": {
      "cat": "world-living",
      "nature": "encountered",
      "name": "Banded moss wanderer",
      "a": "a banded moss wanderer",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.living.3034b0f8",
        "family": "living",
        "name": "Moss wanderer",
        "note": "An unhurried tuft with very important places to be.",
        "behavior": "chase",
        "shape": "moss",
        "seed": 808759544,
        "hue": 216,
        "facets": 6,
        "sat": 43,
        "orbit": 1.01,
        "pattern": "veined",
        "energy": "sleeping",
        "rarity": "familiar",
        "form": 1
      },
      "note": "An unhurried tuft with very important places to be. Fine bands follow the curves of its surface."
    },
    "world.living.3": {
      "cat": "world-living",
      "nature": "encountered",
      "name": "Hollow moss wanderer",
      "a": "a hollow moss wanderer",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.living.d1c48c9d",
        "family": "living",
        "name": "Moss wanderer",
        "note": "An unhurried tuft with very important places to be.",
        "behavior": "chase",
        "shape": "moss",
        "seed": 3519319197,
        "hue": 20,
        "facets": 7,
        "sat": 69,
        "orbit": 0.58,
        "pattern": "constellated",
        "energy": "orbiting",
        "rarity": "familiar",
        "form": 2
      },
      "note": "An unhurried tuft with very important places to be. Its empty center seems to hold a little air from elsewhere."
    },
    "world.living.4": {
      "cat": "world-living",
      "nature": "encountered",
      "name": "Crowned moss wanderer",
      "a": "a crowned moss wanderer",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.living.4b37a736",
        "family": "living",
        "name": "Moss wanderer",
        "note": "An unhurried tuft with very important places to be.",
        "behavior": "chase",
        "shape": "moss",
        "seed": 1261938486,
        "hue": 327,
        "facets": 8,
        "sat": 70,
        "orbit": 1.4,
        "pattern": "banded",
        "energy": "sleeping",
        "rarity": "familiar",
        "form": 3
      },
      "note": "An unhurried tuft with very important places to be. A delicate crest catches the light."
    },
    "world.living.5": {
      "cat": "world-living",
      "nature": "encountered",
      "name": "Twin moss wanderer",
      "a": "a twin moss wanderer",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.living.6b62756b",
        "family": "living",
        "name": "Moss wanderer",
        "note": "An unhurried tuft with very important places to be.",
        "behavior": "chase",
        "shape": "moss",
        "seed": 1801614699,
        "hue": 277,
        "facets": 9,
        "sat": 57,
        "orbit": 0.97,
        "pattern": "hollow",
        "energy": "flickering",
        "rarity": "familiar",
        "form": 4
      },
      "note": "An unhurried tuft with very important places to be. Two forms grew together and decided to stay."
    },
    "world.living.6": {
      "cat": "world-living",
      "nature": "encountered",
      "name": "Drifting moss wanderer",
      "a": "a drifting moss wanderer",
      "commonness": "uncommon",
      "art": "world",
      "world": {
        "id": "world.v1.living.f4e930ec",
        "family": "living",
        "name": "Moss wanderer",
        "note": "An unhurried tuft with very important places to be.",
        "behavior": "chase",
        "shape": "moss",
        "seed": 4108923116,
        "hue": 240,
        "facets": 10,
        "sat": 59,
        "orbit": 1.05,
        "pattern": "veined",
        "energy": "flickering",
        "rarity": "familiar",
        "form": 5
      },
      "note": "An unhurried tuft with very important places to be. It never quite rests against the ground."
    },
    "world.egg.1": {
      "cat": "world-egg",
      "nature": "found",
      "name": "Waking rain egg",
      "a": "a waking rain egg",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.egg.281302e7",
        "family": "egg",
        "name": "Rain egg",
        "note": "Something inside is dreaming about the sea.",
        "behavior": "rest",
        "shape": "egg",
        "seed": 672334567,
        "hue": 106,
        "facets": 5,
        "sat": 80,
        "orbit": 0.94,
        "pattern": "hollow",
        "energy": "flickering",
        "rarity": "familiar",
        "form": 0
      },
      "note": "Something inside is dreaming about the sea. A quiet inner light breathes through its shape."
    },
    "world.egg.2": {
      "cat": "world-egg",
      "nature": "found",
      "name": "Banded rain egg",
      "a": "a banded rain egg",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.egg.3034b0f8",
        "family": "egg",
        "name": "Rain egg",
        "note": "Something inside is dreaming about the sea.",
        "behavior": "rest",
        "shape": "egg",
        "seed": 808759544,
        "hue": 216,
        "facets": 6,
        "sat": 43,
        "orbit": 1.01,
        "pattern": "veined",
        "energy": "sleeping",
        "rarity": "familiar",
        "form": 1
      },
      "note": "Something inside is dreaming about the sea. Fine bands follow the curves of its surface."
    },
    "world.egg.3": {
      "cat": "world-egg",
      "nature": "found",
      "name": "Hollow rain egg",
      "a": "a hollow rain egg",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.egg.d1c48c9d",
        "family": "egg",
        "name": "Rain egg",
        "note": "Something inside is dreaming about the sea.",
        "behavior": "rest",
        "shape": "egg",
        "seed": 3519319197,
        "hue": 20,
        "facets": 7,
        "sat": 69,
        "orbit": 0.58,
        "pattern": "constellated",
        "energy": "orbiting",
        "rarity": "familiar",
        "form": 2
      },
      "note": "Something inside is dreaming about the sea. Its empty center seems to hold a little air from elsewhere."
    },
    "world.egg.4": {
      "cat": "world-egg",
      "nature": "found",
      "name": "Crowned rain egg",
      "a": "a crowned rain egg",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.egg.4b37a736",
        "family": "egg",
        "name": "Rain egg",
        "note": "Something inside is dreaming about the sea.",
        "behavior": "rest",
        "shape": "egg",
        "seed": 1261938486,
        "hue": 327,
        "facets": 8,
        "sat": 70,
        "orbit": 1.4,
        "pattern": "banded",
        "energy": "sleeping",
        "rarity": "familiar",
        "form": 3
      },
      "note": "Something inside is dreaming about the sea. A delicate crest catches the light."
    },
    "world.egg.5": {
      "cat": "world-egg",
      "nature": "found",
      "name": "Twin rain egg",
      "a": "a twin rain egg",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.egg.6b62756b",
        "family": "egg",
        "name": "Rain egg",
        "note": "Something inside is dreaming about the sea.",
        "behavior": "rest",
        "shape": "egg",
        "seed": 1801614699,
        "hue": 277,
        "facets": 9,
        "sat": 57,
        "orbit": 0.97,
        "pattern": "hollow",
        "energy": "flickering",
        "rarity": "familiar",
        "form": 4
      },
      "note": "Something inside is dreaming about the sea. Two forms grew together and decided to stay."
    },
    "world.egg.6": {
      "cat": "world-egg",
      "nature": "found",
      "name": "Drifting rain egg",
      "a": "a drifting rain egg",
      "commonness": "uncommon",
      "art": "world",
      "world": {
        "id": "world.v1.egg.f4e930ec",
        "family": "egg",
        "name": "Rain egg",
        "note": "Something inside is dreaming about the sea.",
        "behavior": "rest",
        "shape": "egg",
        "seed": 4108923116,
        "hue": 240,
        "facets": 10,
        "sat": 59,
        "orbit": 1.05,
        "pattern": "veined",
        "energy": "flickering",
        "rarity": "familiar",
        "form": 5
      },
      "note": "Something inside is dreaming about the sea. It never quite rests against the ground."
    },
    "world.shell.1": {
      "cat": "world-shell",
      "nature": "found",
      "name": "Waking tide whisper",
      "a": "a waking tide whisper",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.shell.281302e7",
        "family": "shell",
        "name": "Tide whisper",
        "note": "Hold it close. There is a very small ocean in there.",
        "behavior": "show",
        "shape": "shell",
        "seed": 672334567,
        "hue": 106,
        "facets": 5,
        "sat": 80,
        "orbit": 0.94,
        "pattern": "hollow",
        "energy": "flickering",
        "rarity": "familiar",
        "form": 0
      },
      "note": "Hold it close. There is a very small ocean in there. A quiet inner light breathes through its shape."
    },
    "world.shell.2": {
      "cat": "world-shell",
      "nature": "found",
      "name": "Banded tide whisper",
      "a": "a banded tide whisper",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.shell.3034b0f8",
        "family": "shell",
        "name": "Tide whisper",
        "note": "Hold it close. There is a very small ocean in there.",
        "behavior": "show",
        "shape": "shell",
        "seed": 808759544,
        "hue": 216,
        "facets": 6,
        "sat": 43,
        "orbit": 1.01,
        "pattern": "veined",
        "energy": "sleeping",
        "rarity": "familiar",
        "form": 1
      },
      "note": "Hold it close. There is a very small ocean in there. Fine bands follow the curves of its surface."
    },
    "world.shell.3": {
      "cat": "world-shell",
      "nature": "found",
      "name": "Hollow tide whisper",
      "a": "a hollow tide whisper",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.shell.d1c48c9d",
        "family": "shell",
        "name": "Tide whisper",
        "note": "Hold it close. There is a very small ocean in there.",
        "behavior": "show",
        "shape": "shell",
        "seed": 3519319197,
        "hue": 20,
        "facets": 7,
        "sat": 69,
        "orbit": 0.58,
        "pattern": "constellated",
        "energy": "orbiting",
        "rarity": "familiar",
        "form": 2
      },
      "note": "Hold it close. There is a very small ocean in there. Its empty center seems to hold a little air from elsewhere."
    },
    "world.shell.4": {
      "cat": "world-shell",
      "nature": "found",
      "name": "Crowned tide whisper",
      "a": "a crowned tide whisper",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.shell.4b37a736",
        "family": "shell",
        "name": "Tide whisper",
        "note": "Hold it close. There is a very small ocean in there.",
        "behavior": "show",
        "shape": "shell",
        "seed": 1261938486,
        "hue": 327,
        "facets": 8,
        "sat": 70,
        "orbit": 1.4,
        "pattern": "banded",
        "energy": "sleeping",
        "rarity": "familiar",
        "form": 3
      },
      "note": "Hold it close. There is a very small ocean in there. A delicate crest catches the light."
    },
    "world.shell.5": {
      "cat": "world-shell",
      "nature": "found",
      "name": "Twin tide whisper",
      "a": "a twin tide whisper",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.shell.6b62756b",
        "family": "shell",
        "name": "Tide whisper",
        "note": "Hold it close. There is a very small ocean in there.",
        "behavior": "show",
        "shape": "shell",
        "seed": 1801614699,
        "hue": 277,
        "facets": 9,
        "sat": 57,
        "orbit": 0.97,
        "pattern": "hollow",
        "energy": "flickering",
        "rarity": "familiar",
        "form": 4
      },
      "note": "Hold it close. There is a very small ocean in there. Two forms grew together and decided to stay."
    },
    "world.shell.6": {
      "cat": "world-shell",
      "nature": "found",
      "name": "Drifting tide whisper",
      "a": "a drifting tide whisper",
      "commonness": "uncommon",
      "art": "world",
      "world": {
        "id": "world.v1.shell.f4e930ec",
        "family": "shell",
        "name": "Tide whisper",
        "note": "Hold it close. There is a very small ocean in there.",
        "behavior": "show",
        "shape": "shell",
        "seed": 4108923116,
        "hue": 240,
        "facets": 10,
        "sat": 59,
        "orbit": 1.05,
        "pattern": "veined",
        "energy": "flickering",
        "rarity": "familiar",
        "form": 5
      },
      "note": "Hold it close. There is a very small ocean in there. It never quite rests against the ground."
    },
    "world.dimension.1": {
      "cat": "world-dimension",
      "nature": "found",
      "name": "Waking impossible window",
      "a": "a waking impossible window",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.dimension.281302e7",
        "family": "dimension",
        "name": "Impossible window",
        "note": "One corner is always a little farther away than it should be.",
        "behavior": "investigate",
        "shape": "cube",
        "seed": 672334567,
        "hue": 106,
        "facets": 5,
        "sat": 80,
        "orbit": 0.94,
        "pattern": "hollow",
        "energy": "flickering",
        "rarity": "familiar",
        "form": 0
      },
      "note": "One corner is always a little farther away than it should be. A quiet inner light breathes through its shape."
    },
    "world.dimension.2": {
      "cat": "world-dimension",
      "nature": "found",
      "name": "Banded impossible window",
      "a": "a banded impossible window",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.dimension.3034b0f8",
        "family": "dimension",
        "name": "Impossible window",
        "note": "One corner is always a little farther away than it should be.",
        "behavior": "investigate",
        "shape": "cube",
        "seed": 808759544,
        "hue": 216,
        "facets": 6,
        "sat": 43,
        "orbit": 1.01,
        "pattern": "veined",
        "energy": "sleeping",
        "rarity": "familiar",
        "form": 1
      },
      "note": "One corner is always a little farther away than it should be. Fine bands follow the curves of its surface."
    },
    "world.dimension.3": {
      "cat": "world-dimension",
      "nature": "found",
      "name": "Hollow impossible window",
      "a": "a hollow impossible window",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.dimension.d1c48c9d",
        "family": "dimension",
        "name": "Impossible window",
        "note": "One corner is always a little farther away than it should be.",
        "behavior": "investigate",
        "shape": "cube",
        "seed": 3519319197,
        "hue": 20,
        "facets": 7,
        "sat": 69,
        "orbit": 0.58,
        "pattern": "constellated",
        "energy": "orbiting",
        "rarity": "familiar",
        "form": 2
      },
      "note": "One corner is always a little farther away than it should be. Its empty center seems to hold a little air from elsewhere."
    },
    "world.dimension.4": {
      "cat": "world-dimension",
      "nature": "found",
      "name": "Crowned impossible window",
      "a": "a crowned impossible window",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.dimension.4b37a736",
        "family": "dimension",
        "name": "Impossible window",
        "note": "One corner is always a little farther away than it should be.",
        "behavior": "investigate",
        "shape": "cube",
        "seed": 1261938486,
        "hue": 327,
        "facets": 8,
        "sat": 70,
        "orbit": 1.4,
        "pattern": "banded",
        "energy": "sleeping",
        "rarity": "familiar",
        "form": 3
      },
      "note": "One corner is always a little farther away than it should be. A delicate crest catches the light."
    },
    "world.dimension.5": {
      "cat": "world-dimension",
      "nature": "found",
      "name": "Twin impossible window",
      "a": "a twin impossible window",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.dimension.6b62756b",
        "family": "dimension",
        "name": "Impossible window",
        "note": "One corner is always a little farther away than it should be.",
        "behavior": "investigate",
        "shape": "cube",
        "seed": 1801614699,
        "hue": 277,
        "facets": 9,
        "sat": 57,
        "orbit": 0.97,
        "pattern": "hollow",
        "energy": "flickering",
        "rarity": "familiar",
        "form": 4
      },
      "note": "One corner is always a little farther away than it should be. Two forms grew together and decided to stay."
    },
    "world.dimension.6": {
      "cat": "world-dimension",
      "nature": "found",
      "name": "Drifting impossible window",
      "a": "a drifting impossible window",
      "commonness": "uncommon",
      "art": "world",
      "world": {
        "id": "world.v1.dimension.f4e930ec",
        "family": "dimension",
        "name": "Impossible window",
        "note": "One corner is always a little farther away than it should be.",
        "behavior": "investigate",
        "shape": "cube",
        "seed": 4108923116,
        "hue": 240,
        "facets": 10,
        "sat": 59,
        "orbit": 1.05,
        "pattern": "veined",
        "energy": "flickering",
        "rarity": "familiar",
        "form": 5
      },
      "note": "One corner is always a little farther away than it should be. It never quite rests against the ground."
    },
    "world.oddity.1": {
      "cat": "world-oddity",
      "nature": "found",
      "name": "Waking royal teaspoon",
      "a": "a waking royal teaspoon",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.oddity.281302e7",
        "family": "oddity",
        "name": "Royal teaspoon",
        "note": "It expects to be addressed with proper ceremony.",
        "behavior": "play",
        "shape": "spoon",
        "seed": 672334567,
        "hue": 106,
        "facets": 5,
        "sat": 80,
        "orbit": 0.94,
        "pattern": "hollow",
        "energy": "flickering",
        "rarity": "familiar",
        "form": 0
      },
      "note": "It expects to be addressed with proper ceremony. A quiet inner light breathes through its shape."
    },
    "world.oddity.2": {
      "cat": "world-oddity",
      "nature": "found",
      "name": "Banded royal teaspoon",
      "a": "a banded royal teaspoon",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.oddity.3034b0f8",
        "family": "oddity",
        "name": "Royal teaspoon",
        "note": "It expects to be addressed with proper ceremony.",
        "behavior": "play",
        "shape": "spoon",
        "seed": 808759544,
        "hue": 216,
        "facets": 6,
        "sat": 43,
        "orbit": 1.01,
        "pattern": "veined",
        "energy": "sleeping",
        "rarity": "familiar",
        "form": 1
      },
      "note": "It expects to be addressed with proper ceremony. Fine bands follow the curves of its surface."
    },
    "world.oddity.3": {
      "cat": "world-oddity",
      "nature": "found",
      "name": "Hollow royal teaspoon",
      "a": "a hollow royal teaspoon",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.oddity.d1c48c9d",
        "family": "oddity",
        "name": "Royal teaspoon",
        "note": "It expects to be addressed with proper ceremony.",
        "behavior": "play",
        "shape": "spoon",
        "seed": 3519319197,
        "hue": 20,
        "facets": 7,
        "sat": 69,
        "orbit": 0.58,
        "pattern": "constellated",
        "energy": "orbiting",
        "rarity": "familiar",
        "form": 2
      },
      "note": "It expects to be addressed with proper ceremony. Its empty center seems to hold a little air from elsewhere."
    },
    "world.oddity.4": {
      "cat": "world-oddity",
      "nature": "found",
      "name": "Crowned royal teaspoon",
      "a": "a crowned royal teaspoon",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.oddity.4b37a736",
        "family": "oddity",
        "name": "Royal teaspoon",
        "note": "It expects to be addressed with proper ceremony.",
        "behavior": "play",
        "shape": "spoon",
        "seed": 1261938486,
        "hue": 327,
        "facets": 8,
        "sat": 70,
        "orbit": 1.4,
        "pattern": "banded",
        "energy": "sleeping",
        "rarity": "familiar",
        "form": 3
      },
      "note": "It expects to be addressed with proper ceremony. A delicate crest catches the light."
    },
    "world.oddity.5": {
      "cat": "world-oddity",
      "nature": "found",
      "name": "Twin royal teaspoon",
      "a": "a twin royal teaspoon",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.oddity.6b62756b",
        "family": "oddity",
        "name": "Royal teaspoon",
        "note": "It expects to be addressed with proper ceremony.",
        "behavior": "play",
        "shape": "spoon",
        "seed": 1801614699,
        "hue": 277,
        "facets": 9,
        "sat": 57,
        "orbit": 0.97,
        "pattern": "hollow",
        "energy": "flickering",
        "rarity": "familiar",
        "form": 4
      },
      "note": "It expects to be addressed with proper ceremony. Two forms grew together and decided to stay."
    },
    "world.oddity.6": {
      "cat": "world-oddity",
      "nature": "found",
      "name": "Drifting royal teaspoon",
      "a": "a drifting royal teaspoon",
      "commonness": "uncommon",
      "art": "world",
      "world": {
        "id": "world.v1.oddity.f4e930ec",
        "family": "oddity",
        "name": "Royal teaspoon",
        "note": "It expects to be addressed with proper ceremony.",
        "behavior": "play",
        "shape": "spoon",
        "seed": 4108923116,
        "hue": 240,
        "facets": 10,
        "sat": 59,
        "orbit": 1.05,
        "pattern": "veined",
        "energy": "flickering",
        "rarity": "familiar",
        "form": 5
      },
      "note": "It expects to be addressed with proper ceremony. It never quite rests against the ground."
    },
    "world.keepsake.1": {
      "cat": "world-keepsake",
      "nature": "made",
      "name": "Waking two-light knot",
      "a": "a waking two-light knot",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.keepsake.281302e7",
        "family": "keepsake",
        "name": "Two-light knot",
        "note": "Made where two creatures left their light tangled together.",
        "behavior": "show",
        "shape": "knot",
        "seed": 672334567,
        "hue": 106,
        "facets": 5,
        "sat": 80,
        "orbit": 0.94,
        "pattern": "hollow",
        "energy": "flickering",
        "rarity": "familiar",
        "form": 0
      },
      "note": "Made where two creatures left their light tangled together. A quiet inner light breathes through its shape."
    },
    "world.keepsake.2": {
      "cat": "world-keepsake",
      "nature": "made",
      "name": "Banded two-light knot",
      "a": "a banded two-light knot",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.keepsake.3034b0f8",
        "family": "keepsake",
        "name": "Two-light knot",
        "note": "Made where two creatures left their light tangled together.",
        "behavior": "show",
        "shape": "knot",
        "seed": 808759544,
        "hue": 216,
        "facets": 6,
        "sat": 43,
        "orbit": 1.01,
        "pattern": "veined",
        "energy": "sleeping",
        "rarity": "familiar",
        "form": 1
      },
      "note": "Made where two creatures left their light tangled together. Fine bands follow the curves of its surface."
    },
    "world.keepsake.3": {
      "cat": "world-keepsake",
      "nature": "made",
      "name": "Hollow two-light knot",
      "a": "a hollow two-light knot",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.keepsake.d1c48c9d",
        "family": "keepsake",
        "name": "Two-light knot",
        "note": "Made where two creatures left their light tangled together.",
        "behavior": "show",
        "shape": "knot",
        "seed": 3519319197,
        "hue": 20,
        "facets": 7,
        "sat": 69,
        "orbit": 0.58,
        "pattern": "constellated",
        "energy": "orbiting",
        "rarity": "familiar",
        "form": 2
      },
      "note": "Made where two creatures left their light tangled together. Its empty center seems to hold a little air from elsewhere."
    },
    "world.keepsake.4": {
      "cat": "world-keepsake",
      "nature": "made",
      "name": "Crowned two-light knot",
      "a": "a crowned two-light knot",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.keepsake.4b37a736",
        "family": "keepsake",
        "name": "Two-light knot",
        "note": "Made where two creatures left their light tangled together.",
        "behavior": "show",
        "shape": "knot",
        "seed": 1261938486,
        "hue": 327,
        "facets": 8,
        "sat": 70,
        "orbit": 1.4,
        "pattern": "banded",
        "energy": "sleeping",
        "rarity": "familiar",
        "form": 3
      },
      "note": "Made where two creatures left their light tangled together. A delicate crest catches the light."
    },
    "world.keepsake.5": {
      "cat": "world-keepsake",
      "nature": "made",
      "name": "Twin two-light knot",
      "a": "a twin two-light knot",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.keepsake.6b62756b",
        "family": "keepsake",
        "name": "Two-light knot",
        "note": "Made where two creatures left their light tangled together.",
        "behavior": "show",
        "shape": "knot",
        "seed": 1801614699,
        "hue": 277,
        "facets": 9,
        "sat": 57,
        "orbit": 0.97,
        "pattern": "hollow",
        "energy": "flickering",
        "rarity": "familiar",
        "form": 4
      },
      "note": "Made where two creatures left their light tangled together. Two forms grew together and decided to stay."
    },
    "world.keepsake.6": {
      "cat": "world-keepsake",
      "nature": "made",
      "name": "Drifting two-light knot",
      "a": "a drifting two-light knot",
      "commonness": "uncommon",
      "art": "world",
      "world": {
        "id": "world.v1.keepsake.f4e930ec",
        "family": "keepsake",
        "name": "Two-light knot",
        "note": "Made where two creatures left their light tangled together.",
        "behavior": "show",
        "shape": "knot",
        "seed": 4108923116,
        "hue": 240,
        "facets": 10,
        "sat": 59,
        "orbit": 1.05,
        "pattern": "veined",
        "energy": "flickering",
        "rarity": "familiar",
        "form": 5
      },
      "note": "Made where two creatures left their light tangled together. It never quite rests against the ground."
    },
    "world.comet.1": {
      "cat": "world-comet",
      "nature": "found",
      "name": "Waking unfinished journey",
      "a": "a waking unfinished journey",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.comet.281302e7",
        "family": "comet",
        "name": "Unfinished journey",
        "note": "Its tail is a map of all the places it has not been.",
        "behavior": "chase",
        "shape": "comet",
        "seed": 672334567,
        "hue": 106,
        "facets": 5,
        "sat": 80,
        "orbit": 0.94,
        "pattern": "hollow",
        "energy": "flickering",
        "rarity": "familiar",
        "form": 0
      },
      "note": "Its tail is a map of all the places it has not been. A quiet inner light breathes through its shape."
    },
    "world.comet.2": {
      "cat": "world-comet",
      "nature": "found",
      "name": "Banded unfinished journey",
      "a": "a banded unfinished journey",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.comet.3034b0f8",
        "family": "comet",
        "name": "Unfinished journey",
        "note": "Its tail is a map of all the places it has not been.",
        "behavior": "chase",
        "shape": "comet",
        "seed": 808759544,
        "hue": 216,
        "facets": 6,
        "sat": 43,
        "orbit": 1.01,
        "pattern": "veined",
        "energy": "sleeping",
        "rarity": "familiar",
        "form": 1
      },
      "note": "Its tail is a map of all the places it has not been. Fine bands follow the curves of its surface."
    },
    "world.comet.3": {
      "cat": "world-comet",
      "nature": "found",
      "name": "Hollow unfinished journey",
      "a": "a hollow unfinished journey",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.comet.d1c48c9d",
        "family": "comet",
        "name": "Unfinished journey",
        "note": "Its tail is a map of all the places it has not been.",
        "behavior": "chase",
        "shape": "comet",
        "seed": 3519319197,
        "hue": 20,
        "facets": 7,
        "sat": 69,
        "orbit": 0.58,
        "pattern": "constellated",
        "energy": "orbiting",
        "rarity": "familiar",
        "form": 2
      },
      "note": "Its tail is a map of all the places it has not been. Its empty center seems to hold a little air from elsewhere."
    },
    "world.comet.4": {
      "cat": "world-comet",
      "nature": "found",
      "name": "Crowned unfinished journey",
      "a": "a crowned unfinished journey",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.comet.4b37a736",
        "family": "comet",
        "name": "Unfinished journey",
        "note": "Its tail is a map of all the places it has not been.",
        "behavior": "chase",
        "shape": "comet",
        "seed": 1261938486,
        "hue": 327,
        "facets": 8,
        "sat": 70,
        "orbit": 1.4,
        "pattern": "banded",
        "energy": "sleeping",
        "rarity": "familiar",
        "form": 3
      },
      "note": "Its tail is a map of all the places it has not been. A delicate crest catches the light."
    },
    "world.comet.5": {
      "cat": "world-comet",
      "nature": "found",
      "name": "Twin unfinished journey",
      "a": "a twin unfinished journey",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.comet.6b62756b",
        "family": "comet",
        "name": "Unfinished journey",
        "note": "Its tail is a map of all the places it has not been.",
        "behavior": "chase",
        "shape": "comet",
        "seed": 1801614699,
        "hue": 277,
        "facets": 9,
        "sat": 57,
        "orbit": 0.97,
        "pattern": "hollow",
        "energy": "flickering",
        "rarity": "familiar",
        "form": 4
      },
      "note": "Its tail is a map of all the places it has not been. Two forms grew together and decided to stay."
    },
    "world.comet.6": {
      "cat": "world-comet",
      "nature": "found",
      "name": "Drifting unfinished journey",
      "a": "a drifting unfinished journey",
      "commonness": "uncommon",
      "art": "world",
      "world": {
        "id": "world.v1.comet.f4e930ec",
        "family": "comet",
        "name": "Unfinished journey",
        "note": "Its tail is a map of all the places it has not been.",
        "behavior": "chase",
        "shape": "comet",
        "seed": 4108923116,
        "hue": 240,
        "facets": 10,
        "sat": 59,
        "orbit": 1.05,
        "pattern": "veined",
        "energy": "flickering",
        "rarity": "familiar",
        "form": 5
      },
      "note": "Its tail is a map of all the places it has not been. It never quite rests against the ground."
    },
    "world.bell.1": {
      "cat": "world-bell",
      "nature": "found",
      "name": "Waking silent bell",
      "a": "a waking silent bell",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.bell.281302e7",
        "family": "bell",
        "name": "Silent bell",
        "note": "Its sound arrives as a feeling of being welcome.",
        "behavior": "play",
        "shape": "bell",
        "seed": 672334567,
        "hue": 106,
        "facets": 5,
        "sat": 80,
        "orbit": 0.94,
        "pattern": "hollow",
        "energy": "flickering",
        "rarity": "familiar",
        "form": 0
      },
      "note": "Its sound arrives as a feeling of being welcome. A quiet inner light breathes through its shape."
    },
    "world.bell.2": {
      "cat": "world-bell",
      "nature": "found",
      "name": "Banded silent bell",
      "a": "a banded silent bell",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.bell.3034b0f8",
        "family": "bell",
        "name": "Silent bell",
        "note": "Its sound arrives as a feeling of being welcome.",
        "behavior": "play",
        "shape": "bell",
        "seed": 808759544,
        "hue": 216,
        "facets": 6,
        "sat": 43,
        "orbit": 1.01,
        "pattern": "veined",
        "energy": "sleeping",
        "rarity": "familiar",
        "form": 1
      },
      "note": "Its sound arrives as a feeling of being welcome. Fine bands follow the curves of its surface."
    },
    "world.bell.3": {
      "cat": "world-bell",
      "nature": "found",
      "name": "Hollow silent bell",
      "a": "a hollow silent bell",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.bell.d1c48c9d",
        "family": "bell",
        "name": "Silent bell",
        "note": "Its sound arrives as a feeling of being welcome.",
        "behavior": "play",
        "shape": "bell",
        "seed": 3519319197,
        "hue": 20,
        "facets": 7,
        "sat": 69,
        "orbit": 0.58,
        "pattern": "constellated",
        "energy": "orbiting",
        "rarity": "familiar",
        "form": 2
      },
      "note": "Its sound arrives as a feeling of being welcome. Its empty center seems to hold a little air from elsewhere."
    },
    "world.bell.4": {
      "cat": "world-bell",
      "nature": "found",
      "name": "Crowned silent bell",
      "a": "a crowned silent bell",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.bell.4b37a736",
        "family": "bell",
        "name": "Silent bell",
        "note": "Its sound arrives as a feeling of being welcome.",
        "behavior": "play",
        "shape": "bell",
        "seed": 1261938486,
        "hue": 327,
        "facets": 8,
        "sat": 70,
        "orbit": 1.4,
        "pattern": "banded",
        "energy": "sleeping",
        "rarity": "familiar",
        "form": 3
      },
      "note": "Its sound arrives as a feeling of being welcome. A delicate crest catches the light."
    },
    "world.bell.5": {
      "cat": "world-bell",
      "nature": "found",
      "name": "Twin silent bell",
      "a": "a twin silent bell",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.bell.6b62756b",
        "family": "bell",
        "name": "Silent bell",
        "note": "Its sound arrives as a feeling of being welcome.",
        "behavior": "play",
        "shape": "bell",
        "seed": 1801614699,
        "hue": 277,
        "facets": 9,
        "sat": 57,
        "orbit": 0.97,
        "pattern": "hollow",
        "energy": "flickering",
        "rarity": "familiar",
        "form": 4
      },
      "note": "Its sound arrives as a feeling of being welcome. Two forms grew together and decided to stay."
    },
    "world.bell.6": {
      "cat": "world-bell",
      "nature": "found",
      "name": "Drifting silent bell",
      "a": "a drifting silent bell",
      "commonness": "uncommon",
      "art": "world",
      "world": {
        "id": "world.v1.bell.f4e930ec",
        "family": "bell",
        "name": "Silent bell",
        "note": "Its sound arrives as a feeling of being welcome.",
        "behavior": "play",
        "shape": "bell",
        "seed": 4108923116,
        "hue": 240,
        "facets": 10,
        "sat": 59,
        "orbit": 1.05,
        "pattern": "veined",
        "energy": "flickering",
        "rarity": "familiar",
        "form": 5
      },
      "note": "Its sound arrives as a feeling of being welcome. It never quite rests against the ground."
    },
    "world.seed.1": {
      "cat": "world-seed",
      "nature": "found",
      "name": "Waking world seed",
      "a": "a waking world seed",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.seed.281302e7",
        "family": "seed",
        "name": "World seed",
        "note": "A landscape too young to know which way is up.",
        "behavior": "rest",
        "shape": "seed",
        "seed": 672334567,
        "hue": 106,
        "facets": 5,
        "sat": 80,
        "orbit": 0.94,
        "pattern": "hollow",
        "energy": "flickering",
        "rarity": "familiar",
        "form": 0
      },
      "note": "A landscape too young to know which way is up. A quiet inner light breathes through its shape."
    },
    "world.seed.2": {
      "cat": "world-seed",
      "nature": "found",
      "name": "Banded world seed",
      "a": "a banded world seed",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.seed.3034b0f8",
        "family": "seed",
        "name": "World seed",
        "note": "A landscape too young to know which way is up.",
        "behavior": "rest",
        "shape": "seed",
        "seed": 808759544,
        "hue": 216,
        "facets": 6,
        "sat": 43,
        "orbit": 1.01,
        "pattern": "veined",
        "energy": "sleeping",
        "rarity": "familiar",
        "form": 1
      },
      "note": "A landscape too young to know which way is up. Fine bands follow the curves of its surface."
    },
    "world.seed.3": {
      "cat": "world-seed",
      "nature": "found",
      "name": "Hollow world seed",
      "a": "a hollow world seed",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.seed.d1c48c9d",
        "family": "seed",
        "name": "World seed",
        "note": "A landscape too young to know which way is up.",
        "behavior": "rest",
        "shape": "seed",
        "seed": 3519319197,
        "hue": 20,
        "facets": 7,
        "sat": 69,
        "orbit": 0.58,
        "pattern": "constellated",
        "energy": "orbiting",
        "rarity": "familiar",
        "form": 2
      },
      "note": "A landscape too young to know which way is up. Its empty center seems to hold a little air from elsewhere."
    },
    "world.seed.4": {
      "cat": "world-seed",
      "nature": "found",
      "name": "Crowned world seed",
      "a": "a crowned world seed",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.seed.4b37a736",
        "family": "seed",
        "name": "World seed",
        "note": "A landscape too young to know which way is up.",
        "behavior": "rest",
        "shape": "seed",
        "seed": 1261938486,
        "hue": 327,
        "facets": 8,
        "sat": 70,
        "orbit": 1.4,
        "pattern": "banded",
        "energy": "sleeping",
        "rarity": "familiar",
        "form": 3
      },
      "note": "A landscape too young to know which way is up. A delicate crest catches the light."
    },
    "world.seed.5": {
      "cat": "world-seed",
      "nature": "found",
      "name": "Twin world seed",
      "a": "a twin world seed",
      "commonness": "common",
      "art": "world",
      "world": {
        "id": "world.v1.seed.6b62756b",
        "family": "seed",
        "name": "World seed",
        "note": "A landscape too young to know which way is up.",
        "behavior": "rest",
        "shape": "seed",
        "seed": 1801614699,
        "hue": 277,
        "facets": 9,
        "sat": 57,
        "orbit": 0.97,
        "pattern": "hollow",
        "energy": "flickering",
        "rarity": "familiar",
        "form": 4
      },
      "note": "A landscape too young to know which way is up. Two forms grew together and decided to stay."
    },
    "world.seed.6": {
      "cat": "world-seed",
      "nature": "found",
      "name": "Drifting world seed",
      "a": "a drifting world seed",
      "commonness": "uncommon",
      "art": "world",
      "world": {
        "id": "world.v1.seed.f4e930ec",
        "family": "seed",
        "name": "World seed",
        "note": "A landscape too young to know which way is up.",
        "behavior": "rest",
        "shape": "seed",
        "seed": 4108923116,
        "hue": 240,
        "facets": 10,
        "sat": 59,
        "orbit": 1.05,
        "pattern": "veined",
        "energy": "flickering",
        "rarity": "familiar",
        "form": 5
      },
      "note": "A landscape too young to know which way is up. It never quite rests against the ground."
    }
  },
  "sources": {
    "fishing": {
      "fish": "species",
      "boot": "aquatic.oddity.boot",
      "key": "aquatic.oddity.key",
      "shell": "aquatic.oddity.shell",
      "star": "aquatic.oddity.star"
    },
    "gardening": {
      "flower": "petals"
    },
    "building": {
      "tower": "creation.tower"
    },
    "drawing": {
      "drawing": "shapes"
    },
    "expedition": {
      "crystal": "artifact.crystal",
      "shell": "artifact.shell",
      "key": "artifact.key",
      "feather": "artifact.feather",
      "seedpod": "botanical.seedpod",
      "lantern": "artifact.lantern",
      "cube": "artifact.cube",
      "ring": "artifact.ring",
      "star": "artifact.star",
      "world_geode_1": "world.geode.1",
      "world_geode_2": "world.geode.2",
      "world_geode_3": "world.geode.3",
      "world_geode_4": "world.geode.4",
      "world_geode_5": "world.geode.5",
      "world_geode_6": "world.geode.6",
      "world_crystal_1": "world.crystal.1",
      "world_crystal_2": "world.crystal.2",
      "world_crystal_3": "world.crystal.3",
      "world_crystal_4": "world.crystal.4",
      "world_crystal_5": "world.crystal.5",
      "world_crystal_6": "world.crystal.6",
      "world_fossil_1": "world.fossil.1",
      "world_fossil_2": "world.fossil.2",
      "world_fossil_3": "world.fossil.3",
      "world_fossil_4": "world.fossil.4",
      "world_fossil_5": "world.fossil.5",
      "world_fossil_6": "world.fossil.6",
      "world_flower_1": "world.flower.1",
      "world_flower_2": "world.flower.2",
      "world_flower_3": "world.flower.3",
      "world_flower_4": "world.flower.4",
      "world_flower_5": "world.flower.5",
      "world_flower_6": "world.flower.6",
      "world_celestial_1": "world.celestial.1",
      "world_celestial_2": "world.celestial.2",
      "world_celestial_3": "world.celestial.3",
      "world_celestial_4": "world.celestial.4",
      "world_celestial_5": "world.celestial.5",
      "world_celestial_6": "world.celestial.6",
      "world_star_1": "world.star.1",
      "world_star_2": "world.star.2",
      "world_star_3": "world.star.3",
      "world_star_4": "world.star.4",
      "world_star_5": "world.star.5",
      "world_star_6": "world.star.6",
      "world_relic_1": "world.relic.1",
      "world_relic_2": "world.relic.2",
      "world_relic_3": "world.relic.3",
      "world_relic_4": "world.relic.4",
      "world_relic_5": "world.relic.5",
      "world_relic_6": "world.relic.6",
      "world_living_1": "world.living.1",
      "world_living_2": "world.living.2",
      "world_living_3": "world.living.3",
      "world_living_4": "world.living.4",
      "world_living_5": "world.living.5",
      "world_living_6": "world.living.6",
      "world_egg_1": "world.egg.1",
      "world_egg_2": "world.egg.2",
      "world_egg_3": "world.egg.3",
      "world_egg_4": "world.egg.4",
      "world_egg_5": "world.egg.5",
      "world_egg_6": "world.egg.6",
      "world_shell_1": "world.shell.1",
      "world_shell_2": "world.shell.2",
      "world_shell_3": "world.shell.3",
      "world_shell_4": "world.shell.4",
      "world_shell_5": "world.shell.5",
      "world_shell_6": "world.shell.6",
      "world_dimension_1": "world.dimension.1",
      "world_dimension_2": "world.dimension.2",
      "world_dimension_3": "world.dimension.3",
      "world_dimension_4": "world.dimension.4",
      "world_dimension_5": "world.dimension.5",
      "world_dimension_6": "world.dimension.6",
      "world_oddity_1": "world.oddity.1",
      "world_oddity_2": "world.oddity.2",
      "world_oddity_3": "world.oddity.3",
      "world_oddity_4": "world.oddity.4",
      "world_oddity_5": "world.oddity.5",
      "world_oddity_6": "world.oddity.6",
      "world_keepsake_1": "world.keepsake.1",
      "world_keepsake_2": "world.keepsake.2",
      "world_keepsake_3": "world.keepsake.3",
      "world_keepsake_4": "world.keepsake.4",
      "world_keepsake_5": "world.keepsake.5",
      "world_keepsake_6": "world.keepsake.6",
      "world_comet_1": "world.comet.1",
      "world_comet_2": "world.comet.2",
      "world_comet_3": "world.comet.3",
      "world_comet_4": "world.comet.4",
      "world_comet_5": "world.comet.5",
      "world_comet_6": "world.comet.6",
      "world_bell_1": "world.bell.1",
      "world_bell_2": "world.bell.2",
      "world_bell_3": "world.bell.3",
      "world_bell_4": "world.bell.4",
      "world_bell_5": "world.bell.5",
      "world_bell_6": "world.bell.6",
      "world_seed_1": "world.seed.1",
      "world_seed_2": "world.seed.2",
      "world_seed_3": "world.seed.3",
      "world_seed_4": "world.seed.4",
      "world_seed_5": "world.seed.5",
      "world_seed_6": "world.seed.6"
    }
  },
  "species": [
    {
      "id": "aquatic.fish.glimmerfin",
      "w": 40
    },
    {
      "id": "aquatic.fish.ribbontail",
      "w": 30
    },
    {
      "id": "aquatic.fish.moonpuff",
      "w": 13
    },
    {
      "id": "aquatic.fish.lanternfry",
      "w": 11
    },
    {
      "id": "aquatic.fish.starrykoi",
      "w": 6
    }
  ],
  "petals": {
    "5": "botanical.flower.starbloom",
    "6": "botanical.flower.moonbell",
    "7": "botanical.flower.sevenfold",
    "8": "botanical.flower.sunwheel"
  },
  "activities": {
    "fishing": {
      "label": "Fishing",
      "family": "hobby",
      "verb": "fishing"
    },
    "gardening": {
      "label": "Gardening",
      "family": "hobby",
      "verb": "gardening"
    },
    "building": {
      "label": "Building",
      "family": "hobby",
      "verb": "building"
    },
    "drawing": {
      "label": "Drawing with light",
      "family": "hobby",
      "verb": "drawing"
    },
    "butterflies": {
      "label": "Butterflies",
      "family": "play",
      "verb": "chasing butterflies"
    },
    "hide_and_seek": {
      "label": "Hide-and-seek",
      "family": "play",
      "verb": "playing hide-and-seek"
    },
    "expedition": {
      "label": "Pocket expeditions",
      "family": "expedition",
      "verb": "exploring pocket portals"
    },
    "nest": {
      "label": "Nesting",
      "family": "rest",
      "verb": "napping in a nest"
    }
  },
  "journal": {
    "first": {
      "encountered": [
        "Caught his first {name}!",
        "Met his very first {name}, and let it swim free."
      ],
      "found": [
        "Found his first {name}.",
        "Brought home {a}, the first of its kind."
      ],
      "made": [
        "Made his first {name}.",
        "{A}, the first he ever made."
      ],
      "flower": [
        "Grew {a} for the first time.",
        "Grew his first {name}."
      ],
      "flower.firstever": [
        "Grew his very first flower: {a}.",
        "Grew a beautiful flower, his first ever: {a}."
      ],
      "expedition": [
        "Returned from somewhere strange carrying {a}, the first of its kind.",
        "Brought {a} back through a portal, the first he has found."
      ],
      "expedition.firstever": [
        "Went through a portal for the first time and came back with {a}."
      ]
    },
    "discovery": {
      "fishing.fish": [
        "Caught {a}, then let it go.",
        "Went fishing and met {a}.",
        "Reeled in {a}. Back into the pond it went."
      ],
      "fishing.oddity": [
        "Went fishing and pulled up {a}.",
        "Fished up {a}. He looked very puzzled, then very proud."
      ],
      "gardening": [
        "Grew a beautiful flower: {a}.",
        "Planted a seed of light. It became {a}."
      ],
      "gardening.revived": [
        "Grew {a}. It drooped once, and he nudged it back up.",
        "Nursed a wilting sprout into {a}."
      ],
      "building": [
        "Built a tower of {stones} stones and stepped back to admire it.",
        "Stacked {stones} stones into a tower. It held."
      ],
      "drawing": [
        "Drew {a} in the air with light.",
        "Made {a} out of light, then tilted his head at it."
      ],
      "drawing.many": [
        "Drew {a} and more in the air with light.",
        "Filled the air with drawings: {a}, and others."
      ],
      "expedition": [
        "Returned from somewhere strange carrying {a}.",
        "Tumbled out of a pocket portal holding {a}.",
        "Came back from beyond the shimmer with {a}."
      ]
    },
    "uncommon": [
      "An uncommon one: {a}.",
      "Something you don't see every day: {a}."
    ],
    "failed": {
      "fishing.snap": [
        "Went fishing. The fish won.",
        "The line snapped. He sat in the pond light for a while."
      ],
      "fishing.bubble": [
        "Waited a long time for a bite. It was a bubble.",
        "Caught a bubble. It popped."
      ],
      "building": [
        "Built a magnificent tower. It lasted approximately three seconds.",
        "Built a tower of {stones} stones. Gravity disagreed."
      ],
      "expedition": [
        "Found a shimmering portal, peeked in, and decided not today.",
        "Thought about going through a portal. Thought better of it."
      ],
      "any": [
        "Tried something new. It didn't quite work out, and that's all right."
      ]
    },
    "completed": {
      "nest": [
        "Built a little nest and fell asleep.",
        "Wove a nest of light and slept for {minutes}."
      ],
      "nest.first": [
        "Built his first nest and fell fast asleep."
      ],
      "butterflies": [
        "Chased light butterflies. One landed on him; he sneezed.",
        "Played with butterflies of light, and waved them goodbye."
      ],
      "hide_and_seek": [
        "Played hide-and-seek with a shy wisp. Found it after {looks} looks.",
        "Played hide-and-seek. Got a big fright, then laughed about it."
      ],
      "first": [
        "Tried {verb} for the first time."
      ]
    },
    "rest": {
      "favourite": [
        "Found a favourite place to rest on {device}.",
        "Decided the {region} of {device} is a good spot for a nap."
      ]
    },
    "visit": {
      "first": [
        "Visited {device} for the first time.",
        "Arrived on {device} for the very first time."
      ],
      "summary": [
        "Spent {duration} on {device}.",
        "Spent {duration} exploring {device}."
      ]
    },
    "social": {
      "met": [
        "Met a new friend on {device}: {peer}.",
        "Met {peer} on {device}. They looked each other over for a long time."
      ],
      "catch": [
        "Played catch with {peer}.",
        "Tossed a little ball of light back and forth with {peer}."
      ],
      "catch.first": [
        "Played catch with a friend for the first time. {peer} caught it!"
      ],
      "chase": [
        "Played chase with {peer}, then hid. {peer} found him anyway.",
        "Chased {peer} around and got chased right back."
      ],
      "fishing": [
        "Went fishing together with {peer}.",
        "Sat by a pond of light with {peer} and fished side by side."
      ],
      "building": [
        "Built a tower with {peer}, one stone each.",
        "Built a tower of light together with {peer}."
      ],
      "building.failed": [
        "Built a tower with {peer}. Neither will admit who knocked it over."
      ],
      "drawing": [
        "Drew a picture of light together with {peer}.",
        "Made a drawing with {peer}, half in each of their colours."
      ],
      "rest": [
        "Fell asleep beside {peer}.",
        "Napped next to {peer}. It was very quiet."
      ],
      "rest.old": [
        "Fell asleep beside an old friend."
      ],
      "rest.watch": [
        "Kept watch while {peer} napped."
      ],
      "expedition": [
        "Found a little portal and explored it together with {peer}.",
        "Went through a portal with {peer} and came back with {a}."
      ],
      "expedition.alone": [
        "Went through a portal while {peer} waited outside, and came back with {a}."
      ],
      "expedition_waited": [
        "Waited by a portal while {peer} explored it."
      ],
      "visit": [
        "Spent {duration} with {peer} on {device}."
      ],
      "spar": [
        "Had a friendly little sparring match with {peer}.",
        "Sparred with {peer} just for fun. Nobody kept score."
      ],
      "spar.first": [
        "Had his first friendly sparring match, with {peer}."
      ],
      "battle.won": [
        "Won a battle against {peer} on {device}."
      ],
      "battle.lost": [
        "Lost a battle to {peer} on {device}, and shook it off."
      ],
      "battle.draw": [
        "Battled {peer} to a draw on {device}."
      ],
      "battle.none": [
        "Started a battle with {peer} that never got finished."
      ],
      "failed": [
        "Tried something new with {peer}. It didn't quite work out."
      ]
    }
  },
  "empty": {
    "newborn": "His story is just beginning. Whatever he discovers will be kept here.",
    "older": "Nothing written yet. When he explores a computer, the moments worth keeping will gather here.",
    "collection": "Nothing collected yet. Fish he meets, flowers he grows and things he brings home will appear here.",
    "keepsakes": "Firsts and special moments will be kept here, however long ago they happened."
  },
  "socialLabels": {
    "catch": "Playing catch",
    "chase": "Chase and hide",
    "fishing": "Fishing together",
    "building": "Building together",
    "drawing": "Drawing together",
    "expedition": "Portal trips together",
    "rest": "Resting together",
    "spar": "Friendly sparring",
    "battle": "Battles"
  }
}/*EYES-CATALOG-END*/;
  root.EYES_CATALOG = CATALOG;
  if (typeof module === 'object' && module.exports) module.exports = CATALOG;
})(typeof window !== 'undefined' ? window : globalThis);
