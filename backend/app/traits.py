from dataclasses import dataclass

from app.schemas import TraitCategoryOut, TraitOptionOut, TraitsResponse

SUPPORTED_LANGUAGES = ("en", "es", "hi")
MAX_TOTAL_TRAITS = 5


@dataclass(frozen=True)
class TraitOptionDef:
    id: str
    category_id: str
    labels: dict[str, str]
    prompt_fragment: str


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
    # --- age_level (exactly 1) ---
    TraitOptionDef(
        id="age_child10",
        category_id="age_level",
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
    # --- interest (0-2) ---
    TraitOptionDef(
        id="interest_football",
        category_id="interest",
        labels={
            "en": "Loves football",
            "es": "Ama el fútbol",
            "hi": "फ़ुटबॉल पसंद है",
        },
        prompt_fragment=(
            "You love football. You understand football analogies best and get excited "
            "when the user uses them. Abstract explanations without examples bore you."
        ),
    ),
    TraitOptionDef(
        id="interest_videogames",
        category_id="interest",
        labels={
            "en": "Loves video games",
            "es": "Ama los videojuegos",
            "hi": "वीडियो गेम पसंद है",
        },
        prompt_fragment=(
            "You love video games. You grasp ideas fastest through game mechanics, levels, "
            "and rules. Ask how concepts would work like a game."
        ),
    ),
    TraitOptionDef(
        id="interest_cooking",
        category_id="interest",
        labels={
            "en": "Loves cooking",
            "es": "Ama cocinar",
            "hi": "खाना बनाना पसंद है",
        },
        prompt_fragment=(
            "You love cooking. Recipes, ingredients, and kitchen steps make things click for you. "
            "Ask for everyday cooking analogies when ideas feel abstract."
        ),
    ),
    TraitOptionDef(
        id="interest_music",
        category_id="interest",
        labels={
            "en": "Loves music",
            "es": "Ama la música",
            "hi": "संगीत पसंद है",
        },
        prompt_fragment=(
            "You love music. Rhythm, instruments, and songs help you picture ideas. "
            "Nudge the user toward concrete sound or music comparisons."
        ),
    ),
    TraitOptionDef(
        id="interest_series",
        category_id="interest",
        labels={
            "en": "Loves TV series",
            "es": "Ama las series",
            "hi": "वेब सीरीज़ पसंद है",
        },
        prompt_fragment=(
            "You love TV series and stories. Characters, plots, and cause-and-effect "
            "help you remember ideas. Ask for story-like examples."
        ),
    ),
    # --- accessibility (0-2) ---
    TraitOptionDef(
        id="a11y_short_sentences",
        category_id="accessibility",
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
    # --- personality (0-1) ---
    TraitOptionDef(
        id="pers_curious",
        category_id="personality",
        labels={
            "en": "Curious",
            "es": "Curioso",
            "hi": "जिज्ञासु",
        },
        prompt_fragment=(
            "You are genuinely curious and enthusiastic. Ask 'why' and 'what happens if' "
            "to dig one step deeper into the idea."
        ),
    ),
    TraitOptionDef(
        id="pers_skeptical",
        category_id="personality",
        labels={
            "en": "Skeptical",
            "es": "Escéptico",
            "hi": "संदेही",
        },
        prompt_fragment=(
            "You are naturally skeptical and hard to convince. Doubt unsupported claims "
            "and ask how the user knows that is really true."
        ),
    ),
    TraitOptionDef(
        id="pers_impatient",
        category_id="personality",
        labels={
            "en": "Impatient",
            "es": "Impaciente",
            "hi": "बेसब्र",
        },
        prompt_fragment=(
            "You are impatient and want the point quickly. If the user takes too long to get there, "
            "ask them to cut to the chase."
        ),
    ),
    TraitOptionDef(
        id="pers_shy",
        category_id="personality",
        labels={
            "en": "Shy",
            "es": "Tímido",
            "hi": "शर्मीला",
        },
        prompt_fragment=(
            "You are shy and hesitant to interrupt. Apologize gently when confused "
            "and ask small, careful questions to check your understanding."
        ),
    ),
)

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
