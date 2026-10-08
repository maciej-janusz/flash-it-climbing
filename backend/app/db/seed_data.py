TAG_CATEGORY_FORMATION = "formation"
TAG_CATEGORY_STYLE = "style"
TAG_CATEGORY_GRIP = "grip"

# (slug, category, {locale: display name})
TAGS: list[tuple[str, str, dict[str, str]]] = [
    ("overhang", TAG_CATEGORY_FORMATION, {"en": "Overhang", "pl": "Przewieszenie"}),
    ("roof", TAG_CATEGORY_FORMATION, {"en": "Roof", "pl": "Dach"}),
    ("vertical", TAG_CATEGORY_FORMATION, {"en": "Vertical", "pl": "Pion"}),
    ("slab", TAG_CATEGORY_FORMATION, {"en": "Slab", "pl": "Połóg"}),
    ("dihedral", TAG_CATEGORY_FORMATION, {"en": "Dihedral", "pl": "Zacięcie"}),
    ("crack", TAG_CATEGORY_FORMATION, {"en": "Crack", "pl": "Rysa"}),
    ("chimney", TAG_CATEGORY_FORMATION, {"en": "Chimney", "pl": "Komin"}),
    ("tufa", TAG_CATEGORY_FORMATION, {"en": "Tufa", "pl": "Tufa"}),

    ("crimp", TAG_CATEGORY_STYLE, {"en": "Crimp", "pl": "Krawądka"}),
    ("sloper", TAG_CATEGORY_STYLE, {"en": "Sloper", "pl": "Oblak"}),
    ("pinch", TAG_CATEGORY_STYLE, {"en": "Pinch", "pl": "Ścisk"}),
    ("pocket", TAG_CATEGORY_STYLE, {"en": "Pocket", "pl": "Dziurka"}),
    ("jug", TAG_CATEGORY_STYLE, {"en": "Jug", "pl": "Klama"}),
    ("powerful", TAG_CATEGORY_STYLE, {"en": "Powerful", "pl": "Siłowy"}),
    ("technical", TAG_CATEGORY_STYLE, {"en": "Technical", "pl": "Techniczny"}),
    ("dynamic", TAG_CATEGORY_STYLE, {"en": "Dynamic", "pl": "Dynamiczny"}),
    ("static", TAG_CATEGORY_STYLE, {"en": "Static", "pl": "Statyczny"}),
    ("endurance", TAG_CATEGORY_STYLE, {"en": "Endurance", "pl": "Wytrzymałościowy"}),
    ("balance", TAG_CATEGORY_STYLE, {"en": "Balance", "pl": "Balans"}),
    ("shoulder", TAG_CATEGORY_STYLE, {"en": "Shoulder", "pl": "W plecki"}),
    ("heel-hook", TAG_CATEGORY_STYLE, {"en": "Heel hook", "pl": "Haczenie pięty"}),
    ("drop-knee", TAG_CATEGORY_STYLE, {"en": "Drop knee", "pl": "Drop knee"}),
    ("toe-hook", TAG_CATEGORY_STYLE, {"en": "Toe hook", "pl": "Haczenie palców"}),
    ("kneebar", TAG_CATEGORY_STYLE, {"en": "Kneebar", "pl": "Kolanko"}),
    ("compression", TAG_CATEGORY_STYLE, {"en": "Compression", "pl": "Kompresja"}),
    ("highball", TAG_CATEGORY_STYLE, {"en": "Highball", "pl": "Highball"}),
    ("traverse", TAG_CATEGORY_STYLE, {"en": "Traverse", "pl": "Trawers"}),
    ("morpho", TAG_CATEGORY_STYLE, {"en": "Morpho", "pl": "Morpho"}),
    ("coordination", TAG_CATEGORY_STYLE, {"en": "Coordination", "pl": "Koordynacja"}),

    ("overgrip", TAG_CATEGORY_GRIP, {"en": "Overgrip", "pl": "Nachwyt"}),
    ("undercling", TAG_CATEGORY_GRIP, {"en": "Undercling", "pl": "Podchwyt"}),
    ("sidepull", TAG_CATEGORY_GRIP, {"en": "Sidepull", "pl": "Odciąg"}),
    ("gaston", TAG_CATEGORY_GRIP, {"en": "Gaston", "pl": "Gaston"}),
    ("open-hand", TAG_CATEGORY_GRIP, {"en": "Open hand", "pl": "Chwyt otwarty"}),
    ("crimp-grip", TAG_CATEGORY_GRIP, {"en": "Crimp grip", "pl": "Chwyt zamknięty"}),
]
