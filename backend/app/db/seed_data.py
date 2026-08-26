TAG_CATEGORY_FORMATION = "formation"
TAG_CATEGORY_STYLE = "style"

# (slug, category, {locale: display name})
TAGS: list[tuple[str, str, dict[str, str]]] = [
    ("overhang", TAG_CATEGORY_FORMATION, {"en": "Overhang", "pl": "Przewieszenie"}),
    ("roof", TAG_CATEGORY_FORMATION, {"en": "Roof", "pl": "Dach"}),
    ("vertical", TAG_CATEGORY_FORMATION, {"en": "Vertical", "pl": "Pion"}),
    ("slab", TAG_CATEGORY_FORMATION, {"en": "Slab", "pl": "Połóg"}),
    ("dihedral", TAG_CATEGORY_FORMATION, {"en": "Dihedral", "pl": "Zacięcie"}),
    ("crack", TAG_CATEGORY_FORMATION, {"en": "Crack", "pl": "Rysa"}),
    ("chimney", TAG_CATEGORY_FORMATION, {"en": "Chimney", "pl": "Komin"}),

    ("crimpy", TAG_CATEGORY_STYLE, {"en": "Crimpy", "pl": "Krawądki"}),
    ("slopery", TAG_CATEGORY_STYLE, {"en": "Slopery", "pl": "Oblaki"}),
    ("pinchy", TAG_CATEGORY_STYLE, {"en": "Pinchy", "pl": "Ściski"}),
    ("pockety", TAG_CATEGORY_STYLE, {"en": "Pockety", "pl": "Dziurki"}),
    ("juggy", TAG_CATEGORY_STYLE, {"en": "Juggy", "pl": "Klamy"}),
    ("powerful", TAG_CATEGORY_STYLE, {"en": "Powerful", "pl": "Siłowy"}),
    ("technical", TAG_CATEGORY_STYLE, {"en": "Technical", "pl": "Techniczny"}),
    ("dynamic", TAG_CATEGORY_STYLE, {"en": "Dynamic", "pl": "Dynamiczny"}),
    ("static", TAG_CATEGORY_STYLE, {"en": "Static", "pl": "Statyczny"}),
    ("endurance", TAG_CATEGORY_STYLE, {"en": "Endurance", "pl": "Wytrzymałościowy"}),
    ("balance", TAG_CATEGORY_STYLE, {"en": "Balance", "pl": "Balans"}),
    ("shouldery", TAG_CATEGORY_STYLE, {"en": "Shouldery", "pl": "Na bark"}),
    ("heel-hook", TAG_CATEGORY_STYLE, {"en": "Heel hook", "pl": "Haczenie pięty"}),
    ("toe-hook", TAG_CATEGORY_STYLE, {"en": "Toe hook", "pl": "Haczenie palców"}),
    ("kneebar", TAG_CATEGORY_STYLE, {"en": "Kneebar", "pl": "Klinowanie kolana"}),
]
