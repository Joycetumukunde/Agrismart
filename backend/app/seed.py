import random
from datetime import datetime, timedelta
from .database import engine, Base, SessionLocal
from .models import User, FarmerProfile, OfficerProfile, FarmerMeeting, ExtensionAssignment, Recommendation, DealerStock, MLModelVersion, DistrictAssignment
from .dependencies import hash_pin

def seed_database():
    db = SessionLocal()
    try:
        # Recreate tables to ensure a clean slate
        Base.metadata.drop_all(bind=engine)
        Base.metadata.create_all(bind=engine)
        print("Dropped and recreated all database tables.")

        # 1. Create standard accounts
        print("Creating user accounts...")
        pin_hash = hash_pin("1234")
        
        # Test Farmers
        farmer1 = User(phone="+250780000001", email="farmer1@agrismart.rw", hashed_pin=pin_hash, raw_pin="1234", role="farmer", language="rw")
        farmer2 = User(phone="+250780000002", email="farmer2@agrismart.rw", hashed_pin=pin_hash, raw_pin="1234", role="farmer", language="en")
        farmer3 = User(phone="+250780000003", email="farmer3@agrismart.rw", hashed_pin=pin_hash, raw_pin="1234", role="farmer", language="en")
        
        # Staff Accounts
        officer = User(phone="+250780000004", email="officer@agrismart.rw", hashed_pin=pin_hash, raw_pin="1234", role="officer", language="en")
        officer2 = User(phone="+250780000007", email="officer2@agrismart.rw", hashed_pin=pin_hash, raw_pin="1234", role="officer", language="rw")
        dealer = User(phone="+250780000005", email="dealer@agrismart.rw", hashed_pin=pin_hash, raw_pin="1234", role="dealer", language="rw")
        dealer2 = User(phone="+250780000008", email="dealer2@agrismart.rw", hashed_pin=pin_hash, raw_pin="1234", role="dealer", language="en")
        admin = User(phone="+250780000006", email="admin@agrismart.rw", hashed_pin=pin_hash, raw_pin="1234", role="admin", language="en")
        
        db.add_all([farmer1, farmer2, farmer3, officer, officer2, dealer, dealer2, admin])
        
        # Seed 30 dealer users (phone numbers `+250781000001` to `+250781000030`, one for each district).
        rwandan_districts = [
            "Nyarugenge", "Gasabo", "Kicukiro", "Musanze", "Burera", 
            "Gicumbi", "Rulindo", "Gakenke", "Bugesera", "Rwamagana", 
            "Kayonza", "Ngoma", "Kirehe", "Gatsibo", "Nyagatare", 
            "Nyanza", "Gisagara", "Huye", "Kamonyi", "Ruhango", 
            "Muhanga", "Nyamagabe", "Nyaruguru", "Karongi", "Rutsiro", 
            "Rubavu", "Nyabihu", "Ngororero", "Nyamasheke", "Rusizi"
        ]
        
        seeded_dealers = []
        for i, district in enumerate(rwandan_districts, 1):
            dealer_user = User(
                phone=f"+250781{i:06d}",
                email=f"dealer_{district.lower()}@agrismart.rw",
                hashed_pin=pin_hash,
                raw_pin="1234",
                role="dealer",
                language="rw" if i % 2 == 1 else "en"
            )
            seeded_dealers.append(dealer_user)
            db.add(dealer_user)
            
        db.commit()
 
        # Refresh to get IDs
        db.refresh(farmer1)
        db.refresh(farmer2)
        db.refresh(farmer3)
        db.refresh(officer)
        db.refresh(officer2)
        db.refresh(dealer)
        db.refresh(dealer2)
        for d in seeded_dealers:
            db.refresh(d)
            
        district_to_dealer = {rwandan_districts[i]: seeded_dealers[i].id for i in range(len(rwandan_districts))}
        
        # 2. Create Farmer Profiles
        print("Creating farmer profiles...")
        prof1 = FarmerProfile(
            user_id=farmer1.id,
            full_name="Jean Bosco Nshimiyimana",
            district="Musanze",
            sector="Kinigi",
            cell="Nyange",
            land_size_ha=1.2,
            soil_type="Volcanic",
            primary_crop="Irish Potato",
            crop_season_a="Irish Potato",
            crop_season_b="Beans",
            crop_season_c="Maize",
            farming_experience_years=15,
            nearest_dealer_id=district_to_dealer.get("Musanze", dealer.id),
            is_approved=True
        )
        prof2 = FarmerProfile(
            user_id=farmer2.id,
            full_name="Marie Claire Umutoni",
            district="Bugesera",
            sector="Nyamata",
            cell="Kanzenze",
            land_size_ha=0.8,
            soil_type="Sandy",
            primary_crop="Sorghum",
            crop_season_a="Sorghum",
            crop_season_b="Maize",
            crop_season_c="Beans",
            farming_experience_years=8,
            nearest_dealer_id=district_to_dealer.get("Bugesera", dealer.id),
            is_approved=True
        )
        prof3 = FarmerProfile(
            user_id=farmer3.id,
            full_name="Emmanuel Hakizimana",
            district="Musanze",
            sector="Kinigi",
            cell="Nyange",
            land_size_ha=2.5,
            soil_type="Volcanic",
            primary_crop="Beans",
            crop_season_a="Beans",
            crop_season_b="Irish Potato",
            crop_season_c="Maize",
            farming_experience_years=20,
            nearest_dealer_id=district_to_dealer.get("Musanze", dealer.id),
            is_approved=False
        )
        db.add_all([prof1, prof2, prof3])
        db.commit()

        # 3. Create Extension Officer Profiles & Assignments
        print("Creating extension officer profiles & assignments...")
        off_prof1 = OfficerProfile(
            user_id=officer.id,
            full_name="Ananie Mbonimpa",
            national_id="1198580012345678",
            academic_qualification="BSc in Agronomy (UR)",
            professional_registration_number="RAB-AG-2021-085",
            work_experience_years=5,
            preferred_district="Musanze",
            preferred_sector="Kinigi",
            preferred_cell="Nyange",
            institutional_affiliation="MINAGRI",
            farmer_group_coverage_coops="Kinigi Potato Growers (2 FFS groups)",
            input_distribution_role_plan="Seeds and fertilizer vetting via AgriSmart. Approval workflow checks soil profile and issue records before order validation.",
            technical_competency_declaration="Expertise in volcanic soil diagnostics and Irish potato nutrient formulation (NPK 17-17-17, DAP, and urea matching).",
            monitoring_commitment="Tracking fertilizer uptake and reporting monthly agronomic outcomes to RAB Musanze office.",
            status="approved",
            assigned_district="Musanze",
            assigned_sector="Kinigi",
            assigned_cell="Nyange",
            certificate_name="ananie_agronomy_degree.pdf"
        )
        
        off_prof2 = OfficerProfile(
            user_id=officer2.id,
            full_name="Claudine Umwizerwa",
            national_id="1199080087654321",
            academic_qualification="Advanced Diploma in Agricultural Extension",
            professional_registration_number="RAB-EXT-2023-412",
            work_experience_years=3,
            preferred_district="Bugesera",
            preferred_sector="Nyamata",
            preferred_cell="Kanzenze",
            institutional_affiliation="MINALOC",
            farmer_group_coverage_coops="Bugesera Sorghum Cooperative",
            input_distribution_role_plan="Sorghum and bean input allocation, coordinating with local agro-dealers for timely pickup.",
            technical_competency_declaration="Familiarity with sandy loam soils and moisture-stressed crop varieties.",
            monitoring_commitment="Weekly farmer field visits and standard mobile-based reporting to RAB regional desk.",
            status="pending",
            certificate_name="claudine_extension_diploma.pdf"
        )
        db.add_all([off_prof1, off_prof2])
        db.commit()

        # Seed 30 District Agricultural Officers
        print("Creating 30 District Agricultural Officers...")
        officers_data = [
            {
                "name": "NDAYISABA Jean Pierre",
                "district": "Musanze",
                "phone": "+250788100001",
                "email": "jp.ndayisaba@rab.gov.rw",
                "national_id": "1198780012345001",
                "qualification": "MSc. Agronomy - University of Rwanda (2015)",
                "experience": 12,
                "focus": "Irish potato & pyrethrum production (altitude 1,800-2,900 m); volcanic soil management; highland horticulture under RAB's Musanze Potato Hub",
                "programs": "Twigure Muhinzi cooperative support; post-harvest cold storage at Kinigi; fertilizer subsidy coordination"
            },
            {
                "name": "UWIMANA Chantal",
                "district": "Burera",
                "phone": "+250788100002",
                "email": "c.uwimana@rab.gov.rw",
                "national_id": "1199580023456002",
                "qualification": "BSc. Agriculture - INES-Ruhengeri (2014)",
                "experience": 10,
                "focus": "Irish potato, wheat, and pyrethrum farming; high-altitude crop diversification; soil erosion control on steep slopes",
                "programs": "RAB highland seed potato multiplication; Burera lake-zone fishery integration; agro-forestry on hillsides"
            },
            {
                "name": "HAKIZIMANA Théogène",
                "district": "Gakenke",
                "phone": "+250788100003",
                "email": "t.hakizimana@rab.gov.rw",
                "national_id": "1198980034567003",
                "qualification": "BSc. Agronomy - University of Rwanda (2012)",
                "experience": 13,
                "focus": "Coffee (Arabica), maize, and bean intercropping; hillside terracing; rainwater harvesting for dry-season irrigation",
                "programs": "NAEB coffee washing stations support; Gakenke hillside irrigation scheme; nutrition-sensitive agriculture"
            },
            {
                "name": "INGABIRE Solange",
                "district": "Rulindo",
                "phone": "+250788100004",
                "email": "s.ingabire@rab.gov.rw",
                "national_id": "1199280045678004",
                "qualification": "MSc. Plant Science - Kigali Agriculture & Veterinary College (2016)",
                "experience": 9,
                "focus": "Tea, coffee (Arabica), maize and vegetable production; integrated pest management (IPM); organic farming certification",
                "programs": "Sorwathe Tea Factory farmer linkage; MINICOM farmer cooperative registration; green agriculture initiative"
            },
            {
                "name": "BIZIMUNGU Patrick",
                "district": "Gicumbi",
                "phone": "+250788100005",
                "email": "p.bizimungu@rab.gov.rw",
                "national_id": "1198780056789005",
                "qualification": "BSc. Agriculture - University of Rwanda (2013)",
                "experience": 11,
                "focus": "Wheat, maize, Irish potato and pyrethrum; dairy cattle fodder crop integration; volcanic soil amendment with lime",
                "programs": "Mulindi Tea Estate supply chain; Gicumbi Dairy Cooperative forage program; agri-business cluster support"
            },
            {
                "name": "MUKAMUSONI Vestine",
                "district": "Nyabihu",
                "phone": "+250788100006",
                "email": "v.mukamusoni@rab.gov.rw",
                "national_id": "1199480067890006",
                "qualification": "MSc. Horticulture - University of Rwanda (2017)",
                "experience": 8,
                "focus": "Tea, banana, Irish potato and avocado; high-rainfall zone crop management; landslide risk mitigation through agroforestry",
                "programs": "SORWATOM tomato farmer scheme; Nyabihu Tea Factory cooperatives; banana value chain support"
            },
            {
                "name": "NZEYIMANA Claver",
                "district": "Rubavu",
                "phone": "+250788100007",
                "email": "c.nzeyimana@rab.gov.rw",
                "national_id": "1198680078901007",
                "qualification": "BSc. Agronomy - INES-Ruhengeri (2011)",
                "experience": 14,
                "focus": "Banana, cassava, bean and sweet potato; lake-shore market gardening; peri-urban farming near Gisenyi town",
                "programs": "Rubavu cross-border trade facilitation (DRC); lake-shore horticulture cluster; fortified flour value chain"
            },
            {
                "name": "MUTESI Annonciata",
                "district": "Ngororero",
                "phone": "+250788100008",
                "email": "a.mutesi@rab.gov.rw",
                "national_id": "1199080089012008",
                "qualification": "BSc. Agriculture - INES-Ruhengeri (2013)",
                "experience": 11,
                "focus": "Cassava, maize, sorghum and climbing beans; food-security crop diversification; drought-tolerant variety promotion",
                "programs": "WFP food system transformation; MINAGRI strategic grain reserve; cassava processing cooperative"
            },
            {
                "name": "HABIMANA Damascène",
                "district": "Rutsiro",
                "phone": "+250788100009",
                "email": "d.habimana@rab.gov.rw",
                "national_id": "1198980090123009",
                "qualification": "BSc. Agronomy - University of Rwanda (2012)",
                "experience": 12,
                "focus": "Palm oil, cassava, banana, and coffee; tropical lowland crop systems; wetland rice cultivation",
                "programs": "SONARWA palm oil project; Rutsiro wetland rice scheme; Nyabarongo river irrigation diversion"
            },
            {
                "name": "KAYITESI Epiphanie",
                "district": "Karongi",
                "phone": "+250788100010",
                "email": "e.kayitesi@rab.gov.rw",
                "national_id": "1199380101234010",
                "qualification": "MSc. Agricultural Economics - University of Rwanda (2016)",
                "experience": 9,
                "focus": "Tea (Kivu region), coffee, banana and maize; tourism-agriculture nexus; lake Kivu fishing cooperative linkage",
                "programs": "OCIR-The cooperative support; MINAGRI Kivu lake-shore market; agri-tourism promotion"
            },
            {
                "name": "NSHIMIYIMANA Alexis",
                "district": "Nyamasheke",
                "phone": "+250788100011",
                "email": "a.nshimiyimana@rab.gov.rw",
                "national_id": "1198780112345011",
                "qualification": "BSc. Agronomy - KIAC (2014)",
                "experience": 10,
                "focus": "Coffee (fine Arabica), banana, cassava and palm oil; shade-grown coffee best practices; Congo Nile trail agroforestry",
                "programs": "NAEB premium coffee export chain; Nyamasheke cooperative federation; rainforest alliance certification support"
            },
            {
                "name": "MUNYANGAJU Beatrice",
                "district": "Rusizi",
                "phone": "+250788100012",
                "email": "b.munyangaju@rab.gov.rw",
                "national_id": "1199180123456012",
                "qualification": "MSc. Food Science - University of Rwanda (2017)",
                "experience": 8,
                "focus": "Rice, cassava, banana, sugar cane and tea; irrigated lowland rice systems; border agri-trade with Bukavu (DRC)",
                "programs": "OCIR-The Bugarama tea zone; MINAGRI rice irrigation expansion; cassava flour value chain"
            },
            {
                "name": "TWAGIRUMUKIZA Emmanuel",
                "district": "Nyanza",
                "phone": "+250788100013",
                "email": "e.twagirumukiza@rab.gov.rw",
                "national_id": "1198880134567013",
                "qualification": "BSc. Agronomy - University of Rwanda (2012)",
                "experience": 13,
                "focus": "Maize, sorghum, beans, banana and soya; semi-arid crop adaptation; rainwater harvesting hillside systems",
                "programs": "RAB maize seed multiplication; Nyanza cooperative bank linkage; drought resilience program"
            },
            {
                "name": "MUKAMUGEMA Goretti",
                "district": "Ruhango",
                "phone": "+250788100014",
                "email": "g.mukamugema@rab.gov.rw",
                "national_id": "1199280145678014",
                "qualification": "BSc. Agriculture - INES-Ruhengeri (2013)",
                "experience": 11,
                "focus": "Sugar cane, maize, beans and banana; KABUYE sugar works supply chain; lowland irrigation management",
                "programs": "Kabuye Sugar Works cooperative linkage; MINAGRI irrigation expansion; Mwogo river basin scheme"
            },
            {
                "name": "NSENGIMANA Théophile",
                "district": "Muhanga",
                "phone": "+250788100015",
                "email": "t.nsengimana@rab.gov.rw",
                "national_id": "1198680156789015",
                "qualification": "MSc. Agronomy - University of Rwanda (2015)",
                "experience": 10,
                "focus": "Maize, soya, beans and sorghum; central plateau crop systems; urban market vegetable supply",
                "programs": "Shyanda cooperative grain aggregation; MINICOM agri-business incubation; peri-urban horticulture"
            },
            {
                "name": "UWIRINGIYIMANA Françoise",
                "district": "Kamonyi",
                "phone": "+250788100016",
                "email": "f.uwiringiyimana@rab.gov.rw",
                "national_id": "1199080167890016",
                "qualification": "BSc. Agriculture - University of Rwanda (2014)",
                "experience": 11,
                "focus": "Rice, maize, sweet potato and banana; wetland rice cultivation in Nyabarongo valley; post-harvest handling",
                "programs": "Kamonyi rice paddy scheme; Nyabarongo lowland irrigation; seed potato distribution hub"
            },
            {
                "name": "HABIYAREMYE Innocent",
                "district": "Gisagara",
                "phone": "+250788100017",
                "email": "i.habiyaremye@rab.gov.rw",
                "national_id": "1198980178901017",
                "qualification": "BSc. Agronomy - KIAC (2013)",
                "experience": 12,
                "focus": "Sugar cane, tea, coffee and pyrethrum; SUCRAF sugar processing supply chain; highland-lowland cropping systems",
                "programs": "SUCRAF cooperative linkage; OCIR-The Mata zone; Gisagara farmer field school program"
            },
            {
                "name": "NYIRAMUGISHA Josephine",
                "district": "Nyaruguru",
                "phone": "+250788100018",
                "email": "j.nyiramugisha@rab.gov.rw",
                "national_id": "1199380189012018",
                "qualification": "MSc. Plant Pathology - University of Rwanda (2016)",
                "experience": 9,
                "focus": "Irish potato, pyrethrum, wheat and maize; highest-altitude district (Bugarama plateau); volcanic soil fertility management",
                "programs": "RAB Nyaruguru seed potato multiplication; pyrethrum export facilitation; hillside water conservation"
            },
            {
                "name": "MUCYO Alphonse",
                "district": "Huye",
                "phone": "+250788100019",
                "email": "a.mucyo@rab.gov.rw",
                "national_id": "1198780190123019",
                "qualification": "MSc. Agricultural Extension - University of Rwanda (2015)",
                "experience": 10,
                "focus": "Coffee, banana, maize and beans; UR College of Agriculture campus collaboration; urban-rural agri-linkage",
                "programs": "UR-CAVM research partnership; NAEB Huye coffee cooperative; Butare urban food system"
            },
            {
                "name": "INGABIRE Clarisse",
                "district": "Nyamagabe",
                "phone": "+250788100020",
                "email": "c.ingabire@rab.gov.rw",
                "national_id": "1199180201234020",
                "qualification": "BSc. Agronomy - KIAC (2014)",
                "experience": 11,
                "focus": "Tea, pyrethrum, Irish potato and wheat; high-altitude bimodal rainfall cropping; soil conservation on steep hills",
                "programs": "Mata tea zone OCIR-The support; Nyamagabe hillside terrace program; pyrethrum extraction cooperative"
            },
            {
                "name": "NZABANTEREJE Théobald",
                "district": "Rwamagana",
                "phone": "+250788100021",
                "email": "t.nzabantereje@rab.gov.rw",
                "national_id": "1198880212345021",
                "qualification": "BSc. Agriculture - University of Rwanda (2011)",
                "experience": 14,
                "focus": "Maize, bean, cassava and pineapple; eastern savanna zone cropping; Akagera river basin irrigation",
                "programs": "MINICOM Rwamagana pineapple cooperative; Akagera irrigation canal management; e-voucher fertilizer scheme"
            },
            {
                "name": "UMUTONI Jacqueline",
                "district": "Kayonza",
                "phone": "+250788100022",
                "email": "j.umutoni@rab.gov.rw",
                "national_id": "1199080223456022",
                "qualification": "MSc. Irrigation & Water Management - University of Rwanda (2016)",
                "experience": 9,
                "focus": "Maize, sorghum, cassava and mango; semi-arid agropastoral systems; drip irrigation for smallholders",
                "programs": "MINAGRI eastern irrigation project; Kayonza mango value chain; agropastoral cooperative support"
            },
            {
                "name": "HABYARIMANA Jean Claude",
                "district": "Kirehe",
                "phone": "+250788100023",
                "email": "jc.habyarimana@rab.gov.rw",
                "national_id": "1198680234567023",
                "qualification": "BSc. Agronomy - University of Rwanda (2012)",
                "experience": 13,
                "focus": "Rice, maize, cassava and sesame; Kirehe Community-based Watershed Management Project; Akagera wetland rice",
                "programs": "KWAMP irrigated rice scheme; sesame export chain; Rusumo border agri-trade support"
            },
            {
                "name": "TUYISHIME Gloriose",
                "district": "Ngoma",
                "phone": "+250788100024",
                "email": "g.tuyishime@rab.gov.rw",
                "national_id": "1199280245678024",
                "qualification": "BSc. Agriculture - INES-Ruhengeri (2013)",
                "experience": 11,
                "focus": "Maize, cassava, banana and sorghum; cattle-crop integration in agropastoral zone; market-oriented horticulture",
                "programs": "Ngoma agropastoral cooperative; MINICOM market linkage program; crop-livestock integration scheme"
            },
            {
                "name": "NDAGIJIMANA Arsène",
                "district": "Bugesera",
                "phone": "+250788100025",
                "email": "a.ndagijimana@rab.gov.rw",
                "national_id": "1198880256789025",
                "qualification": "MSc. Agricultural Economics - University of Rwanda (2017)",
                "experience": 8,
                "focus": "Maize, soya, cassava and vegetables; peri-urban Kigali food supply; Nyabarongo valley rice farming",
                "programs": "Bugesera maize aggregation center; MINAGRI soya promotion; peri-urban vegetable supply chain"
            },
            {
                "name": "UWIZEYIMANA Dancille",
                "district": "Gatsibo",
                "phone": "+250788100026",
                "email": "d.uwizeyimana@rab.gov.rw",
                "national_id": "1199080267890026",
                "qualification": "BSc. Agronomy - University of Rwanda (2014)",
                "experience": 10,
                "focus": "Maize, sorghum, cassava and sunflower; dryland farming systems; sunflower oil processing cooperatives",
                "programs": "GIKUNDO sunflower cooperative; MINICOM Gatsibo maize scheme; agro-pastoral zone management"
            },
            {
                "name": "NTAKIRUTIMANA Pacifique",
                "district": "Nyagatare",
                "phone": "+250788100027",
                "email": "p.ntakirutimana@rab.gov.rw",
                "national_id": "1198780278901027",
                "qualification": "MSc. Animal Science & Agronomy - University of Rwanda (2015)",
                "experience": 11,
                "focus": "Maize, sorghum, wheat and pasture; Rwanda's largest cattle zone; large-scale mechanized farming (Gabiro Agribusiness Hub)",
                "programs": "Gabiro Agribusiness Hub coordination; MINAGRI strategic grain reserve; large-scale cattle-crop integration"
            },
            {
                "name": "NIYONZIMA Fidèle",
                "district": "Gasabo",
                "phone": "+250788100028",
                "email": "f.niyonzima@rab.gov.rw",
                "national_id": "1198980289012028",
                "qualification": "MSc. Urban Agriculture - University of Rwanda (2016)",
                "experience": 9,
                "focus": "Vegetables, mushroom, hydroponic farming and ornamental plants; peri-urban and rooftop agriculture; Kigali smart farming",
                "programs": "Kigali Smart Agriculture Initiative; MINAGRI urban farming policy; school garden program"
            },
            {
                "name": "UMUBYEYI Pascasie",
                "district": "Kicukiro",
                "phone": "+250788100029",
                "email": "p.umubyeyi@rab.gov.rw",
                "national_id": "1199280290123029",
                "qualification": "BSc. Agronomy - University of Rwanda (2013)",
                "experience": 12,
                "focus": "Market gardening, fruit trees, mushroom and herbs; urban food systems; Gikondo agricultural cooperative zone",
                "programs": "Kicukiro urban agriculture cooperative; MINICOM market garden linkage; school nutrition garden program"
            },
            {
                "name": "HABINEZA Léonard",
                "district": "Nyarugenge",
                "phone": "+250788100030",
                "email": "l.habineza@rab.gov.rw",
                "national_id": "1198880301234030",
                "qualification": "MSc. Agricultural Policy - University of Rwanda (2015)",
                "experience": 10,
                "focus": "Rooftop gardens, vertical farming, herbs and vegetables; inner-city food policy; Nyarugenge market supply chain",
                "programs": "Kigali green city agricultural program; MINAGRI urban land use policy; Nyarugenge market farmers cooperative"
            }
        ]

        created_officers = {}
        for idx, o in enumerate(officers_data, start=1):
            # Create User account for the officer
            u = User(
                phone=o["phone"],
                email=o["email"],
                hashed_pin=pin_hash,
                raw_pin="1234",
                role="officer",
                language="en" if idx % 2 == 1 else "rw"
            )
            db.add(u)
            db.commit()
            db.refresh(u)
            
            created_officers[o["district"]] = u.id
            
            # Create OfficerProfile details
            op = OfficerProfile(
                user_id=u.id,
                full_name=o["name"],
                national_id=o["national_id"],
                academic_qualification=o["qualification"],
                professional_registration_number=f"RAB-AG-2026-{idx:03d}",
                work_experience_years=o["experience"],
                preferred_district=o["district"],
                preferred_sector="",
                preferred_cell="",
                institutional_affiliation="RAB",
                farmer_group_coverage_coops=o["programs"][:200] if len(o["programs"]) > 200 else o["programs"],
                input_distribution_role_plan="Vetting input recommendations and coordinating distribution for the district.",
                technical_competency_declaration=o["focus"][:200] if len(o["focus"]) > 200 else o["focus"],
                monitoring_commitment="Monitoring and reporting seasonal crop outcomes to RAB.",
                status="approved",
                assigned_district=o["district"],
                assigned_sector="",
                assigned_cell="",
                certificate_name=f"{o['name'].lower().replace(' ', '_')}_rab_cert.pdf"
            )
            db.add(op)
            
            # Create DistrictAssignment
            da = DistrictAssignment(
                district=o["district"],
                officer_id=u.id
            )
            db.add(da)
        
        db.commit()

        print("Assigning farmers to extension officers...")
        musanze_officer_id = created_officers.get("Musanze", officer.id)
        bugesera_officer_id = created_officers.get("Bugesera", officer2.id)
        
        assign1 = ExtensionAssignment(officer_id=musanze_officer_id, farmer_id=farmer1.id)
        assign2 = ExtensionAssignment(officer_id=bugesera_officer_id, farmer_id=farmer2.id)
        db.add_all([assign1, assign2])
        
        # Seed meeting
        meeting = FarmerMeeting(
            officer_id=musanze_officer_id,
            farmer_id=farmer1.id,
            meeting_at=datetime.utcnow() + timedelta(days=2),
            purpose="Initial farm check-up for Irish Potato planting Season A"
        )
        db.add(meeting)
        db.commit()

        # 4. Populate Agro-Dealer Inventory
        print("Seeding agro-dealer stock...")
        dealer_items = [
            ("NPK", 1500.0, "kg"),
            ("DAP", 1200.0, "kg"),
            ("Urea", 800.0, "kg"),
            ("Z607", 500.0, "kg"),       # Maize seeds
            ("H628", 400.0, "kg"),       # Maize seeds
            ("Kinigi", 1000.0, "kg"),    # Potato seeds
            ("Cruza", 800.0, "kg"),      # Potato seeds
            ("RWR1180", 300.0, "kg"),    # Bean seeds
            ("CAB2", 300.0, "kg"),       # Bean seeds
            ("Cypermethrin", 150.0, "L"), # Pesticide
            ("Mancozeb", 200.0, "kg"),    # Pesticide
            ("Propiconazole", 100.0, "L") # Pesticide
        ]
        
        all_target_dealers = [dealer, dealer2] + seeded_dealers
        for d in all_target_dealers:
            for name, qty, unit in dealer_items:
                stock = DealerStock(dealer_id=d.id, input_name=name, quantity_available=qty, unit=unit)
                db.add(stock)
        db.commit()

        # 5. Generate 55 synthetic recommendation history records (spread across the 3 farmers)
        print("Seeding recommendation history (>50 records)...")
        crops_pool = ["Maize", "Beans", "Irish Potato", "Wheat", "Sorghum"]
        seasons_pool = ["Season A", "Season B", "Season C"]
        soils_pool = ["Clay", "Loam", "Sandy", "Volcanic"]
        
        fertilizers = ["NPK", "DAP", "Urea", "None"]
        pesticides = {
            "Maize": "Cypermethrin",
            "Beans": "Mancozeb",
            "Irish Potato": "Mancozeb",
            "Wheat": "Propiconazole",
            "Sorghum": "None"
        }
        
        start_date = datetime.utcnow() - timedelta(days=365)
        farmer_ids = [farmer1.id, farmer2.id, farmer3.id]
        
        for i in range(55):
            fid = random.choice(farmer_ids)
            crop = random.choice(crops_pool)
            season = random.choice(seasons_pool)
            soil = random.choice(soils_pool)
            
            land_size = round(random.uniform(0.2, 3.5), 1)
            budget = int(random.uniform(10000, 150000))
            
            # Predict inputs based on synthetic distribution
            fert_type = random.choice(fertilizers)
            fert_qty = 0.0 if fert_type == "None" else round(random.uniform(30.0, 180.0), 1)
            
            # Seed variety selection
            seed = {
                "Maize": random.choice(["Z607", "H628", "Pool 9A"]),
                "Beans": random.choice(["RWR1180", "CAB2", "Colta"]),
                "Irish Potato": random.choice(["Kinigi", "Cruza", "Mabondo"]),
                "Wheat": random.choice(["Nyamurunga", "Nzeli"]),
                "Sorghum": random.choice(["IS20724", "Gisha"])
            }[crop]
            
            pest_need = random.choice([True, False])
            pest_type = pesticides[crop] if pest_need else "None"
            confidence = round(random.uniform(0.76, 0.99), 2)
            created_at = start_date + timedelta(days=random.randint(0, 360), hours=random.randint(0, 23))
            
            rec = Recommendation(
                farmer_id=fid,
                crop_type=crop,
                season=season,
                soil_condition=soil,
                budget_rwf=float(budget),
                budget_seasons=random.choice([1, 2, 3]),
                land_size_ha=land_size,
                fertilizer_type=fert_type,
                fertilizer_qty_kg_ha=fert_qty,
                seed_variety=seed,
                pesticide_needed=pest_need,
                pesticide_type=pest_type,
                confidence_score=confidence,
                created_at=created_at
            )
            db.add(rec)
            
        db.commit()
        
        # 6. Seed active model versions log
        print("Seeding active ML model versions...")
        ver = MLModelVersion(
            version_tag="v_seed_active",
            accuracy=0.8842,
            f1_score=0.8712,
            is_active=True
        )
        db.add(ver)
        db.commit()
        
        print("Successfully seeded all agricultural parameters and credentials!")
    except Exception as e:
        db.rollback()
        print(f"Error seeding database: {e}")
    finally:
        db.close()

if __name__ == "__main__":
    seed_database()
