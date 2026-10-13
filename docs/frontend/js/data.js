// data.js — the catalogue, copied from docs/db/seed_data.sql so the site needs no database.
// Multilingual text lives in _am / _en / _ru fields; read it through I18n.localize(row, 'name').
(function () {
    const DRAM = '֏';

    const companies = [
        {
            id: 1,
            slug: 'ararat-insurance',
            logo: 'logos/ararat-insurance.svg',
            name_am: 'Արարատ Ինշուրանս',
            name_en: 'Ararat Insurance',
            name_ru: 'Арарат Иншуранс',
            rating: 9.2,
            site_url: 'https://ararat-insurance.am',
            email: 'info@ararat-insurance.am',
            phone: '+374 10 511 100'
        },
        {
            id: 2,
            slug: 'cascade-life',
            logo: 'logos/cascade-life.svg',
            name_am: 'Կասկադ Լայֆ',
            name_en: 'Cascade Life',
            name_ru: 'Каскад Лайф',
            rating: 8.8,
            site_url: 'https://cascadelife.am',
            email: 'support@cascadelife.am',
            phone: '+374 10 522 200'
        },
        {
            id: 3,
            slug: 'shield-armenia',
            logo: 'logos/shield-armenia.svg',
            name_am: 'Շիլդ Արմենիա',
            name_en: 'Shield Armenia',
            name_ru: 'Шилд Армения',
            rating: 8.5,
            site_url: 'https://shield.am',
            email: 'contact@shield.am',
            phone: '+374 10 533 300'
        },
        {
            id: 4,
            slug: 'vitasecure',
            logo: 'logos/vitasecure.svg',
            name_am: 'ՎիտաՍեքյուր',
            name_en: 'VitaSecure',
            name_ru: 'ВитаСекьюр',
            rating: 8.1,
            site_url: 'https://vitasecure.am',
            email: 'hello@vitasecure.am',
            phone: '+374 10 544 400'
        },
        {
            id: 5,
            slug: 'proguard-am',
            logo: 'logos/proguard-am.svg',
            name_am: 'ՊրոԳարդ ԱՄ',
            name_en: 'ProGuard AM',
            name_ru: 'ПроГард АМ',
            rating: 7.9,
            site_url: 'https://proguard.am',
            email: 'info@proguard.am',
            phone: '+374 10 555 500'
        },
    ];

    // key = the calculator / pricing-engine type key (see js/pricing.js)
    const policyTypes = [
        {
            id: 1,
            key: 'auto',
            name_am: 'Մեքենա',
            name_en: 'Auto',
            name_ru: 'Авто',
            description_am: 'Ավտոմեքենայի ապահովագրություն՝ բախում, պատասխանատվություն, համալիր ծածկույթ',
            description_en: 'Vehicle insurance — collision, liability, comprehensive',
            description_ru: 'Автострахование: столкновения, ответственность, комплексное покрытие'
        },
        {
            id: 2,
            key: 'health',
            name_am: 'Առողջություն',
            name_en: 'Health',
            name_ru: 'Здоровье',
            description_am: 'Բժշկական և ատամնաբուժական ծածկույթ',
            description_en: 'Medical and dental coverage',
            description_ru: 'Медицинское и стоматологическое покрытие'
        },
        {
            id: 3,
            key: 'life',
            name_am: 'Կյանք',
            name_en: 'Life',
            name_ru: 'Жизнь',
            description_am: 'Ժամկետային և ցմահ կյանքի ապահովագրություն',
            description_en: 'Term and whole-life insurance',
            description_ru: 'Срочное и пожизненное страхование жизни'
        },
        {
            id: 4,
            key: 'property',
            name_am: 'Գույք',
            name_en: 'Property',
            name_ru: 'Имущество',
            description_am: 'Բնակարանի և անշարժ գույքի ապահովագրություն',
            description_en: 'Home and real-estate coverage',
            description_ru: 'Страхование дома и недвижимости'
        },
        {
            id: 5,
            key: 'travel',
            name_am: 'Ճամփորդություն',
            name_en: 'Travel',
            name_ru: 'Путешествие',
            description_am: 'Կարճաժամկետ ճամփորդական և պատահարների ապահովագրություն',
            description_en: 'Short-term travel and accident coverage',
            description_ru: 'Краткосрочное страхование путешествий и несчастных случаев'
        },
    ];

    const policies = [
        {
            id: 1,
            slug: 'auto-standard',
            company_id: 1,
            policy_type_id: 1,
            title_am: 'Ավտո Ստանդարտ',
            title_en: 'Auto Standard',
            title_ru: 'Авто Стандарт',
            details_am: 'Ստանդարտ ավտոմեքենայի ապահովագրություն՝ բախման և վնասի ծածկույթով։',
            details_en: 'Standard auto insurance with collision and damage coverage.',
            details_ru: 'Стандартное автострахование с покрытием ДТП и ущерба.',
            max_coverage_amount: 5000000,
            min_duration_days: 30,
            max_duration_days: 365,
            base_price: 45000,
            annual_discount_percent: 9
        },
        {
            id: 2,
            slug: 'auto-premium',
            company_id: 1,
            policy_type_id: 1,
            title_am: 'Ավտո Պրեմիում',
            title_en: 'Auto Premium',
            title_ru: 'Авто Премиум',
            details_am: 'Լրիվ ծածկույթ՝ ԿԱՍԿՈ + OSAGO + ճանապարհային օգնություն 24/7։',
            details_en: 'Full coverage: CASCO + OSAGO + 24/7 roadside assistance.',
            details_ru: 'Полное покрытие: КАСКО + ОСАГО + круглосуточная помощь на дороге.',
            max_coverage_amount: 15000000,
            min_duration_days: 30,
            max_duration_days: 365,
            base_price: 120000,
            annual_discount_percent: 9
        },
        {
            id: 3,
            slug: 'auto-basic',
            company_id: 3,
            policy_type_id: 1,
            title_am: 'Ավտո Բեյսիք',
            title_en: 'Auto Basic',
            title_ru: 'Авто Базовый',
            details_am: 'Հիմնական OSAGO ապահովագրություն երրորդ կողմի համար։',
            details_en: 'Basic third-party liability (OSAGO) insurance.',
            details_ru: 'Базовое страхование ОСАГО (ответственность перед третьими лицами).',
            max_coverage_amount: 2000000,
            min_duration_days: 30,
            max_duration_days: 365,
            base_price: 25000,
            annual_discount_percent: 9
        },
        {
            id: 4,
            slug: 'family-health',
            company_id: 2,
            policy_type_id: 2,
            title_am: 'Առողջ Ընտանիք',
            title_en: 'Family Health',
            title_ru: 'Семейное здоровье',
            details_am: 'Ընտանեկան բժշկական ապահովագրություն՝ 4 հոգու համար։',
            details_en: 'Family medical insurance for 4 people.',
            details_ru: 'Семейная медицинская страховка на 4 человека.',
            max_coverage_amount: 3000000,
            min_duration_days: 90,
            max_duration_days: 365,
            base_price: 85000,
            annual_discount_percent: 9
        },
        {
            id: 5,
            slug: 'individual-plus',
            company_id: 2,
            policy_type_id: 2,
            title_am: 'Անհատ Պլյուս',
            title_en: 'Individual Plus',
            title_ru: 'Индивидуальный Плюс',
            details_am: 'Անհատական բժշկական ծածկույթ՝ ատամնաբուժության ներառումով։',
            details_en: 'Individual medical coverage including dental care.',
            details_ru: 'Индивидуальное медицинское покрытие, включая стоматологию.',
            max_coverage_amount: 1500000,
            min_duration_days: 30,
            max_duration_days: 365,
            base_price: 55000,
            annual_discount_percent: 9
        },
        {
            id: 6,
            slug: 'medical-basic',
            company_id: 4,
            policy_type_id: 2,
            title_am: 'Բժշկական Բեյսիք',
            title_en: 'Medical Basic',
            title_ru: 'Медицинский Базовый',
            details_am: 'Հիմնական բժշկական ծածկույթ արտակարգ իրավիճակների համար։',
            details_en: 'Basic medical coverage for emergencies.',
            details_ru: 'Базовое медицинское покрытие для экстренных случаев.',
            max_coverage_amount: 800000,
            min_duration_days: 30,
            max_duration_days: 365,
            base_price: 30000,
            annual_discount_percent: 9
        },
        {
            id: 7,
            slug: 'life-shield',
            company_id: 2,
            policy_type_id: 3,
            title_am: 'Կյանքի Վահան',
            title_en: 'Life Shield',
            title_ru: 'Щит жизни',
            details_am: 'Կյանքի ապահովագրություն 20 տարի ժամկետով։',
            details_en: 'Life insurance with a 20-year term.',
            details_ru: 'Страхование жизни сроком на 20 лет.',
            max_coverage_amount: 50000000,
            min_duration_days: 365,
            max_duration_days: 7305,
            base_price: 75000,
            annual_discount_percent: 9
        },
        {
            id: 8,
            slug: 'term-life',
            company_id: 5,
            policy_type_id: 3,
            title_am: 'Ժամկետային Կյանք',
            title_en: 'Term Life',
            title_ru: 'Срочное страхование жизни',
            details_am: '10 տարի ժամկետով կյանքի ապահովագրություն։',
            details_en: 'Life insurance with a 10-year term.',
            details_ru: 'Страхование жизни сроком на 10 лет.',
            max_coverage_amount: 20000000,
            min_duration_days: 365,
            max_duration_days: 3650,
            base_price: 40000,
            annual_discount_percent: 9
        },
        {
            id: 9,
            slug: 'home-premium',
            company_id: 1,
            policy_type_id: 4,
            title_am: 'Տուն Պրեմիում',
            title_en: 'Home Premium',
            title_ru: 'Дом Премиум',
            details_am: 'Անշարժ գույքի ամբողջական ապահովագրություն՝ հրդեհ, ջրհեղեղ, գողություն։',
            details_en: 'Full property insurance: fire, flood, theft.',
            details_ru: 'Полное страхование недвижимости: пожар, наводнение, кража.',
            max_coverage_amount: 80000000,
            min_duration_days: 90,
            max_duration_days: 365,
            base_price: 95000,
            annual_discount_percent: 9
        },
        {
            id: 10,
            slug: 'apartment-standard',
            company_id: 3,
            policy_type_id: 4,
            title_am: 'Բնակարան Ստանդարտ',
            title_en: 'Apartment Standard',
            title_ru: 'Квартира Стандарт',
            details_am: 'Բնակարանի ապահովագրություն հրդեհի և բնական աղետների դեպքում։',
            details_en: 'Apartment insurance against fire and natural disasters.',
            details_ru: 'Страхование квартиры от пожара и стихийных бедствий.',
            max_coverage_amount: 30000000,
            min_duration_days: 90,
            max_duration_days: 365,
            base_price: 50000,
            annual_discount_percent: 9
        },
        {
            id: 11,
            slug: 'traveler-europe',
            company_id: 4,
            policy_type_id: 5,
            title_am: 'Ճամփորդ Եվրոպա',
            title_en: 'Traveler Europe',
            title_ru: 'Путешественник Европа',
            details_am: 'Եվրոպայում ճամփորդության ապահովագրություն Շենգեն վիզայի համար։',
            details_en: 'Travel insurance for Europe, valid for Schengen visa purposes.',
            details_ru: 'Страхование путешествий по Европе для шенгенской визы.',
            max_coverage_amount: 10000000,
            min_duration_days: 7,
            max_duration_days: 90,
            base_price: 8000,
            annual_discount_percent: 0
        },
        {
            id: 12,
            slug: 'traveler-global',
            company_id: 5,
            policy_type_id: 5,
            title_am: 'Ճամփորդ Գլոբալ',
            title_en: 'Traveler Global',
            title_ru: 'Путешественник Глобал',
            details_am: 'Համաշխարհային ճամփորդության ապահովագրություն ցանկացած երկրի համար։',
            details_en: 'Worldwide travel insurance for any country.',
            details_ru: 'Всемирное страхование путешествий в любую страну.',
            max_coverage_amount: 20000000,
            min_duration_days: 7,
            max_duration_days: 180,
            base_price: 15000,
            annual_discount_percent: 0
        },
    ];

    // Shared per policy type. ids 1–35 follow the seed's insertion order.
    const features = [
        [1, 1, 'Բախման վնաս', 'Collision damage', 'Ущерб от столкновения'],
        [2, 1, 'Պատասխանատվություն երրորդ անձանց առջև', 'Third-party liability', 'Ответственность перед третьими лицами'],
        [3, 1, 'Գողություն և վանդալիզմ', 'Theft & vandalism', 'Кража и вандализм'],
        [4, 1, 'Բնական աղետներ', 'Natural disasters', 'Стихийные бедствия'],
        [5, 1, 'Ճանապարհային օգնություն 24/7', '24/7 roadside assistance', 'Круглосуточная помощь на дороге'],
        [6, 1, 'Վարում ոգելից խմիչքի ազդեցության տակ', 'Driving under influence', 'Вождение в состоянии опьянения'],
        [7, 1, 'Դիտավորյալ վնաս', 'Intentional damage', 'Умышленное повреждение'],
        [8, 1, 'Մրցարշավներ կամ ճանապարհից դուրս երթեր', 'Racing or off-road events', 'Гонки и внедорожные заезды'],
        [9, 2, 'Ստացիոնար բուժում', 'Inpatient treatment', 'Стационарное лечение'],
        [10, 2, 'Ամբուլատոր խորհրդատվություններ', 'Outpatient consultations', 'Амбулаторные консультации'],
        [11, 2, 'Շտապ օգնություն', 'Emergency care', 'Экстренная помощь'],
        [12, 2, 'Դեղատոմսով դեղորայք', 'Prescription medication', 'Лекарства по рецепту'],
        [13, 2, 'Ատամնաբուժական բուժում', 'Dental treatment', 'Стоматологическое лечение'],
        [14, 2, 'Կոսմետիկ պրոցեդուրաներ', 'Cosmetic procedures', 'Косметические процедуры'],
        [15, 2, 'Նախկինում առկա հիվանդություններ', 'Pre-existing conditions', 'Ранее существовавшие заболевания'],
        [16, 3, 'Մահվան դեպքում փոխհատուցում', 'Death benefit', 'Выплата на случай смерти'],
        [17, 3, 'Անբուժելի հիվանդության փոխհատուցում', 'Terminal illness benefit', 'Выплата при неизлечимой болезни'],
        [18, 3, 'Դժբախտ պատահարից մահվան լրացուցիչ ծածկույթ', 'Accidental death rider', 'Дополнительное покрытие на случай смерти от несчастного случая'],
        [19, 3, 'Ինքնասպանություն առաջին 2 տարվա ընթացքում', 'Suicide within the first 2 years', 'Самоубийство в течение первых 2 лет'],
        [20, 3, 'Մահ անօրինական գործունեության ընթացքում', 'Death during illegal activity', 'Смерть при незаконной деятельности'],
        [21, 3, 'Չհայտարարված նախկին հիվանդություններ', 'Undisclosed pre-existing conditions', 'Нераскрытые ранее существовавшие заболевания'],
        [22, 4, 'Հրդեհ և պայթյուն', 'Fire and explosion', 'Пожар и взрыв'],
        [23, 4, 'Ջրհեղեղ և ջրային վնաս', 'Flood and water damage', 'Наводнение и повреждение водой'],
        [24, 4, 'Գողություն և կողոպուտ', 'Theft and burglary', 'Кража и ограбление'],
        [25, 4, 'Բնական աղետներ', 'Natural disasters', 'Стихийные бедствия'],
        [26, 4, 'Մաշվածություն', 'Wear and tear', 'Износ'],
        [27, 4, 'Չհաստատված վերանորոգումից առաջացած վնաս', 'Damage from unapproved renovation', 'Ущерб от несогласованного ремонта'],
        [28, 4, 'Գույքի դատարկություն 60 օրից ավել', 'Property vacant over 60 days', 'Пустующее имущество более 60 дней'],
        [29, 5, 'Շտապ բժշկական օգնություն', 'Emergency medical treatment', 'Экстренная медицинская помощь'],
        [30, 5, 'Բժշկական հայրենադարձություն', 'Medical repatriation', 'Медицинская репатриация'],
        [31, 5, 'Ուղևորության չեղարկում', 'Trip cancellation', 'Отмена поездки'],
        [32, 5, 'Կորած ուղեբեռ', 'Lost baggage', 'Утерянный багаж'],
        [33, 5, 'Նախկինում առկա հիվանդություններ', 'Pre-existing conditions', 'Ранее существовавшие заболевания'],
        [34, 5, 'Էքստրեմալ սպորտ առանց լրացուցիչ ապահովագրության', 'Extreme sports without a rider', 'Экстремальные виды спорта без дополнительного покрытия'],
        [35, 5, 'Ուղևորություն՝ հակառակ բժշկական հանձնարարականի', 'Travel against medical advice', 'Поездка вопреки рекомендациям врача'],
    ].map(([id, policy_type_id, label_am, label_en, label_ru], i) => ({
        id, policy_type_id, label_am, label_en, label_ru, sort_order: i,
    }));

    // policy_id -> [feature_id, state]. state: number = "Up to N", ['=', N] = exact amount,
    // 'inc' = "Included", 0 = explicitly excluded. A feature with no row is "not stated".
    const coverageRows = {
        1: [[1, 5e6], [2, 2e6], [3, 3e6], [4, 5e6], [5, 0], [6, 0], [7, 0], [8, 0]],
        2: [[1, 15e6], [2, 10e6], [3, 8e6], [4, 15e6], [5, 'inc'], [6, 0], [7, 0], [8, 0]],
        3: [[2, 2e6], [1, 0], [3, 0], [4, 0], [5, 0], [6, 0], [7, 0], [8, 0]],
        4: [[9, 3e6], [10, 5e5], [11, 1e6], [12, 3e5], [13, 0], [14, 0], [15, 0]],
        5: [[9, 1.5e6], [10, 3e5], [11, 5e5], [12, 1.5e5], [13, 'inc'], [14, 0], [15, 0]],
        6: [[11, 8e5], [9, 5e5], [10, 0], [13, 0], [14, 0], [15, 0]],
        7: [[16, ['=', 50e6]], [17, 50e6], [18, 'inc'], [19, 0], [20, 0], [21, 0]],
        8: [[16, ['=', 20e6]], [19, 0], [20, 0], [21, 0]],
        9: [[22, 80e6], [23, 40e6], [24, 20e6], [25, 80e6], [26, 0], [27, 0], [28, 0]],
        10: [[22, 30e6], [25, 30e6], [26, 0], [27, 0], [28, 0]],
        11: [[29, 10e6], [30, 'inc'], [31, 5e5], [32, 2e5], [33, 0], [34, 0], [35, 0]],
        12: [[29, 20e6], [30, 'inc'], [31, 1e6], [32, 3e5], [34, 'inc'], [33, 0], [35, 0]],
    };

    const VALUE_WORDS = {
        am: {upTo: 'Մինչև', included: 'Ներառված'},
        en: {upTo: 'Up to', included: 'Included'},
        ru: {upTo: 'До', included: 'Включено'},
    };

    // Demo accounts. Passwords are plain text because there is no server — demo only.
    const seedUsers = [
        {
            id: 'u-admin',
            email: 'admin@admin.com',
            password: 'root123456',
            role: 'admin',
            first_name: 'Tigran',
            last_name: 'Adminyan',
            phone: '+374 10 000 001'
        },
        {
            id: 'u-user',
            email: 'user@user.com',
            password: 'root',
            role: 'customer',
            first_name: 'Aram',
            last_name: 'Petrosyan',
            phone: '+374 91 111 001'
        },
        {
            id: 'u-ruben',
            email: 'ruben.vardanyan1.y@gmail.com',
            password: 'root123456',
            role: 'customer',
            first_name: 'Ruben',
            last_name: 'Vardanyan',
            phone: '+374 91 111 002'
        },
    ];

    const byId = (rows) => Object.fromEntries(rows.map((r) => [r.id, r]));
    const companyById = byId(companies);
    const typeById = byId(policyTypes);
    const policyById = byId(policies);
    const featureById = byId(features);

    // ORDER BY cf.sort_order, as the live queries do — not the order the rows are listed in
    // above (policy 6 lists Emergency care before Inpatient treatment).
    function getCoverage(policyId) {
        return (coverageRows[policyId] || []).map(([featureId, state]) => ({
            feature: featureById[featureId],
            covered: state !== 0,
            state,
        })).sort((a, b) => a.feature.sort_order - b.feature.sort_order);
    }

    function formatCoverageState(state, locale, formatAmd) {
        const w = VALUE_WORDS[locale] || VALUE_WORDS.am;
        if (state === 0) return '';
        if (state === 'inc') return w.included;
        if (Array.isArray(state)) return formatAmd(state[1]);
        return `${w.upTo} ${formatAmd(state)}`;
    }

    window.InsureData = {
        DRAM,
        companies,
        policyTypes,
        policies,
        features,
        seedUsers,
        companyById,
        typeById,
        policyById,
        featureById,
        getCoverage,
        formatCoverageState,
        policiesOfCompany: (companyId) => policies.filter((p) => p.company_id === companyId),
        policiesOfType: (typeId) => policies.filter((p) => p.policy_type_id === typeId),
    };
})();
