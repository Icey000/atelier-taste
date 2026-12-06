"""Title-first multilingual evidence and visual fallback for v2 labels."""
import re
import unicodedata

import numpy as np

# Order more specific matches before generic garment, color and fabric names.
TERMS = {
    "category": {
        "overshirt": ("短外套", "Overshirt", r"over[ -]?shirts?|surchemises?|shirt[ -]?jacket|shackets?"),
        "knit_polo": ("针织翻领衫", "Knit polo", r"(?:knit\w*|merino|wool|tricot|maille)\s+(?:\w+\s+)?polos?|polos?\s+(?:en\s+)?(?:knit\w*|tricot|maille|merino)"),
        "jumpsuit": ("连体服", "Jumpsuit / bodysuit", r"jump[ -]?suits?|play[ -]?suits?|body[ -]?suits?|bodys?|bodies|combinaisons?|salopettes?|overalls"),
        "tee": ("T 恤", "T-shirt", r"t[ -]?shirts?|tees?|henleys?|jersey t(?:ee)?"),
        "sweatshirt": ("卫衣", "Sweatshirt", r"sweat[ -]?shirts?|hoodies?|sweats?(?!pants)|sweat a capuche"),
        "cardigan": ("开衫", "Cardigan", r"cardigans?|gilets? (?:en )?maille"),
        "blazer": ("西装外套", "Blazer", r"blazers?|veste[s]? de costume|suit jackets?"),
        "coat": ("大衣", "Coat", r"coats?|manteaux?|manteau[x]?|parkas?|trench(?:coat)?s?"),
        "jacket": ("夹克", "Jacket", r"jackets?|vestes?|bombers?|blousons?|doudounes?|anoraks?"),
        "blouse": ("女式衬衫", "Blouse", r"blouses?|chemisier[s]?"),
        "shirt": ("衬衫", "Shirt", r"shirts?|chemises?|polos?"),
        "dress": ("连衣裙", "Dress", r"dresses|dress(?!\s+shirts?)|robes?(?!rt)"),
        "skirt": ("半身裙", "Skirt", r"skirts?|jupes?"),
        "shorts": ("短裤", "Shorts", r"shorts|bermudas?"),
        "jeans": ("牛仔裤", "Jeans", r"jeans?|denim (?:pants|trousers)"),
        "trousers": ("长裤", "Trousers", r"trousers?|pants?|chinos?|pantalons?|joggers?|leggings?|pantalone|bukser"),
        "suit": ("西装套装", "Suit", r"suits?|costumes?"),
        "sweater": ("毛衣", "Sweater", r"sweaters?|jumpers?|pulls?|pullovers?|knitwear|sweaters|maille"),
        "top": ("上衣", "Top", r"tops?|tanks?|debardeurs?|camisoles?|hauts?|long[ -]?sleeves?|thermals?(?=\s*(?:$|[|–]))"),
        "outfit": ("整套穿搭", "Outfit", r"outfit inspiration|editorial look"),
    },
    "color": {
        "multi": ("多色", "Multicolor", r"multi[ -]?(?:colou?red?|colore|coloris)|multicolore", "#997d8b"),
        "burgundy": ("酒红", "Burgundy", r"burgund(?:y|ies)|bordeaux|oxblood|wine[ -]?red|grenat", "#642b3b"),
        "navy": ("海军蓝", "Navy", r"navy|marine|midnight blue|bleu nuit", "#28324c"),
        "olive": ("橄榄绿", "Olive", r"olive|khaki green|kaki|army green|vert armee", "#6b6b3a"),
        "cream": ("奶油白", "Cream", r"off[ -]?white|ivory|ivoire|ecru[e]?[s]?|creams?|creme|natural white", "#eee1cb"),
        "black": ("黑色", "Black", r"black|noir[e]?[s]?|schwarz", "#202022"),
        "white": ("白色", "White", r"white|blanc(?:he)?[s]?|weiss", "#f7f5ef"),
        "beige": ("米色", "Beige", r"beige|sable|sand(?:y)?|stone|oatmeal|tan|taupe", "#b8a489"),
        "grey": ("灰色", "Grey", r"gr[ae]y|charcoal|anthracite|gris[e]?[s]?|grau", "#808184"),
        "blue": ("蓝色", "Blue", r"blue|bleu[e]?[s]?|indigo|bleached denim|blau", "#597a9e"),
        "brown": ("棕色", "Brown", r"brown|brun[e]?[s]?|marron|chocolate|chocolat|camel|espresso|braun", "#785549"),
        "green": ("绿色", "Green", r"green|vert[e]?[s]?|sage|emerald|grun", "#4d6745"),
        "red": ("红色", "Red", r"red|rouge[s]?|scarlet|cherry|rot", "#a6383c"),
        "pink": ("粉色", "Pink", r"pink|rose[s]?|blush|rosa", "#c78e9c"),
        "yellow": ("黄色", "Yellow", r"yellow|jaune[s]?|mustard|moutarde|gelb", "#d0a840"),
    },
    "collar": {
        "shawl": ("青果领", "Shawl collar", r"shawl collar|col chale"),
        "turtle": ("高领", "Turtleneck", r"turtle[ -]?neck|roll[ -]?neck|col roule"),
        "mock": ("半高领", "Mock neck", r"mock[ -]?neck|col montant"),
        "zip": ("拉链领", "Zip collar", r"(?:quarter|half|1/4|1/2)[ -]?zip|zip neck|col zippe"),
        "hood": ("连帽", "Hood", r"hood(?:ie)?|capuche"),
        "polo": ("翻领", "Polo collar", r"polo(?: collar)?|col polo"),
        "v": ("V 领", "V neck", r"v[ -]?neck|col v"),
        "crew": ("圆领", "Crew neck", r"crew[ -]?neck|round neck|col rond"),
        "point": ("尖领", "Point collar", r"point collar|button[ -]?down|col pointe"),
        "none": ("无领", "Collarless", r"collarless|sans col"),
    },
    "fabric": {
        "blend": ("混纺", "Blended fabric", r"blends?|melange|mixe"),
        "cashmere": ("羊绒", "Cashmere", r"cashmere|cachemire"),
        "wool": ("羊毛", "Wool", r"wool|laine|merino[s]?|mohair"),
        "cotton": ("棉", "Cotton", r"cotton|coton"),
        "linen": ("亚麻", "Linen", r"linen|lin"),
        "denim": ("牛仔布", "Denim", r"denim|jeans"),
        "leather": ("皮革", "Leather", r"leather|cuir|suede|daim"),
        "synthetic": ("化纤", "Synthetic fabric", r"polyester|nylon|acrylic|polyamide|polyurethane"),
    },
    "fit": {
        "oversized": ("超宽松", "Oversized fit", r"oversize[d]?|boxy"),
        "relaxed": ("宽松", "Relaxed fit", r"relaxed(?: fit)?|loose fit|coupe ample"),
        "slim": ("修身", "Slim fit", r"slim(?: fit)?|fitted|coupe ajustee"),
        "regular": ("常规", "Regular fit", r"regular(?: fit)?|classic fit|coupe droite"),
    },
    "pattern": {
        "stripe": ("条纹", "Striped", r"striped|stripes|raye[e]?[s]?|mariniere"),
        "check": ("格纹", "Checked", r"checks?|checked|plaid|tartan|gingham|carreaux"),
        "texture": ("纹理", "Textured", r"textured|ribbed|cable knit|herringbone|gaufre"),
        "print": ("印花", "Printed", r"prints?|printed|imprime[e]?[s]?|floral"),
        "solid": ("纯色", "Solid color", r"solid(?: colou?r)?|plain|uni[e]?[s]?"),
    },
}
NON_APPAREL = {
    "footwear": r"footwear|shoes?|sneakers?|sandals?|ballet flats?|espadrilles?|"
                r"boots?(?![ -]cut)|moccasins?|mocassins?|loafers?|clogs?|chaussures?|"
                r"baskets?|bottines?|sabots?",
    "bag": r"bags?|handbags?|totes?|pouch(?:es)?|sacs?|cabas|pochons?|pochettes?|"
           r"backpacks?|luggage|wallets?|card[ -]?holders?|porte[ -]?(?:cartes?|monnaie)|maroquinerie",
    "accessory": r"ties?|cravates?|noeuds? papillon|pocket[ -]squares?|boutons? de manchette|"
                 r"rings?|bagues?|bijoux|jewellery|jewelry|earrings?|necklaces?|bracelets?|"
                 r"belts?|ceintures?|hats?|caps?(?![ -]sleeve)|casquettes?|beanies?|bonnets?|"
                 r"scarves|scarfs?|echarpes?|foulards?|sunglasses|eyewear|lunettes|gloves?|mitaines?|gants?|"
                 r"hair[ -](?:clips?|claws?)|scrunchies?|accessor(?:y|ies)|accessoires",
    "home": r"bedding|(?:flat |fitted |bed )?sheets?|duvets?|pillow[ -]?(?:cases?|covers?)|"
             r"towels?|napkins?|table[ -]?cloths?|blankets?|bedspreads?|housses? de couette|"
             r"draps?|serviettes?|nappes?|le plaid|plaids|plaid throws?|candles?|bougies?|ornaments?|stackable cup",
    "gift_or_beauty": r"gifts?|gifting|cadeaux?|cartes?[ -]cadeaux?|fragrances?|perfumes?|parfums?|"
                      r"lipsticks?|(?:le )?rouge a levres|le rouge|levres|body[ -](?:lotion|wash|oil)",
    "out_of_scope": r"socks?|chaussettes?|boxers?|underpants|underwear|bras?|bralettes?|panties|"
                    r"thongs?|(?:swim|bathing)[ -]?suits?|swimwear|bikinis?|kids|junior|baby",
}
REJECTION_PATTERNS = {
    group: re.compile(r"\b(?:" + pattern + r")\b") for group, pattern in NON_APPAREL.items()
}
# Terms used as garment construction or patterns should not match an accessory or home product.
GARMENT_DETAILS = re.compile(
    r"\b(?:tie[ -](?:dye|dyed|neck|front|back|waist|strap)|(?:front|back|side|waist|neck|self)[ -]tie|"
    r"halter[ -]tie|bow[ -]tie(?= (?:linen |cotton |silk )?(?:blouse|shirt|top|dress))|"
    r"avec (?:une )?(?:echarpe|ceinture)|with (?:a )?(?:scarf|belt)|"
    r"(?:ring|belt)[ -](?:detail|trim)|drap de laine|blanket[ -](?:brushed|lined)|"
    r"glove jacquard|boxer(?= pocket t[ -]?shirt))\b"
)
FOOTWEAR_BRANDS = re.compile(r"\b(?:asics|norda)\b")
PATTERNS = {
    field: {key: re.compile(r"\b(?:" + entry[2] + r")\b") for key, entry in values.items()}
    for field, values in TERMS.items()
}
PROMPTS = {
    field: {key: (f"a product photo of {entry[1].lower()} clothing.",
                  f"a fashion studio photograph with {entry[1].lower()}.") for key, entry in values.items()}
    for field, values in TERMS.items()
}
PROMPTS["line"] = {
    "men": ("a men's clothing product for menswear.", "men's fashion and menswear."),
    "women": ("a women's clothing product for womenswear.", "women's fashion and womenswear."),
}
PROMPTS["apparel"] = {
    "apparel": ("a retail product photo of a garment such as a shirt, trousers, dress or coat.",
                "the clothing garment for sale, worn on the torso or legs."),
    "footwear": ("a retail product photo of shoes, trainers or boots.",
                 "the footwear for sale, worn on the feet."),
    "bag": ("a retail product photo of a handbag, tote bag, wallet or pouch.",
            "the bag or purse for sale, an item used to carry belongings."),
    "accessory": ("a retail product photo of jewelry, a necktie, glasses or other fashion accessories.",
                  "the small fashion accessory for sale, such as a belt, hat, ring or scarf."),
    "home": ("a retail product photo of home textiles, bedding, towels or table linens.",
             "the household furnishing or decorative item for sale."),
}
CONFIDENCE = {"category": 0.39, "color": 0.36, "collar": 0.46, "fabric": 0.50, "fit": 0.55, "pattern": 0.45}


def labels():
    result = {}
    for field, terms in TERMS.items():
        result[field] = {"unknown": {"zh": "未知", "en": "Unknown"}}
        for key, entry in terms.items():
            label = {"zh": entry[0], "en": entry[1]}
            if field == "color":
                label["hex"] = entry[3]
            result[field][key] = label
    result["color"]["unknown"]["hex"] = "#a89f91"
    return result


def normalized(text):
    return "".join(
        char for char in unicodedata.normalize("NFKD", text.casefold())
        if not unicodedata.combining(char)
    )


def text_label(field, text):
    text = normalized(text)
    return next((key for key, pattern in PATTERNS[field].items() if pattern.search(text)), None)


def text_rejection(row):
    for field in ("title", "_type"):
        text = normalized(row.get(field, ""))
        category = text_label("category", text)
        if category and category != "outfit":
            text = GARMENT_DETAILS.sub(" ", text)
        elif field == "title" and (match := FOOTWEAR_BRANDS.search(text)):
            return f"title/footwear: {match[0]}"
        for group, pattern in REJECTION_PATTERNS.items():
            if match := pattern.search(text):
                return f"{'title' if field == 'title' else 'product type'}/{group}: {match[0]}"
        if category:
            return "editorial outfit" if category == "outfit" else None
    return None


def is_wearable(row):
    category = row["attrs"]["category"]
    return category in TERMS["category"] and category != "outfit" and not text_rejection(row)


def visual_label(field, vector, prototypes, scale):
    if field not in prototypes:
        return "unknown", 0.0
    logits = prototypes[field] @ vector * scale
    exp = np.exp(logits - logits.max())
    probabilities = exp / exp.sum()
    best = int(probabilities.argmax())
    confidence = float(probabilities[best])
    return list(PROMPTS[field])[best], confidence


def classify(row, vector, prototypes, scale):
    attrs, conf = {}, {}
    for field in TERMS:
        key = text_label(field, row["title"])
        confidence = 0.98 if key else 0.0
        metadata = row.get({"category": "_type", "color": "_color"}.get(field, ""), "")
        if not key and metadata:
            key = text_label(field, metadata)
            confidence = 0.92 if key else 0.0
        if not key:
            key, confidence = visual_label(field, vector, prototypes, scale)
            if confidence < CONFIDENCE[field]:
                key = "unknown"
        attrs[field] = key
        if key != "unknown":
            conf[field] = round(confidence, 4)
    line = row["line"]
    if line == "unisex":
        evidence = normalized(row["title"] + " " + row.get("_type", ""))
        if re.search(r"\b(?:womenswear|women(?:'s)?|femmes?)\b", evidence):
            line = "women"
        elif re.search(r"\b(?:menswear|men(?:'s)?|hommes?)\b", evidence):
            line = "men"
        else:
            line, confidence = visual_label("line", vector, prototypes, scale)
            if confidence < 0.60:
                line = "unknown"
    return line, attrs, conf


def classify_apparel(row, vector, prototypes, scale):
    if reason := text_rejection(row):
        return None, reason
    if not text_label("category", row["title"]):
        group, confidence = visual_label("apparel", vector, prototypes, scale)
        if group not in {"apparel", "unknown"} and confidence >= 0.60:
            return None, f"image/{group}: {confidence:.3f}"
    line, attrs, conf = classify(row, vector, prototypes, scale)
    if attrs["category"] in {"unknown", "outfit"}:
        return None, "no confirmed garment category"
    if line == "unknown":
        return None, "no confirmed product line"
    return (line, attrs, conf), None
