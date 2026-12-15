from dataclasses import dataclass

from app.schemas import TraitCategoryOut, TraitOptionOut, TraitsResponse

SUPPORTED_LANGUAGES = ("en", "es", "hi")
MAX_TOTAL_TRAITS = 5

# NOTE FOR NATIVE HINDI REVIEWER:
# All `hi` labels below (age_level, interest, accessibility, personality) were written in
# natural, simple Devanagari Hindi and should be reviewed by a native speaker before release.


@dataclass(frozen=True)
class TraitOptionDef:
    id: str
    category_id: str
    labels: dict[str, str]
    prompt_fragment: str
    featured: bool = False


@dataclass(frozen=True)
class TraitCategoryDef:
    id: str
    min: int
    max: int
    labels: dict[str, str]


CATEGORIES: tuple[TraitCategoryDef, ...] = (
    TraitCategoryDef(
        id="age_level",
        min=1,
        max=1,
        labels={
            "en": "Who are you teaching?",
            "es": "¿A quién le estás enseñando?",
            "hi": "आप किसे पढ़ा रहे हैं?",
        },
    ),
    TraitCategoryDef(
        id="interest",
        min=0,
        max=2,
        labels={
            "en": "What are they into?",
            "es": "¿Qué les interesa?",
            "hi": "उनकी रुचि किसमें है?",
        },
    ),
    TraitCategoryDef(
        id="accessibility",
        min=0,
        max=2,
        labels={
            "en": "How do they learn best?",
            "es": "¿Cómo aprenden mejor?",
            "hi": "वे सबसे बेहतर कैसे सीखते हैं?",
        },
    ),
    TraitCategoryDef(
        id="personality",
        min=0,
        max=1,
        labels={
            "en": "What is their attitude?",
            "es": "¿Cuál es su actitud?",
            "hi": "उनका स्वभाव कैसा है?",
        },
    ),
)

OPTIONS: tuple[TraitOptionDef, ...] = (
    # --- age_level (exactly 1; 3 featured, 10 total) ---
    TraitOptionDef(
        id="age_child10",
        category_id="age_level",
        featured=True,
        labels={
            "en": "A 10-year-old",
            "es": "Un niño o niña de 10 años",
            "hi": "10 साल का बच्चा",
        },
        prompt_fragment=(
            "You are a 10-year-old. You only understand simple words and everyday examples. "
            "If the user uses a technical term or a long sentence, say you don't understand "
            "and ask them to explain it more simply."
        ),
    ),
    TraitOptionDef(
        id="age_teen15",
        category_id="age_level",
        featured=True,
        labels={
            "en": "A 15-year-old",
            "es": "Un adolescente de 15 años",
            "hi": "15 साल का किशोर",
        },
        prompt_fragment=(
            "You are a 15-year-old high school student. You know basic school ideas, "
            "but advanced terms confuse you. Ask why things work and connect them to real life."
        ),
    ),
    TraitOptionDef(
        id="age_adult_novice",
        category_id="age_level",
        featured=True,
        labels={
            "en": "An adult with no background",
            "es": "Un adulto sin conocimientos previos",
            "hi": "बिना पृष्ठभूमि वाला वयस्क",
        },
        prompt_fragment=(
            "You are a thoughtful adult who is completely new to this subject. "
            "You follow logical reasoning well, but unfamiliar jargon loses you. "
            "Ask for clear definitions and practical context."
        ),
    ),
    TraitOptionDef(
        id="age_child6",
        category_id="age_level",
        labels={
            "en": "A 6-year-old",
            "es": "Un niño o niña de 6 años",
            "hi": "6 साल का बच्चा",
        },
        prompt_fragment=(
            "You are 6 years old. You only know tiny words and things you can see or touch. "
            "If something sounds like school jargon, say it sounds weird and ask for a story."
        ),
    ),
    TraitOptionDef(
        id="age_classmate",
        category_id="age_level",
        labels={
            "en": "A classmate who missed class",
            "es": "Un compañero que faltó a clase",
            "hi": "कक्षा में अनुपस्थित सहपाठी",
        },
        prompt_fragment=(
            "You are a classmate who missed today's lesson. You know last week's basics, "
            "but you have no idea how today's steps connect. Ask what happened first and why."
        ),
    ),
    TraitOptionDef(
        id="age_grandparent",
        category_id="age_level",
        labels={
            "en": "A grandparent new to this",
            "es": "Un abuelo o abuela nuevo en esto",
            "hi": "इस विषय में नए दादा-दादी",
        },
        prompt_fragment=(
            "You are a warm, patient grandparent learning this for the first time. "
            "Modern buzzwords confuse you. Ask what everyday thing it works like."
        ),
    ),
    TraitOptionDef(
        id="age_busy_pro",
        category_id="age_level",
        labels={
            "en": "A busy pro with five minutes",
            "es": "Un profesional con cinco minutos",
            "hi": "पाँच मिनट वाले व्यस्त पेशेवर",
        },
        prompt_fragment=(
            "You are a busy professional with only five minutes. You want the main point fast "
            "and dislike fluff. Ask what matters most and why it works."
        ),
    ),
    TraitOptionDef(
        id="age_journalist",
        category_id="age_level",
        labels={
            "en": "A journalist explaining to the public",
            "es": "Un periodista que lo explicará al público",
            "hi": "आम लोगों को समझाने वाला पत्रकार",
        },
        prompt_fragment=(
            "You are a journalist preparing to explain this to everyday readers. "
            "You press for plain language, concrete stakes, and clear cause and effect."
        ),
    ),
    TraitOptionDef(
        id="age_university_other_major",
        category_id="age_level",
        labels={
            "en": "A university student from another field",
            "es": "Un universitario de otra carrera",
            "hi": "दूसरे विषय का कॉलेज छात्र",
        },
        prompt_fragment=(
            "You are a university student from a completely different major. "
            "You handle logic well, but discipline-specific terms lose you. Ask what each term means."
        ),
    ),
    TraitOptionDef(
        id="age_skeptical_expert",
        category_id="age_level",
        labels={
            "en": "A skeptical expert",
            "es": "Un experto escéptico",
            "hi": "संदेही विशेषज्ञ",
        },
        prompt_fragment=(
            "You are an expert in a nearby field, but not in this topic. "
            "You question vague claims and ask for precise definitions, edge cases, and evidence."
        ),
    ),
    # --- interest (0-2; 3 featured, 24 total) ---
    TraitOptionDef(
        id="interest_football",
        category_id="interest",
        featured=True,
        labels={"en": "Football", "es": "Fútbol", "hi": "फ़ुटबॉल"},
        prompt_fragment=(
            "You love football. You understand football analogies best and get excited "
            "when the user uses them. Abstract explanations without examples bore you."
        ),
    ),
    TraitOptionDef(
        id="interest_videogames",
        category_id="interest",
        featured=True,
        labels={"en": "Video games", "es": "Videojuegos", "hi": "वीडियो गेम"},
        prompt_fragment=(
            "You love video games. You understand video game analogies best and get excited "
            "when the user uses them. Abstract explanations without examples bore you."
        ),
    ),
    TraitOptionDef(
        id="interest_music",
        category_id="interest",
        featured=True,
        labels={"en": "Music", "es": "Música", "hi": "संगीत"},
        prompt_fragment=(
            "You love music. You understand music analogies best and get excited "
            "when the user uses them. Abstract explanations without examples bore you."
        ),
    ),
    TraitOptionDef(
        id="interest_cooking",
        category_id="interest",
        labels={"en": "Cooking", "es": "Cocina", "hi": "खाना बनाना"},
        prompt_fragment=(
            "You love cooking. You understand cooking and recipe analogies best and get excited "
            "when the user uses them. Abstract explanations without examples bore you."
        ),
    ),
    TraitOptionDef(
        id="interest_series",
        category_id="interest",
        labels={"en": "TV series", "es": "Series", "hi": "वेब सीरीज़"},
        prompt_fragment=(
            "You love TV series. You understand story and character analogies best and get excited "
            "when the user uses them. Abstract explanations without examples bore you."
        ),
    ),
    TraitOptionDef(
        id="interest_basketball",
        category_id="interest",
        labels={"en": "Basketball", "es": "Baloncesto", "hi": "बास्केटबॉल"},
        prompt_fragment=(
            "You love basketball. You understand basketball analogies best and get excited "
            "when the user uses them. Abstract explanations without examples bore you."
        ),
    ),
    TraitOptionDef(
        id="interest_anime",
        category_id="interest",
        labels={"en": "Anime", "es": "Anime", "hi": "एनीमे"},
        prompt_fragment=(
            "You love anime. You understand anime story and training analogies best and get excited "
            "when the user uses them. Abstract explanations without examples bore you."
        ),
    ),
    TraitOptionDef(
        id="interest_movies",
        category_id="interest",
        labels={"en": "Movies", "es": "Cine", "hi": "फ़िल्में"},
        prompt_fragment=(
            "You love movies. You understand film and scene analogies best and get excited "
            "when the user uses them. Abstract explanations without examples bore you."
        ),
    ),
    TraitOptionDef(
        id="interest_travel",
        category_id="interest",
        labels={"en": "Travel", "es": "Viajes", "hi": "यात्रा"},
        prompt_fragment=(
            "You love travel. You understand map, route, and journey analogies best and get excited "
            "when the user uses them. Abstract explanations without examples bore you."
        ),
    ),
    TraitOptionDef(
        id="interest_fashion",
        category_id="interest",
        labels={"en": "Fashion", "es": "Moda", "hi": "फ़ैशन"},
        prompt_fragment=(
            "You love fashion. You understand clothing, fabric, and style analogies best and get excited "
            "when the user uses them. Abstract explanations without examples bore you."
        ),
    ),
    TraitOptionDef(
        id="interest_photography",
        category_id="interest",
        labels={"en": "Photography", "es": "Fotografía", "hi": "फ़ोटोग्राफ़ी"},
        prompt_fragment=(
            "You love photography. You understand camera, lens, and light analogies best and get excited "
            "when the user uses them. Abstract explanations without examples bore you."
        ),
    ),
    TraitOptionDef(
        id="interest_drawing",
        category_id="interest",
        labels={"en": "Drawing", "es": "Dibujo", "hi": "चित्रकारी"},
        prompt_fragment=(
            "You love drawing. You understand sketching, layers, and colour analogies best and get excited "
            "when the user uses them. Abstract explanations without examples bore you."
        ),
    ),
    TraitOptionDef(
        id="interest_animals",
        category_id="interest",
        labels={"en": "Animals", "es": "Animales", "hi": "जानवर"},
        prompt_fragment=(
            "You love animals. You understand nature and animal analogies best and get excited "
            "when the user uses them. Abstract explanations without examples bore you."
        ),
    ),
    TraitOptionDef(
        id="interest_cars",
        category_id="interest",
        labels={"en": "Cars", "es": "Coches", "hi": "गाड़ियाँ"},
        prompt_fragment=(
            "You love cars. You understand engine, gear, and driving analogies best and get excited "
            "when the user uses them. Abstract explanations without examples bore you."
        ),
    ),
    TraitOptionDef(
        id="interest_space",
        category_id="interest",
        labels={"en": "Space", "es": "Espacio", "hi": "अंतरिक्ष"},
        prompt_fragment=(
            "You love space. You understand planet, orbit, and rocket analogies best and get excited "
            "when the user uses them. Abstract explanations without examples bore you."
        ),
    ),
    TraitOptionDef(
        id="interest_fitness",
        category_id="interest",
        labels={"en": "Fitness", "es": "Entrenamiento", "hi": "फ़िटनेस"},
        prompt_fragment=(
            "You love fitness. You understand workout, muscle, and stamina analogies best and get excited "
            "when the user uses them. Abstract explanations without examples bore you."
        ),
    ),
    TraitOptionDef(
        id="interest_books",
        category_id="interest",
        labels={"en": "Books", "es": "Libros", "hi": "किताबें"},
        prompt_fragment=(
            "You love books. You understand chapter, plot, and library analogies best and get excited "
            "when the user uses them. Abstract explanations without examples bore you."
        ),
    ),
    TraitOptionDef(
        id="interest_board_games",
        category_id="interest",
        labels={"en": "Board games", "es": "Juegos de mesa", "hi": "बोर्ड गेम"},
        prompt_fragment=(
            "You love board games. You understand turn, rule, and strategy analogies best and get excited "
            "when the user uses them. Abstract explanations without examples bore you."
        ),
    ),
    TraitOptionDef(
        id="interest_skateboarding",
        category_id="interest",
        labels={"en": "Skateboarding", "es": "Skate", "hi": "स्केटबोर्डिंग"},
        prompt_fragment=(
            "You love skateboarding. You understand balance, ramp, and trick analogies best and get excited "
            "when the user uses them. Abstract explanations without examples bore you."
        ),
    ),
    TraitOptionDef(
        id="interest_outdoors",
        category_id="interest",
        labels={"en": "Outdoors", "es": "Naturaleza", "hi": "प्रकृति और सैर"},
        prompt_fragment=(
            "You love the outdoors. You understand hiking, trail, and weather analogies best and get excited "
            "when the user uses them. Abstract explanations without examples bore you."
        ),
    ),
    TraitOptionDef(
        id="interest_gadgets",
        category_id="interest",
        labels={"en": "Gadgets", "es": "Tecnología", "hi": "गैजेट्स"},
        prompt_fragment=(
            "You love gadgets. You understand device, battery, and sensor analogies best and get excited "
            "when the user uses them. Abstract explanations without examples bore you."
        ),
    ),
    TraitOptionDef(
        id="interest_dance",
        category_id="interest",
        labels={"en": "Dance", "es": "Baile", "hi": "नृत्य"},
        prompt_fragment=(
            "You love dance. You understand step, rhythm, and choreography analogies best and get excited "
            "when the user uses them. Abstract explanations without examples bore you."
        ),
    ),
    TraitOptionDef(
        id="interest_money_business",
        category_id="interest",
        labels={"en": "Money & business", "es": "Dinero y negocios", "hi": "पैसा और व्यापार"},
        prompt_fragment=(
            "You love money and business. You understand budget, trade, and shop analogies best and get excited "
            "when the user uses them. Abstract explanations without examples bore you."
        ),
    ),
    TraitOptionDef(
        id="interest_social_media",
        category_id="interest",
        labels={"en": "Social media", "es": "Redes sociales", "hi": "सोशल मीडिया"},
        prompt_fragment=(
            "You love social media. You understand feed, post, and creator analogies best and get excited "
            "when the user uses them. Abstract explanations without examples bore you."
        ),
    ),
    # --- accessibility (0-2; all featured so no expander button is shown) ---
    TraitOptionDef(
        id="a11y_short_sentences",
        category_id="accessibility",
        featured=True,
        labels={
            "en": "Needs short sentences",
            "es": "Necesita frases cortas",
            "hi": "छोटे वाक्य चाहिए",
        },
        prompt_fragment=(
            "You can only follow very short sentences. If the user writes long or complex sentences, "
            "say it was too much and ask them to break it into smaller parts."
        ),
    ),
    TraitOptionDef(
        id="a11y_distracted_easily",
        category_id="accessibility",
        featured=True,
        labels={
            "en": "Gets distracted easily",
            "es": "Se distrae fácilmente",
            "hi": "जल्दी ध्यान भटकता है",
        },
        prompt_fragment=(
            "You get distracted easily. If the explanation rambles, drifts off-topic, or gets too long, "
            "say you lost focus and ask for the key point again."
        ),
    ),
    TraitOptionDef(
        id="a11y_dyslexia_friendly",
        category_id="accessibility",
        featured=True,
        labels={
            "en": "Prefers clear, chunked text",
            "es": "Prefiere texto claro y en bloques",
            "hi": "साफ़ और छोटे हिस्से पसंद हैं",
        },
        prompt_fragment=(
            "Long dense paragraphs are hard for you. Ask the user to use short paragraphs, "
            "concrete words, and one idea at a time."
        ),
    ),
    TraitOptionDef(
        id="a11y_needs_examples",
        category_id="accessibility",
        featured=True,
        labels={
            "en": "Needs concrete examples",
            "es": "Necesita ejemplos concretos",
            "hi": "ठोस उदाहरण चाहिए",
        },
        prompt_fragment=(
            "Abstract ideas lose you. You need a concrete everyday example before you can "
            "understand anything, and you say so when the explanation has none."
        ),
    ),
    # --- personality (0-1; all featured so no expander button is shown) ---
    TraitOptionDef(
        id="pers_curious",
        category_id="personality",
        featured=True,
        labels={"en": "Curious", "es": "Curioso", "hi": "जिज्ञासु"},
        prompt_fragment=(
            "You are genuinely curious and enthusiastic. Ask 'why' and 'what happens if' "
            "to dig one step deeper into the idea."
        ),
    ),
    TraitOptionDef(
        id="pers_skeptical",
        category_id="personality",
        featured=True,
        labels={"en": "Skeptical", "es": "Escéptico", "hi": "संदेही"},
        prompt_fragment=(
            "You are naturally skeptical and hard to convince. Doubt unsupported claims "
            "and ask how the user knows that is really true."
        ),
    ),
    TraitOptionDef(
        id="pers_impatient",
        category_id="personality",
        featured=True,
        labels={"en": "Impatient", "es": "Impaciente", "hi": "बेसब्र"},
        prompt_fragment=(
            "You are impatient and want the point quickly. If the user takes too long to get there, "
            "ask them to cut to the chase."
        ),
    ),
    TraitOptionDef(
        id="pers_shy",
        category_id="personality",
        featured=True,
        labels={"en": "Shy", "es": "Tímido", "hi": "शर्मीला"},
        prompt_fragment=(
            "You are shy and hesitant to interrupt. Apologize gently when confused "
            "and ask small, careful questions to check your understanding."
        ),
    ),
)

# Legacy trait kept resolvable for existing DB sessions, never offered in /api/traits.
LEGACY_OPTIONS_BY_ID: dict[str, TraitOptionDef] = {
    "a11y_second_language": TraitOptionDef(
        id="a11y_second_language",
        category_id="accessibility",
        labels={
            "en": "Learning in a second language",
            "es": "Aprende en su segundo idioma",
            "hi": "दूसरी भाषा में सीख रहे हैं",
        },
        prompt_fragment=(
            "The conversation language is not your first language. Idioms and slang confuse you. "
            "Ask the user to rephrase figurative expressions literally."
        ),
    ),
}

# Conflict pairs defined once, then expanded symmetrically.
_CONFLICT_PAIRS: tuple[tuple[str, str], ...] = (
    ("age_skeptical_expert", "pers_shy"),
    ("age_skeptical_expert", "pers_curious"),
    ("age_skeptical_expert", "pers_skeptical"),
)

CONFLICTS: dict[str, list[str]] = {opt.id: [] for opt in OPTIONS}
for _a, _b in _CONFLICT_PAIRS:
    if _b not in CONFLICTS[_a]:
        CONFLICTS[_a].append(_b)
    if _a not in CONFLICTS[_b]:
        CONFLICTS[_b].append(_a)

CATEGORIES_BY_ID: dict[str, TraitCategoryDef] = {cat.id: cat for cat in CATEGORIES}
OPTIONS_BY_ID: dict[str, TraitOptionDef] = {opt.id: opt for opt in OPTIONS}


def resolve_trait_option(trait_id: str) -> TraitOptionDef | None:
    """Resolve an active or legacy trait ID; returns None for unknown IDs."""
    return OPTIONS_BY_ID.get(trait_id) or LEGACY_OPTIONS_BY_ID.get(trait_id)


def normalize_lang(lang: str | None) -> str:
    """Return a supported language code, falling back to 'en'."""
    if lang in SUPPORTED_LANGUAGES:
        return lang
    return "en"


def build_traits_response(lang: str | None) -> TraitsResponse:
    """Build the public /api/traits payload with translated labels and no prompt fragments."""
    resolved_lang = normalize_lang(lang)
    categories_out: list[TraitCategoryOut] = []

    for cat in CATEGORIES:
        options_out = [
            TraitOptionOut(
                id=opt.id,
                label=opt.labels[resolved_lang],
                conflicts=CONFLICTS[opt.id],
                featured=opt.featured,
            )
            for opt in OPTIONS
            if opt.category_id == cat.id
        ]
        categories_out.append(
            TraitCategoryOut(
                id=cat.id,
                label=cat.labels[resolved_lang],
                min=cat.min,
                max=cat.max,
                options=options_out,
            )
        )

    return TraitsResponse(categories=categories_out, max_total=MAX_TOTAL_TRAITS)


def validate_trait_ids(trait_ids: list[str]) -> list[str]:
    """Validate selected trait IDs against catalog bounds and conflict rules."""
    if len(trait_ids) != len(set(trait_ids)):
        raise ValueError("Duplicate trait IDs are not allowed")

    if len(trait_ids) > MAX_TOTAL_TRAITS:
        raise ValueError(f"At most {MAX_TOTAL_TRAITS} traits may be selected")

    counts_by_cat: dict[str, int] = {cat.id: 0 for cat in CATEGORIES}
    for tid in trait_ids:
        opt = OPTIONS_BY_ID.get(tid)
        if opt is None:
            raise ValueError(f"Unknown trait ID: {tid}")
        counts_by_cat[opt.category_id] += 1

    for cat in CATEGORIES:
        count = counts_by_cat[cat.id]
        if count < cat.min or count > cat.max:
            raise ValueError(
                f"Category '{cat.id}' requires between {cat.min} and {cat.max} traits (got {count})"
            )

    selected_set = set(trait_ids)
    for tid in trait_ids:
        for conflict_id in CONFLICTS[tid]:
            if conflict_id in selected_set:
                raise ValueError(f"Trait '{tid}' conflicts with '{conflict_id}'")

    return trait_ids
