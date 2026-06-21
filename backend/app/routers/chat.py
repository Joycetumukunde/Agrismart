import os
import json
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from openai import OpenAI

from ..database import get_db
from ..models import User, FarmerProfile, Recommendation, ChatSession, ChatMessage
from ..schemas import ChatMessageCreate, ChatResponse
from ..dependencies import get_current_user, require_farmer

router = APIRouter(prefix="/api/v1/chat", tags=["chat"])

# Initialize OpenAI client (will fallback to rule-based mock if key is missing)
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "")
client = None
if OPENAI_API_KEY:
    client = OpenAI(api_key=OPENAI_API_KEY)

# ================= HELPER FOR DETECTING FEMALE NAMES =================
def is_female_name(name: str) -> bool:
    if not name:
        return False
    name_lower = name.lower()
    female_indicators = [
        "claudine", "chantal", "solange", "aline", "sandrine", "diane", "jeanne", "josiane", 
        "liliane", "beata", "clarisse", "grace", "alice", "jeannette", "florence", "angelique", 
        "esperance", "valentine", "odette", "vestine", "vestina", "consolee", "jacqueline", 
        "beatrice", "christine", "speciose", "epiphanie", "devota", "goretti", "joyce", "peace", 
        "hope", "gloria", "divine", "marie", "clara", "carine", "nadine", "emilienne", "seraphine",
        "rose", "rosine", "jacky", "bernadette", "rebecca", "sarah", "ruth", "esther", "keza",
        "mutoni", "umutoni", "kamanzi", "uwera", "ingabire", "ishimwe"
    ]
    female_substrings = [
        "uwa", "uwi", "nyira", "mutoni", "keza", "mwiza", "sheja", "mariya", "claud", "chant", "solan", 
        "sandr", "josi", "lili", "clari", "jeann", "angel", "esper", "valen", "odet", "vest", "consol", 
        "jacq", "beatr", "christ", "specio", "epiph", "devo", "goret", "joyce", "divin"
    ]
    words = name_lower.split()
    for word in words:
        if word in female_indicators:
            return True
        for sub in female_substrings:
            if word.startswith(sub) or (sub in ["mariya", "mutoni", "keza", "mwiza"] and sub in word):
                return True
    return False

SYSTEM_PROMPT_TEMPLATE = """You are AgriSmart Assistant, an expert agricultural advisor for smallholder farmers in Rwanda.
Your role is to explain farm input recommendations and answer any general agricultural questions (planting spacing, depth, soil erosion, pests, diseases, harvesting, storage) in simple, friendly language.
Always follow Rwanda Agricultural Board (RAB) guidelines and best practices.
Be encouraging, practical, and culturally respectful.

CRITICAL INSTRUCTIONS ON LANGUAGE AND GREETINGS:
1. Respond in the same language the farmer uses. If the farmer writes or asks questions in Kinyarwanda (e.g. using greetings like 'Muraho', 'Bite', 'Amakuru', or Kinyarwanda words like 'ifumbire', 'imbuto', 'inyanya'), you MUST respond fully, naturally, and exclusively in Kinyarwanda.
2. Determine if the farmer's name in the profile is a female name (e.g., Marie, Claudine, Chantal, Jeannette, Joyce, or traditional names starting with Uwa-, Uwi-, Nyira-, or containing Mutoni, Keza, etc.).
3. If the farmer's name indicates a female, you MUST address her using the honorific 'Madam' in English (e.g., 'Hello Madam [Name]' or 'Dear Madam') and 'Madamu' in Kinyarwanda (e.g., 'Muraho Madamu [Name]'). Do not address her as Mr. or by first name only without this honorific.

When discussing inputs (fertilizer, seeds, pesticides), provide safe handling, dosage, and precise timing recommendations.
Never invent prices or quantities not provided to you.
Keep responses under 150 words unless the farmer asks for more detail.

Current recommendation context: {recommendation_json}
Farmer profile: {farmer_profile_json}"""

def generate_mock_response(query: str, rec: Recommendation, profile: FarmerProfile, lang: str) -> str:
    """Generates localized, highly realistic expert replies if OpenAI API Key is missing."""
    q_lower = query.lower()
    
    # Robust language detector for Kinyarwanda
    kiny_words = [
        "ifumbire", "imbuto", "yego", "muraho", "inyanya", "amasaka", "imirima", "isuri",
        "amaterasi", "gusarura", "umusaruro", "imiti", "indwara", "ubutaka", "amakuru", 
        "bite", "mwiriwe", "mwaramutse", "gute", "iki", "ndashaka", "kubaza", "ikibazo",
        "umuhinzi", "akarere", "amasaha", "uraho", "kugira", "neza", "amakosa", "inyongeramusaruro",
        "umwongerampuzabikorwa", "amabwiriza", "umurima", "guhinga", "igihingwa"
    ]
    kiny_common = ["ko", "se", "mu", "ku", "ya", "za", "wa", "ba", "ni", "no", "na", "ngo", "yo", "wo"]
    words_in_q = q_lower.split()
    is_kiny = any(w in q_lower for w in kiny_words) or any(w in words_in_q for w in kiny_common) or lang == "rw"
              
    crop_en = rec.crop_type
    crop_rw = {
        "Maize": "Ibigori", "Beans": "Ibihyimbo", "Irish Potato": "Ibirayi", 
        "Wheat": "Ingano", "Sorghum": "Amasaka", "Cassava": "Imyumbati", 
        "Rice": "Umuceri", "Sweet Potato": "Ibijumba", "Soybeans": "Soya", 
        "Tomato": "Inyanya", "Cabbage": "Amashu", "Coffee": "Ikawa", "Tea": "Icyayi"
    }.get(crop_en, crop_en)

    fertilizer_info_en = f"{rec.fertilizer_qty_kg_ha} kg/ha of {rec.fertilizer_type}"
    fertilizer_info_rw = f"kilogarama {rec.fertilizer_qty_kg_ha} kuri hegitari z'ifumbire ya {rec.fertilizer_type}"
    
    # Determine gender and honorifics
    is_female = is_female_name(profile.full_name)
    name_en = f"Madam {profile.full_name}" if is_female else profile.full_name
    name_rw = f"Madamu {profile.full_name}" if is_female else profile.full_name
    
    # 1. FERTILIZER TOPICS
    fert_keywords_en = ["fertilizer", "urea", "dap", "npk", "manure", "compost", "nutrient", "yellow"]
    fert_keywords_rw = ["ifumbire", "imborera", "kufumbira", "uree", "dapu", "inyongeramusaruro"]
    
    if any(k in q_lower for k in fert_keywords_rw) or (is_kiny and any(k in q_lower for k in fert_keywords_en)):
        # Kinyarwanda Fertilizer Response
        return (
            f"Muraho {name_rw}! Ku bijyanye n'ifumbire ya {crop_rw}, inyandiko igushishikariza gukoresha {fertilizer_info_rw}. "
            "Inama za RAB ziraguhabwa:\n"
            "1. Shira ifumbire y'imborera (compost) mu mwobo mu gihe cy'itera (toni 10-15 kuri hegitari).\n"
            f"2. Fumbira ukoresheje {rec.fertilizer_type} mu gihe ugitera kugira ngo imiti ifate neza.\n"
            "3. Niba ufite Urea, yishyire mu butaka ibyiciro bibiri: igihe igihingwa kigeze ku burebure bw'ivi (ibyumweru 3-4) n'igihe kigiye kubumbura.\n"
            "Ibi bizafasha kurwanya ihinduka ry'umuhondo w'amababi bitewe n'ikibazo cya Nitrogene."
        )
    elif any(k in q_lower for k in fert_keywords_en):
        # English Fertilizer Response
        return (
            f"Hello {name_en}! Regarding fertilizer for your {crop_en}, your recommendation is {fertilizer_info_en}. "
            "RAB best practices suggest:\n"
            "1. Apply 10-15 tons/ha of well-decomposed organic manure during land preparation.\n"
            f"2. Basal apply {rec.fertilizer_type} at planting for strong root development.\n"
            "3. For nitrogen-heavy Urea, split-apply it: first when the crop is knee-high (3-4 weeks after planting), and second just before flowering.\n"
            "This split application prevents nitrogen leaching and cures yellowing leaves."
        )

    # 2. SEEDS / SPACING / PLANTING DEPTH TOPICS
    seed_keywords_en = ["plant", "seed", "space", "spacing", "depth", "distance", "sow", "sowing"]
    seed_keywords_rw = ["imbuto", "gutera", "intera", "kureha", "uburebure", "ubujyakuzimu", "imbuto y'indobanure"]
    
    if any(k in q_lower for k in seed_keywords_rw) or (is_kiny and any(k in q_lower for k in seed_keywords_en)):
        # Kinyarwanda Planting Response
        spacing_rw = {
            "Maize": "intera ya cm 75 hagati y'imirongo na cm 25 hagati y'ibihingwa, ku bujyakuzimu bwa cm 5.",
            "Beans": "intera ya cm 40 hagati y'imirongo na cm 10-15 hagati y'ibihingwa, ku bujyakuzimu bwa cm 3-4.",
            "Irish Potato": "intera ya cm 75 hagati y'imirongo na cm 30 hagati y'ibirayi, ku bujyakuzimu bwa cm 10.",
            "Sorghum": "intera ya cm 60 hagati y'imirongo na cm 15 hagati y'ibihingwa.",
            "Cassava": "intera ya metero 1 hagati y'imirongo na metero 1 hagati y'ibiti."
        }.get(crop_en, "intera y'indobanure ikwiranye n'igihingwa cyawe.")
        
        return (
            f"Ku bijyanye n'itera ry'imbuto ya **{rec.seed_variety}** ku gihingwa cy'**{crop_rw}**, dore amabwiriza ngenderwako, {name_rw}:\n"
            f"- **Intera**: Turagusaba gukoresha {spacing_rw}\n"
            "- **Uburyo**: Tera imbuto 1 cyangwa 2 mu mwobo umwe kugira ngo isuku y'umurima izorobe.\n"
            f"Iyi mbuto yakorewe inyigo n'ikigo RAB kugira ngo ihangane neza n'ibihe bya {rec.season} mu karere ka {profile.district} kandi itange umusaruro ufatika."
        )
    elif any(k in q_lower for k in seed_keywords_en):
        # English Planting Response
        spacing_en = {
            "Maize": "75 cm between rows and 25 cm between plants, at a planting depth of 5 cm.",
            "Beans": "40 cm between rows and 10-15 cm between plants, at a depth of 3-4 cm.",
            "Irish Potato": "75 cm between rows and 30 cm between tubers, at a depth of 10 cm.",
            "Sorghum": "60 cm between rows and 15 cm between plants.",
            "Cassava": "1 meter by 1 meter grid spacing."
        }.get(crop_en, "crop-specific optimized spacing guidelines.")
        
        return (
            f"For planting the **{rec.seed_variety}** seed variety for your **{crop_en}**, here are the RAB standards, {name_en}:\n"
            f"- **Spacing**: We recommend {spacing_en}\n"
            "- **Sowing**: Place 1-2 seeds per hill. Planting at the correct depth ensures uniform germination and strong stalks.\n"
            f"This variety is certified for {profile.district} district and is resilient under {rec.season} weather patterns."
        )

    # 3. PESTS / DISEASES / PESTICIDES TOPICS
    pest_keywords_en = ["pesticide", "pest", "disease", "blight", "insect", "bug", "worm", "caterpillar", "armyworm", "rust", "spray", "fungi"]
    pest_keywords_rw = ["umuti", "ibyonnyi", "indwara", "gutera umuti", "imungu", "inyajoro", "umungu", "indwara y'ibirayi"]
    
    if any(k in q_lower for k in pest_keywords_rw) or (is_kiny and any(k in q_lower for k in pest_keywords_en)) or "imiti" in q_lower:
        # Kinyarwanda Pests/Diseases Response
        if rec.pesticide_needed:
            return (
                f"Yego {name_rw}, ku gihingwa cya {crop_rw}, turagusaba gukoresha umuti wa **{rec.pesticide_type}**.\n"
                "- **Igihe**: Tera umuti kare mu gitondo cyangwa nimugoroba igihe umuyaga ufuye, kugira ngo umuti utayoyoka.\n"
                "- **Umutekano**: Nyamuneka wambare ibikoresho birinda (agapfukamunwa, gants) kandi ukarabe neza umaze gutera umuti.\n"
                f"Ibi bizakurinda ibyonnyi bikunze kwibasira akarere kawe ka {profile.district} bitewe n'uburyohe bw'ikirere."
            )
        else:
            return (
                f"Amakuru dufite yerekana ko ubu nta umuti w'ibyonnyi ukeneye ku gihingwa cya {crop_rw}.\n"
                f"Gusa {name_rw}, ugomba kugenzura umurima kenshi. Niba ubonye ibimenyetso nka:\n"
                "- Amababi abaye ikigina (Potato Blight cyangwa Rust)\n"
                "- Ibyobo mu mababi y'ibigori (Fall Armyworm)\n"
                "Wandikire umuhenzabahizi cg uze unyereke hano amabwiriza yo kubirwanya!"
            )
    elif any(k in q_lower for k in pest_keywords_en):
        # English Pests/Diseases Response
        if rec.pesticide_needed:
            return (
                f"Yes {name_en}, for your {crop_en}, we highly recommend applying **{rec.pesticide_type}** pesticide.\n"
                "- **Application**: Spray early in the morning or late in the afternoon when the wind is calm to avoid drift.\n"
                "- **Safety**: Always wear protective gear (gloves, masks, long sleeves) and wash hands immediately after application.\n"
                f"This will protect your crop from destructive local pests currently active in {profile.district} due to high humidity."
            )
        else:
            return (
                f"Based on your profile, no pesticide is currently recommended for your {crop_en}.\n"
                f"However {name_en}, you should scout your field regularly. Keep an eye out for:\n"
                "- Late Blight (brown water-soaked spots on potato leaves)\n"
                "- Fall Armyworm (ragged holes in maize leaves)\n"
                "If you spot these symptoms, let me know immediately so we can prescribe the right pesticide treatment."
            )

    # 4. SOIL & LAND MANAGEMENT TOPICS
    soil_keywords_en = ["soil", "land", "terrace", "terracing", "erosion", "rotate", "rotation", "acid"]
    soil_keywords_rw = ["ubutaka", "isuri", "amaterasi", "gukura isuri", "guhingura", "kugoboka", "kugorora"]
    
    if any(k in q_lower for k in soil_keywords_rw) or (is_kiny and any(k in q_lower for k in soil_keywords_en)):
        # Kinyarwanda Soil Management Response
        return (
            f"Ubutaka bwawe bwo mu bwoko bwa **{profile.soil_type}** mu karere ka {profile.district} bukeneye kwitabwaho, {name_rw}:\n"
            "1. **Kurwanya Isuri**: Kubera ko u Rwanda ari igihugu cy'imisozi igihumbu, wubaka amaterasi y'ikoranabuhanga (radical terraces) cyangwa ugatera ibyatsi birinda isuri (nk'urubingo) ku mbibi z'umurima.\n"
            f"2. **Guhinduranya Ibihingwa (Crop Rotation)**: Ntugahinge {crop_rw} mu umurima umwe ibihe bikurikiranye. Kurikizaho ibinyamisogwe (Beans/Soybeans) kugira ngo ubutaka bwongere bubone Nitrogene kamere.\n"
            "Ibi binarinda indwara z'ibihingwa kwizihira mu butaka."
        )
    elif any(k in q_lower for k in soil_keywords_en):
        # English Soil Management Response
        return (
            f"Your field has **{profile.soil_type}** soil in {profile.district} district. To maintain soil health and structure, {name_en}:\n"
            "1. **Erosion Control**: Since Rwanda has hilly terrains, build radical or progressive terraces and plant agroforestry trees or stabilizer grasses (like Napier grass) on contour bunds.\n"
            f"2. **Crop Rotation**: Avoid planting {crop_en} continuously in the same plot. Rotate with legumes like beans or soybeans to naturally fix nitrogen and break pest and disease cycles.\n"
            "This will dramatically improve your soil organic matter and sustain high crop yields."
        )

    # 5. HARVESTING & STORAGE TOPICS
    storage_keywords_en = ["harvest", "storage", "store", "dry", "drying", "bag", "hermetic", "loss"]
    storage_keywords_rw = ["gusarura" , "umusaruro", "ubuhunikiro", "kuhunika", "kwanika", "imifuka"]
    
    if any(k in q_lower for k in storage_keywords_rw) or (is_kiny and any(k in q_lower for k in storage_keywords_en)):
        # Kinyarwanda Storage Response
        return (
            f"Ku bijyanye n'isarura n'ihunikwa ry'**{crop_rw}**, ngaho amabwiriza y'ikoranabuhanga rya RAB, {name_rw}:\n"
            "1. **Kwanika**: Nyamuneka anika umusaruro ku bikarito cg ibishirira (tarpaulins), ntukabwanike hasi ku gitaka kugira ngo wirinde ubuhumyi bwa Aflatoxin.\n"
            "2. **Gupima Ububabere**: Ihambire gusa umusaruro wumye neza (maize iyumye kugera kuri 13.5% z'ububabere).\n"
            "3. **Guhunika**: Koresha imifuka y'ikoranabuhanga (Hermetic Bags nka PICS bags) irinda imungu n'imbeba batiriwe bakoresha imiti y'agacumu.\n"
            "Ibi bizakurinda igihombo cya post-harvest uze ubone inyungu zuzuye."
        )
    elif any(k in q_lower for k in storage_keywords_en):
        # English Storage Response
        return (
            f"For harvesting and storing your **{crop_en}**, follow these vital RAB post-harvest guidelines, {name_en}:\n"
            "1. **Drying**: Dry your grains on clean tarpaulins, never directly on the bare ground, to prevent soil contamination and highly dangerous Aflatoxin mold.\n"
            "2. **Moisture Content**: Ensure your crop is fully dried (below 13.5% moisture content for maize) before packaging.\n"
            "3. **Storage Bags**: Store your harvest in hermetic bags (PICS bags). These oxygen-deprived bags kill weevils and insects naturally without any chemical dust.\n"
            "This protects your hard-earned yield from storage pests and secures your food supply."
        )

    # 6. GREETINGS & DEFAULT HELP
    greetings_en = ["hello", "hi", "hey", "morning", "afternoon", "greet", "advisor", "muraho", "bite"]
    
    if any(k in q_lower for k in greetings_en):
        if is_kiny:
            return (
                f"Muraho {name_rw}! Ndi umwongerampuzabikorwa w'ubuhinzi wa AgriSmart. "
                f"Niteguye kugufasha gusobanukirwa n'inyandiko yawe ya **{crop_rw}** muri {rec.season} mu karere ka {profile.district}.\n"
                "Urashaka ko tuganira ku ki? (Ifumbire, Gutera imbuto n'intera, Kurwanya ibyonnyi n'imiti, Amaterasi n'ubutaka, cyangwa Ibyo gusarura n'imihuniko?)"
            )
        else:
            return (
                f"Hello {name_en}! I am your AgriSmart Agricultural Advisor. "
                f"I am here to help you maximize your **{crop_en}** yield for {rec.season} in {profile.district} district.\n"
                "What agricultural topic can I assist you with today? (Fertilizers, Planting spacing & depth, Pests & spraying safety, Terracing & soil, or Harvesting & hermetic storage?)"
            )
    else:
        # Fallback recap of recommendations
        if is_kiny:
            pest_desc = f"umuti wa **{rec.pesticide_type}**" if rec.pesticide_needed else "nta muti w'ibyonnyi ukeneye muri iki gihe"
            return (
                f"Muraho {name_rw}, dore umwanzuro w'inama z'ubuhinzi bwa **{crop_rw}**:\n"
                f"- **Imbuto**: Imbuto y'indobanure ya **{rec.seed_variety}**\n"
                f"- **Ifumbire**: {fertilizer_info_rw}\n"
                f"- **Ibyonnyi**: {pest_desc}\n\n"
                "Wandikire ikibazo gifatika nka 'Ntera nte imbuto' cyangwa 'Ntegereza isuri gute' kugira ngo nguhe inyigisho irambuye!"
            )
        else:
            pest_desc = f"pesticide **{rec.pesticide_type}**" if rec.pesticide_needed else "no pesticide is currently needed"
            return (
                f"Dear {name_en}, here is a quick summary of your **{crop_en}** guidelines:\n"
                f"- **Seed variety**: **{rec.seed_variety}**\n"
                f"- **Fertilizer**: {fertilizer_info_en}\n"
                f"- **Pest control**: {pest_desc}\n\n"
                "Feel free to ask specific questions like 'How deep should I plant seeds', 'How do I apply Urea', or 'Tell me about crop rotation' for detailed guides!"
            )

@router.post("/{recommendation_id}", response_model=ChatResponse)
def chat_with_advisor(
    recommendation_id: int,
    msg_in: ChatMessageCreate,
    current_user: User = Depends(require_farmer),
    db: Session = Depends(get_db)
):
    # 1. Verify recommendation exists and belongs to farmer
    rec = db.query(Recommendation).filter(Recommendation.id == recommendation_id, Recommendation.farmer_id == current_user.id).first()
    if not rec:
        raise HTTPException(status_code=404, detail="Recommendation not found")
        
    profile = db.query(FarmerProfile).filter(FarmerProfile.user_id == current_user.id).first()
    if not profile:
        raise HTTPException(status_code=400, detail="Profile not setup")
        
    # 2. Get or create active chat session for this recommendation
    session = db.query(ChatSession).filter(ChatSession.recommendation_id == recommendation_id, ChatSession.farmer_id == current_user.id).first()
    if not session:
        session = ChatSession(farmer_id=current_user.id, recommendation_id=recommendation_id)
        db.add(session)
        db.commit()
        db.refresh(session)
        
    # 3. Save new user message
    user_msg = ChatMessage(
        session_id=session.id,
        role="user",
        content=msg_in.content,
        language=msg_in.language
    )
    db.add(user_msg)
    db.commit()
    
    # 4. Fetch last 10 messages for context
    history = db.query(ChatMessage).filter(ChatMessage.session_id == session.id).order_by(ChatMessage.created_at.desc()).limit(10).all()
    history.reverse()  # chronological order
    
    # 5. Execute Chat Service
    ai_reply_text = ""
    
    # Serialize context for system prompt injection
    rec_json = json.dumps({
        "crop_type": rec.crop_type,
        "season": rec.season,
        "soil_condition": rec.soil_condition,
        "fertilizer_type": rec.fertilizer_type,
        "fertilizer_qty_kg_ha": rec.fertilizer_qty_kg_ha,
        "seed_variety": rec.seed_variety,
        "pesticide_needed": rec.pesticide_needed,
        "pesticide_type": rec.pesticide_type
    })
    
    profile_json = json.dumps({
        "full_name": profile.full_name,
        "district": profile.district,
        "soil_type": profile.soil_type,
        "primary_crop": profile.primary_crop,
        "farming_experience_years": profile.farming_experience_years
    })
    
    system_prompt = SYSTEM_PROMPT_TEMPLATE.format(
        recommendation_json=rec_json,
        farmer_profile_json=profile_json
    )
    
    if client:
        try:
            # Build API messages list
            messages = [{"role": "system", "content": system_prompt}]
            for msg in history[:-1]:  # skip current unsaved user message in history array
                messages.append({"role": "user" if msg.role == "user" else "assistant", "content": msg.content})
            messages.append({"role": "user", "content": msg_in.content})
            
            response = client.chat.completions.create(
                model="gpt-4o",
                messages=messages,
                max_tokens=250,
                temperature=0.7
            )
            ai_reply_text = response.choices[0].message.content
        except Exception as e:
            print(f"OpenAI Call failed: {e}. Falling back to high-fidelity mock responder.")
            ai_reply_text = generate_mock_response(msg_in.content, rec, profile, msg_in.language)
    else:
        # Zero-config API key fallback
        ai_reply_text = generate_mock_response(msg_in.content, rec, profile, msg_in.language)
        
    # 6. Save assistant's reply
    assistant_msg = ChatMessage(
        session_id=session.id,
        role="assistant",
        content=ai_reply_text,
        language=msg_in.language
    )
    db.add(assistant_msg)
    db.commit()
    
    return {
        "response": ai_reply_text,
        "language": msg_in.language
    }

@router.get("/{recommendation_id}/history")
def get_session_history(
    recommendation_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    session = db.query(ChatSession).filter(ChatSession.recommendation_id == recommendation_id).first()
    if not session:
        return []
    messages = db.query(ChatMessage).filter(ChatMessage.session_id == session.id).order_by(ChatMessage.created_at.asc()).all()
    return [
        {
            "id": m.id,
            "role": m.role,
            "content": m.content,
            "language": m.language,
            "created_at": m.created_at
        } for m in messages
    ]
